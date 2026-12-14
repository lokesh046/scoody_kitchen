import React, { useState, useEffect } from 'react';
import { useFeatureFlag, useFeatureFlagFallback } from '../hooks/useFeatureFlag';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
  BackHandler,
  Image as RNImage,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import SafeAreaView from '../components/FeatureSafeArea';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import {
  ShoppingBag,
  Trash2,
  CreditCard,
  PawPrint,
  MapPin,
  Check,
  LogIn,
} from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { ScreenHeader, headerActionStyle, HEADER_GOLD } from '../components/ScreenHeader';
import { useCartStore } from '../store/cartStore';
import { useAuthStore } from '../store/authStore';
import { useNetworkStore, isNetworkError } from '../store/networkStore';
import { checkoutOrder, Order } from '../api/orders';
import { verifyRazorpayPayment } from '../api/payments';
import { validateCoupon, CouponValidateResponse } from '../api/coupons';
import RazorpayModal from '../components/RazorpayModal';
import { PhoneVerificationModal } from '../components/PhoneVerificationModal';
import ResponsiveContainer from '../components/ResponsiveContainer';
import { CartStep } from './cart/CartStep';
import { AddressStep } from './cart/AddressStep';
import { PaymentStep } from './cart/PaymentStep';
import { OrderSuccessScreen } from './cart/OrderSuccessScreen';
import { styles } from './cart/cartStyles';
import { captureApiError } from '../services/sentry';
import { DEFAULT_COUNTRY_ISO2 } from '../constants/countries';
import { toE164, isValidForCountry } from '../utils/phone';

const ADDRESS_STORAGE_KEY = 'scooby_saved_shipping_address';

// Parses with libphonenumber-js so both the country AND the national
// number are detected correctly, rather than assuming India.
const parsePhoneForState = (rawPhone?: string | null): { country: string; digits: string } => {
  if (!rawPhone) return { country: DEFAULT_COUNTRY_ISO2, digits: '' };
  const parsed = parsePhoneNumberFromString(/^\d{11,}$/.test(rawPhone) ? `+${rawPhone}` : rawPhone, DEFAULT_COUNTRY_ISO2 as any);
  if (parsed && parsed.country) {
    return { country: parsed.country, digits: parsed.nationalNumber };
  }
  return { country: DEFAULT_COUNTRY_ISO2, digits: rawPhone.replace(/\D/g, '').slice(-10) };
};

export default function CartScreen({ navigation }: any) {
  // The Shop tab is hidden or disabled when ordering is off, so the empty bowl must not link into it.
  const isShopEnabled = useFeatureFlag('shop_checkout', true);
  const shopFallback = useFeatureFlagFallback('shop_checkout');
  const {
    items,
    updateQuantity,
    removeItem,
    clearCart,
    loadCart,
    getSubtotal,
    getDeliveryFee,
    getTotal,
    isLoading,
    isSyncing,
  } = useCartStore();

  const { user, updateUser } = useAuthStore();
  const isConnected = useNetworkStore((state) => state.isConnected);

  // Structured Address States
  const [doorNo, setDoorNo] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('Bangalore');
  const [stateName, setStateName] = useState('Karnataka');
  const [pincode, setPincode] = useState('560038');

  // GPS Coordinates (Default: Bangalore centre)
  const [coords, setCoords] = useState({
    latitude: 12.9716,
    longitude: 77.5946,
  });
  const [isLocating, setIsLocating] = useState(false);

  // Contact Phone State (Prefilled from session profile)
  const [country, setCountry] = useState(() => parsePhoneForState(user?.phone).country);
  const [phone, setPhone] = useState(() => parsePhoneForState(user?.phone).digits);

  // `user.is_phone_verified` only reflects whether the account's phone was
  // ever verified -- not whether the number currently typed in this form
  // (which the shopper can freely edit) is that same verified number. Only
  // treat the current number as verified when it still matches the one the
  // backend actually confirmed; editing it away from that drops back to
  // "Unverified" and requires a fresh OTP, same as a first-time number.
  const isCurrentPhoneVerified = !!user?.is_phone_verified && toE164(country, phone) === user?.phone;

  // Promotional Voucher States
  const [couponCode, setCouponCode] = useState('');
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<CouponValidateResponse | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  // Flow & Modal States
  const [isVerifyingPhone, setIsVerifyingPhone] = useState(false);
  const [isPhoneModalVisible, setIsPhoneModalVisible] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [showRazorpayModal, setShowRazorpayModal] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<'cart' | 'address' | 'payment'>('cart');

  // Payment Failure & Recovery State
  const [paymentFailureNotice, setPaymentFailureNotice] = useState<{
    message: string;
    isDismissed: boolean;
  } | null>(null);

  // Auto-reset step if cart is emptied
  useEffect(() => {
    if (items.length === 0 && checkoutStep !== 'cart') {
      setCheckoutStep('cart');
    }
  }, [items.length]);

  // Handle hardware Android back button to navigate backwards in the checkout funnel
  useEffect(() => {
    const onBackPress = () => {
      if (checkoutStep === 'payment') {
        setCheckoutStep('address');
        return true;
      }
      if (checkoutStep === 'address') {
        setCheckoutStep('cart');
        return true;
      }
      return false;
    };
    const backSub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backSub.remove();
  }, [checkoutStep]);

  // 1. Load saved address from AsyncStorage on mount
  useEffect(() => {
    const loadSavedAddress = async () => {
      try {
        const saved = await AsyncStorage.getItem(ADDRESS_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.doorNo) setDoorNo(parsed.doorNo);
          if (parsed.street) setStreet(parsed.street);
          if (parsed.city) setCity(parsed.city);
          if (parsed.stateName) setStateName(parsed.stateName);
          if (parsed.pincode) setPincode(parsed.pincode);
          if (parsed.latitude && parsed.longitude) {
            setCoords({ latitude: parsed.latitude, longitude: parsed.longitude });
          }
        }
      } catch (e) {
        console.log('Error reading cached shipping address:', e);
      }
    };
    loadSavedAddress();
  }, []);

  // 2. Sync cart from server database on mount or when user changes
  useEffect(() => {
    if (user) {
      loadCart();
    }
  }, [user]);

  // 3. Keep phone in sync with verified user session
  useEffect(() => {
    if (user?.phone) {
      const parsedPhone = parsePhoneForState(user.phone);
      setCountry(parsedPhone.country);
      setPhone(parsedPhone.digits);
    }
  }, [user?.phone]);

  const subtotal = getSubtotal();
  const deliveryFee = getDeliveryFee();
  const discountAmount = appliedCoupon ? Number(appliedCoupon.discount_amount) : 0;
  const total = Math.max(0, subtotal - discountAmount + deliveryFee);

  const saveAddressToStorage = async (addr: {
    doorNo: string;
    street: string;
    city: string;
    stateName: string;
    pincode: string;
    latitude?: number;
    longitude?: number;
  }) => {
    try {
      await AsyncStorage.setItem(ADDRESS_STORAGE_KEY, JSON.stringify(addr));
    } catch (e) {
      console.log('Error saving shipping address to storage:', e);
    }
  };

  // Reverse geocoding via OpenStreetMap Nominatim
  const reverseGeocode = async (lat: number, lon: number) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`,
        {
          headers: {
            'User-Agent': 'ScoobyPetsMobile/1.0',
          },
        }
      );
      const data = await res.json();
      if (data && data.address) {
        const addr = data.address;
        if (addr.house_number || addr.building) {
          setDoorNo(`Door No: ${addr.house_number || addr.building}`);
        }
        const streetParts = [
          addr.road || addr.pedestrian || addr.suburb || addr.neighbourhood || '',
          addr.city_district || '',
        ].filter(Boolean);
        if (streetParts.length > 0) {
          setStreet(streetParts.join(', '));
        }
        if (addr.city || addr.town || addr.village || addr.county) {
          setCity(addr.city || addr.town || addr.village || addr.county);
        }
        if (addr.state || addr.region) {
          setStateName(addr.state || addr.region);
        }
        if (addr.postcode) {
          const cleanPostcode = addr.postcode.replace(/\D/g, '').slice(0, 6);
          if (cleanPostcode) setPincode(cleanPostcode);
        }
      }
    } catch (err) {
      console.log('Reverse geocoding error:', err);
    }
  };

  // GPS & Location Detection with Accurate Real Location Handling
  const handleGpsLocate = async () => {
    setIsLocating(true);
    let lat: number | null = null;
    let lon: number | null = null;
    let locationSource = 'Real-Time Location';

    try {
      // 1. Check Device Hardware GPS first if services are enabled
      try {
        const servicesEnabled = await Location.hasServicesEnabledAsync();
        if (servicesEnabled) {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === 'granted') {
            const loc = await Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.Balanced,
            });
            if (loc?.coords) {
              const rawLat = loc.coords.latitude;
              const rawLon = loc.coords.longitude;
              // Detect if this is the default Android Emulator mock coordinate (Google HQ in Mountain View ~37.42, -122.08)
              const isEmulatorFakeLocation =
                Math.abs(rawLat - 37.42) < 0.2 && Math.abs(rawLon - (-122.08)) < 0.2;

              if (!isEmulatorFakeLocation) {
                lat = rawLat;
                lon = rawLon;
                locationSource = 'Device GPS';
              } else {
                console.log('Detected default Android Emulator fake GPS (Mountain View, CA). Falling back to real network location...');
              }
            }
          }
        } else {
          console.log('Location services disabled in system settings. Using secure HTTPS IP geolocation...');
        }
      } catch (locErr) {
        console.log('Device GPS hardware fix unavailable (emulator context):', locErr);
      }

      // 2. High-Accuracy HTTPS IP Geolocation (uses host connection: e.g. Chennai, Tamil Nadu)
      if (!lat || !lon) {
        try {
          const ipRes = await fetch('https://ipwho.is/');
          if (ipRes.ok) {
            const ipData = await ipRes.json();
            if (ipData.success && ipData.latitude && ipData.longitude) {
              lat = Number(ipData.latitude);
              lon = Number(ipData.longitude);
              locationSource = `${ipData.city || 'Network'}, ${ipData.region || 'India'}`;
            }
          }
        } catch (ipErr) {
          console.log('HTTPS IP Geolocation error:', ipErr);
        }
      }

      // 3. Fallback to BigDataCloud HTTPS reverse-geocode
      if (!lat || !lon) {
        try {
          const bdcRes = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client');
          if (bdcRes.ok) {
            const bdcData = await bdcRes.json();
            if (bdcData.latitude && bdcData.longitude) {
              lat = Number(bdcData.latitude);
              lon = Number(bdcData.longitude);
              locationSource = `${bdcData.city || 'Network'}, ${bdcData.principalSubdivision || 'India'}`;
            }
          }
        } catch (bdcErr) {
          console.log('BigDataCloud fallback error:', bdcErr);
        }
      }

      // 4. Fallback default if completely offline
      if (!lat || !lon) {
        lat = 13.0827; // Chennai hub
        lon = 80.2707;
        locationSource = 'Regional Hub';
      }

      setCoords({ latitude: lat, longitude: lon });
      await reverseGeocode(lat, lon);

      Alert.alert(
        'Delivery Location Detected',
        `Pin updated to ${locationSource} (${lat.toFixed(4)}, ${lon.toFixed(4)}). Please verify your exact door/flat number below.`
      );
    } catch (e: any) {
      console.log('Location detection overall error:', e);
      Alert.alert(
        'Location Detection Notice',
        'Could not auto-detect location. You can tap anywhere on the map or use the quick city presets above.'
      );
    } finally {
      setIsLocating(false);
    }
  };

  const handleApplyCoupon = async () => {
    const clean = couponCode.trim().toUpperCase();
    if (!clean) return;

    setValidatingCoupon(true);
    setCouponError(null);

    try {
      const res = await validateCoupon(clean, subtotal);
      setAppliedCoupon(res);
      setCouponError(null);
      setCreatedOrder(null);
      setPaymentFailureNotice(null);
    } catch (err: any) {
      const detail = err.response?.data?.detail || 'Invalid or expired coupon code.';
      setCouponError(detail);
      setAppliedCoupon(null);
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    setCouponError(null);
    setCreatedOrder(null);
    setPaymentFailureNotice(null);
  };

  const handleVerifyPhone = () => {
    if (!user) {
      Alert.alert('Account Required', 'Please sign in first to verify your contact number.');
      return;
    }
    if (!isValidForCountry(country, phone)) {
      Alert.alert('Phone Required', 'Please enter a valid mobile number before verifying.');
      return;
    }
    setIsPhoneModalVisible(true);
  };

  const handleProceedToDelivery = () => {
    if (!user) {
      Alert.alert(
        'Sign In Required',
        'Please sign in to your Pet Parent account to proceed with your order.',
        [
          { text: 'Keep Browsing', style: 'cancel' },
          { text: 'Sign In', onPress: () => navigation?.navigate('Profile') },
        ]
      );
      return;
    }

    if (items.length === 0) {
      Alert.alert('Bowl is Empty', 'Please add recipes to your bowl before proceeding.');
      return;
    }

    setCheckoutStep('address');
  };

  const handleProceedToPayment = () => {
    // Validation for structured address
    if (!doorNo.trim() || !street.trim() || !city.trim() || !stateName.trim() || !pincode.trim()) {
      Alert.alert(
        'Address Details Incomplete',
        'Please provide your Flat/Door No, Street/Area, City, State, and 6-digit PIN Code.'
      );
      return;
    }

    if (pincode.trim().length !== 6) {
      Alert.alert('Invalid PIN Code', 'Please enter a valid 6-digit delivery PIN Code.');
      return;
    }

    if (!isValidForCountry(country, phone)) {
      Alert.alert('Phone Required', 'Please enter a valid mobile contact number.');
      return;
    }

    // Save address locally so user never has to re-type
    saveAddressToStorage({
      doorNo,
      street,
      city,
      stateName,
      pincode,
      latitude: coords.latitude,
      longitude: coords.longitude,
    });

    setCreatedOrder(null);
    setPaymentFailureNotice(null);
    setCheckoutStep('payment');
  };

  const handleStartCheckout = async () => {
    setPaymentFailureNotice(null);

    if (!isConnected) {
      Alert.alert(
        'No Internet Connection',
        'Payment cannot be started while offline. Please check your connection and try again.'
      );
      return;
    }

    // If order already initialized with Razorpay gateway credentials, re-launch checkout directly without duplicate creation
    if (createdOrder?.razorpay_order_id && createdOrder?.razorpay_key_id) {
      setShowRazorpayModal(true);
      return;
    }

    if (!user) {
      Alert.alert(
        'Sign In Required',
        'Please sign in to your Pet Parent account to complete your order.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Sign In', onPress: () => navigation?.navigate('Profile') },
        ]
      );
      return;
    }

    if (items.length === 0) {
      Alert.alert('Bowl is Empty', 'Please add recipes to your cart before proceeding to checkout.');
      return;
    }

    // Validation for structured address
    if (!doorNo.trim() || !street.trim() || !city.trim() || !stateName.trim() || !pincode.trim()) {
      Alert.alert(
        'Address Details Incomplete',
        'Please provide your Flat/Door No, Street/Area, City, State, and 6-digit PIN Code.'
      );
      return;
    }

    if (pincode.trim().length !== 6) {
      Alert.alert('Invalid PIN Code', 'Please enter a valid 6-digit delivery PIN Code.');
      return;
    }

    const combinedAddress = `Door No: ${doorNo.trim()}, ${street.trim()}, ${city.trim()}, ${stateName.trim()} - ${pincode.trim()}, India`;

    if (combinedAddress.length < 10) {
      Alert.alert('Address Incomplete', 'Please provide a valid delivery address.');
      return;
    }

    if (!isValidForCountry(country, phone)) {
      Alert.alert('Phone Required', 'Please enter a valid mobile contact number.');
      return;
    }

    // Save address locally so user never has to re-type
    saveAddressToStorage({
      doorNo,
      street,
      city,
      stateName,
      pincode,
      latitude: coords.latitude,
      longitude: coords.longitude,
    });

    // Backend requires a verified phone before it will create an order.
    if (!isCurrentPhoneVerified) {
      Alert.alert(
        'Phone Verification Required',
        'Please verify your contact number before placing an order.',
        [
          { text: 'Not Now', style: 'cancel' },
          { text: 'Verify Now', onPress: () => setIsPhoneModalVisible(true) },
        ]
      );
      return;
    }

    setIsCheckingOut(true);
    try {
      // 1. Call Backend POST /orders/checkout
      const order = await checkoutOrder({
        shipping_address: combinedAddress,
        phone: toE164(country, phone),
        payment_method: 'CARD',
        coupon_code: appliedCoupon ? appliedCoupon.code : undefined,
      });

      setCreatedOrder(order);

      // 2. Open Razorpay Modal if backend returned gateway IDs
      if (order.razorpay_order_id && order.razorpay_key_id) {
        setShowRazorpayModal(true);
      } else {
        setOrderComplete(true);
        await clearCart();
      }
    } catch (err: any) {
      console.log('Checkout order creation error:', err.response?.data);
      captureApiError(err, 'checkout.createOrder', { alwaysCapture: true });
      const detail = err.response?.data?.detail || 'Failed to initialize order on server.';
      Alert.alert('Checkout Error', detail);
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handleRazorpaySuccess = async (paymentData: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }) => {
    if (!createdOrder) return;
    setShowRazorpayModal(false);
    setIsCheckingOut(true);

    try {
      // 3. Verify Payment with Backend POST /payments/razorpay/verify
      await verifyRazorpayPayment({
        order_id: createdOrder.id,
        razorpay_order_id: paymentData.razorpay_order_id,
        razorpay_payment_id: paymentData.razorpay_payment_id,
        razorpay_signature: paymentData.razorpay_signature,
      });

      setOrderComplete(true);
      setPaymentFailureNotice(null);
      await clearCart();
    } catch (err: any) {
      console.log('Payment verification error:', err.response?.data);
      captureApiError(err, 'checkout.verifyPayment', { alwaysCapture: true });
      // Razorpay already charged the customer by this point — a network
      // failure here means our verification call never reached the server,
      // not that the payment was declined. Telling the user to simply retry
      // would risk a duplicate charge, so this case gets its own message.
      const detail = isNetworkError(err)
        ? "Your payment may have gone through, but we couldn't confirm it because you're offline. Please check your internet connection, then check your Orders tab before paying again."
        : err.response?.data?.detail || 'Payment verification failed on server.';
      setPaymentFailureNotice({
        message: detail,
        isDismissed: false,
      });
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handleRazorpayFailure = (errorMsg?: string, isDismissed?: boolean) => {
    setShowRazorpayModal(false);
    setPaymentFailureNotice({
      message: isDismissed
        ? 'The checkout sheet was closed before completing payment. Your order details and delivery address are safely saved.'
        : (errorMsg || 'The bank or UPI transaction was declined. Please retry.'),
      isDismissed: !!isDismissed,
    });
  };

  // ==========================================
  // RENDER: ORDER PLACED CONFIRMATION SCREEN
  // ==========================================
  if (orderComplete && createdOrder) {
    return (
      <OrderSuccessScreen
        order={createdOrder}
        onTrackOrder={() => {
          const targetOrderId = createdOrder.id;
          setOrderComplete(false);
          setCreatedOrder(null);
          navigation?.navigate('OrderDetail', { orderId: targetOrderId });
        }}
        onBackToHome={() => {
          setOrderComplete(false);
          setCreatedOrder(null);
          navigation?.navigate('Home');
        }}
      />
    );
  }

  // ==========================================
  // RENDER: MAIN CART & CHECKOUT SCREEN
  // ==========================================
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Top Header & Stepper */}
      <ResponsiveContainer maxWidth={920}>
        <ScreenHeader
          title={
            checkoutStep === 'cart'
              ? `Cart (${items.length})`
              : checkoutStep === 'address'
              ? 'Delivery Address'
              : 'Review & Payment'
          }
          statusContent={
            isSyncing && (
              <View style={styles.syncPill}>
                <ActivityIndicator size="small" color={COLORS.coffee} />
                <Text style={styles.syncPillText}>Syncing...</Text>
              </View>
            )
          }
          rightContent={
            items.length > 0 &&
            checkoutStep === 'cart' && (
              <TouchableOpacity
                onPress={clearCart}
                style={[styles.clearBtn, headerActionStyle]}
                disabled={isSyncing}
                accessibilityRole="button"
                accessibilityLabel="Clear cart"
                accessibilityState={{ disabled: isSyncing }}
              >
                <Trash2 size={16} color={HEADER_GOLD} />
              </TouchableOpacity>
            )
          }
        />

        {/* 3-Step Checkout Stepper Bar */}
        {items.length > 0 && (
          <View style={styles.stepperContainer}>
            {/* Step 1: Bowl */}
            <TouchableOpacity
              style={[styles.stepItem, checkoutStep === 'cart' && styles.stepItemActive]}
              onPress={() => setCheckoutStep('cart')}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityLabel="Step 1: Bowl"
              accessibilityState={{ selected: checkoutStep === 'cart' }}
            >
              <View
                style={[
                  styles.stepCircle,
                  checkoutStep === 'cart' ? styles.stepCircleActive : styles.stepCircleCompleted,
                ]}
              >
                {checkoutStep !== 'cart' ? (
                  <Check size={11} color="#FFFFFF" strokeWidth={3} />
                ) : (
                  <ShoppingBag size={11} color="#FFFFFF" />
                )}
              </View>
              <Text style={[styles.stepLabel, checkoutStep === 'cart' && styles.stepLabelActive]}>
                1. Bowl
              </Text>
            </TouchableOpacity>

            {/* Line 1 -> 2 */}
            <View style={[styles.stepLine, checkoutStep !== 'cart' && styles.stepLineActive]} />

            {/* Step 2: Address */}
            <TouchableOpacity
              style={[styles.stepItem, checkoutStep === 'address' && styles.stepItemActive]}
              onPress={() => {
                if (checkoutStep === 'payment') setCheckoutStep('address');
                else handleProceedToDelivery();
              }}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityLabel="Step 2: Address"
              accessibilityState={{ selected: checkoutStep === 'address' }}
            >
              <View
                style={[
                  styles.stepCircle,
                  checkoutStep === 'address'
                    ? styles.stepCircleActive
                    : checkoutStep === 'payment'
                    ? styles.stepCircleCompleted
                    : styles.stepCircleInactive,
                ]}
              >
                {checkoutStep === 'payment' ? (
                  <Check size={11} color="#FFFFFF" strokeWidth={3} />
                ) : (
                  <MapPin size={11} color={checkoutStep === 'address' ? '#FFFFFF' : COLORS.textLight} />
                )}
              </View>
              <Text style={[styles.stepLabel, checkoutStep === 'address' && styles.stepLabelActive]}>
                2. Address
              </Text>
            </TouchableOpacity>

            {/* Line 2 -> 3 */}
            <View style={[styles.stepLine, checkoutStep === 'payment' && styles.stepLineActive]} />

            {/* Step 3: Payment */}
            <TouchableOpacity
              style={[styles.stepItem, checkoutStep === 'payment' && styles.stepItemActive]}
              onPress={() => {
                if (checkoutStep === 'address') handleProceedToPayment();
              }}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityLabel="Step 3: Payment"
              accessibilityState={{ selected: checkoutStep === 'payment' }}
            >
              <View
                style={[
                  styles.stepCircle,
                  checkoutStep === 'payment' ? styles.stepCircleActive : styles.stepCircleInactive,
                ]}
              >
                <CreditCard size={11} color={checkoutStep === 'payment' ? '#FFFFFF' : COLORS.textLight} />
              </View>
              <Text style={[styles.stepLabel, checkoutStep === 'payment' && styles.stepLabelActive]}>
                3. Payment
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ResponsiveContainer>

      {/* Guest Notice Banner */}
      {!user && (
        <View style={styles.guestNoticeCard}>
          <View style={styles.guestNoticeRow}>
            <LogIn size={20} color={COLORS.brandGold} />
            <View style={{ flex: 1 }}>
              <Text style={styles.guestNoticeTitle}>Guest Browsing Mode</Text>
              <Text style={styles.guestNoticeSub}>
                Sign in to sync your bowl with our cloud kitchen database and unlock checkout.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.guestSignInBtn}
              onPress={() => navigation?.navigate('Profile')}
              accessibilityRole="button"
              accessibilityLabel="Sign in"
            >
              <Text style={styles.guestSignInBtnText}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {items.length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.emptyContainer}
          refreshControl={
            <RefreshControl refreshing={isLoading} onRefresh={() => loadCart(true)} colors={[COLORS.coffee]} />
          }
        >
          <RNImage source={require('../../assets/toolkit/shop-recipes.webp')} style={styles.emptyIllustration} resizeMode="contain" />
          <Text style={styles.emptyTitle}>Your Pet's Bowl is Empty</Text>
          <Text style={styles.emptySub}>
            {isShopEnabled
              ? 'Browse the catalogue in the Shop tab to add freshly simmered recipes, broths, and vacuum pouches.'
              : 'Ordering is not open yet. Check back soon.'}
          </Text>
          {isShopEnabled ? (
            <TouchableOpacity
              style={styles.exploreBtn}
              onPress={() => navigation?.navigate('Shop')}
              accessibilityRole="button"
              accessibilityLabel="Explore kitchen menu"
            >
              <PawPrint size={16} color="#FFFFFF" fill="#FFFFFF" />
              <Text style={styles.exploreBtnText}>Explore Kitchen Menu</Text>
            </TouchableOpacity>
          ) : shopFallback !== 'hide' ? (
            <View style={[styles.exploreBtn, { opacity: 0.55 }]} accessibilityRole="text">
              <PawPrint size={16} color="#FFFFFF" fill="#FFFFFF" />
              <Text style={styles.exploreBtnText}>
                {shopFallback === 'coming_soon' ? 'Shop Coming Soon' : 'Shop Unavailable'}
              </Text>
            </View>
          ) : null}
        </ScrollView>
      ) : (
        // Android's edge-to-edge mode (gradle.properties: edgeToEdgeEnabled)
        // stops windowSoftInputMode="adjustResize" from reliably resizing the
        // view when the keyboard opens, so the keyboard was covering the
        // lower address/phone fields instead of the screen scrolling to stay
        // above it. KeyboardAvoidingView compensates explicitly on both
        // platforms.
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
        >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollBody}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={isLoading} onRefresh={() => loadCart(true)} colors={[COLORS.coffee]} />
          }
        >
          <ResponsiveContainer maxWidth={920}>
            {checkoutStep === 'cart' && (
              <CartStep
                items={items}
                isSyncing={isSyncing}
                onUpdateQuantity={updateQuantity}
                onRemoveItem={removeItem}
                couponCode={couponCode}
                onChangeCouponCode={(val) => {
                  setCouponCode(val);
                  if (couponError) setCouponError(null);
                }}
                validatingCoupon={validatingCoupon}
                appliedCoupon={appliedCoupon}
                couponError={couponError}
                onApplyCoupon={handleApplyCoupon}
                onRemoveCoupon={handleRemoveCoupon}
                subtotal={subtotal}
                discountAmount={discountAmount}
                deliveryFee={deliveryFee}
                total={total}
                onProceedToDelivery={handleProceedToDelivery}
              />
            )}

            {checkoutStep === 'address' && (
              <AddressStep
                coords={coords}
                onLocationChange={(lat, lng) => {
                  setCoords({ latitude: lat, longitude: lng });
                  reverseGeocode(lat, lng);
                }}
                isLocating={isLocating}
                onLocatePress={handleGpsLocate}
                doorNo={doorNo}
                onChangeDoorNo={setDoorNo}
                street={street}
                onChangeStreet={setStreet}
                city={city}
                onChangeCity={setCity}
                stateName={stateName}
                onChangeStateName={setStateName}
                pincode={pincode}
                onChangePincode={setPincode}
                country={country}
                onChangeCountry={setCountry}
                phone={phone}
                onChangePhone={setPhone}
                isPhoneVerified={isCurrentPhoneVerified}
                onVerifyPhone={handleVerifyPhone}
                onBack={() => setCheckoutStep('cart')}
                onProceedToPayment={handleProceedToPayment}
              />
            )}

            {checkoutStep === 'payment' && (
              <PaymentStep
                doorNo={doorNo}
                street={street}
                city={city}
                stateName={stateName}
                pincode={pincode}
                country={country}
                phone={phone}
                isPhoneVerified={isCurrentPhoneVerified}
                subtotal={subtotal}
                appliedCoupon={appliedCoupon}
                discountAmount={discountAmount}
                deliveryFee={deliveryFee}
                total={total}
                paymentFailureNotice={paymentFailureNotice}
                isCheckingOut={isCheckingOut}
                isSyncing={isSyncing}
                onEditAddress={() => setCheckoutStep('address')}
                onStartCheckout={handleStartCheckout}
              />
            )}
          </ResponsiveContainer>
        </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* Razorpay Gateway Modal */}
      {createdOrder && createdOrder.razorpay_order_id && createdOrder.razorpay_key_id && (
        <RazorpayModal
          visible={showRazorpayModal}
          description={`Canine Meal Order #${createdOrder.id}`}
          razorpayOrderId={createdOrder.razorpay_order_id}
          razorpayKeyId={createdOrder.razorpay_key_id}
          amount={Number(createdOrder.total_amount) || total}
          userName={user?.first_name || 'Pet Parent'}
          userEmail={user?.email || 'petparent@gmail.com'}
          userPhone={toE164(country, phone)}
          onSuccess={handleRazorpaySuccess}
          onFailure={handleRazorpayFailure}
          onClose={() => setShowRazorpayModal(false)}
        />
      )}

      {/* Phone Verification Modal */}
      <PhoneVerificationModal
        visible={isPhoneModalVisible}
        country={country}
        phone={phone}
        onClose={() => setIsPhoneModalVisible(false)}
        onSuccess={(updatedUser) => {
          updateUser(updatedUser);
        }}
      />
    </SafeAreaView>
  );
}
