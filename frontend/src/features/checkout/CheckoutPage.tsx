import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { parsePhoneNumberFromString } from 'libphonenumber-js/min';
import { Map, MapMarker, MapControls, type MapRefHandle } from '../../components/ui/map';
import { fetchIpLocation, reverseGeocode as apiReverseGeocode, lookupPincode as apiLookupPincode } from '../../api/geo';
import { useAuthStore } from '../../store/auth';
import { useCartStore } from '../../store/cart';
import { checkoutCart } from '../../api/orders';
import type { OrderResponse } from '../../api/orders';
import { validateCoupon } from '../../api/coupons';
import { createPayment, simulatePaymentSuccess, simulatePaymentFailure, verifyRazorpayPayment } from '../../api/payments';
import type { PaymentResponse } from '../../api/payments';
import { loadRazorpaySDK } from '../../utils/razorpay';
import { sendWhatsAppOtp, verifyWhatsAppOtp } from '../../api/auth';
import { Eyebrow } from '../../components/Eyebrow';
import { CartDrawer } from '../../components/CartDrawer';
import { Header } from '../../components/Header';
import { FeaturePrivacyNote } from '../../components/FeaturePrivacyNote';
import { PhoneNumberInput } from '../../components/PhoneNumberInput';
import { DEFAULT_COUNTRY_ISO2 } from '../../constants/countries';
import { posthog } from '../../lib/posthog';
import { toE164, isValidForCountry, getCountry } from '../../utils/phone';
import { 
  ArrowLeft, 
  MapPin, ShieldCheck, Truck, Loader2, AlertCircle, ShoppingCart, Compass, Tag
} from 'lucide-react';
import { useOtpStatus } from '../../hooks/useOtpStatus';

const triggerCheckoutConfetti = () => {
  const canvas = document.createElement('canvas');
  canvas.style.position = 'fixed';
  canvas.style.left = '0';
  canvas.style.top = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '9999';
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const resizeCanvas = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  const colors = ['#D09E6B', '#362820', '#EBE0D0', '#F9F6F0', '#17233D'];
  interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
    rotation: number;
    rotationSpeed: number;
    opacity: number;
    shape: 'circle' | 'square';
  }
  const particles: Particle[] = [];

  const createBlast = (originX: number, angleRange: [number, number]) => {
    for (let i = 0; i < 65; i++) {
      const angle = angleRange[0] + Math.random() * (angleRange[1] - angleRange[0]);
      const speed = 10 + Math.random() * 20;
      particles.push({
        x: originX,
        y: 0,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 5 + Math.random() * 8,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: -0.1 + Math.random() * 0.2,
        opacity: 1,
        shape: Math.random() > 0.5 ? 'circle' : 'square'
      });
    }
  };

  const createTopShower = () => {
    for (let i = 0; i < 110; i++) {
      const angle = Math.PI / 3 + Math.random() * (Math.PI / 3);
      const speed = 3 + Math.random() * 12;
      particles.push({
        x: Math.random() * window.innerWidth,
        y: -15,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 4 + Math.random() * 8,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: -0.05 + Math.random() * 0.1,
        opacity: 1,
        shape: Math.random() > 0.5 ? 'circle' : 'square'
      });
    }
  };

  createBlast(0, [Math.PI / 8, Math.PI * 3 / 8]);
  createBlast(window.innerWidth, [Math.PI * 5 / 8, Math.PI * 7 / 8]);
  createTopShower();

  let active = true;
  const startTime = Date.now();

  const update = () => {
    if (!active) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const elapsed = Date.now() - startTime;
    if (elapsed > 2500) {
      active = false;
      window.removeEventListener('resize', resizeCanvas);
      try {
        document.body.removeChild(canvas);
      } catch (e) {}
      return;
    }

    particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.20;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.rotation += p.rotationSpeed;
      
      if (elapsed > 1500) {
        p.opacity = Math.max(0, 1 - (elapsed - 1500) / 1000);
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.globalAlpha = p.opacity;
      ctx.fillStyle = p.color;

      if (p.shape === 'square') {
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    requestAnimationFrame(update);
  };

  requestAnimationFrame(update);
};

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, accessToken, setAuth } = useAuthStore();
  const { 
    items: cartItems, 
    totalAmount, 
    clear: clearCart,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    loadCart,
  } = useCartStore();

  // Always confirm the cart with the server before paying; elsewhere it is refreshed only every 10 minutes.
  useEffect(() => {
    if (user) loadCart({ force: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  
  const [doorNo, setDoorNo] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [country, setCountry] = useState('');
  const [pincode, setPincode] = useState('');

  const [checkoutCouponInput, setCheckoutCouponInput] = useState('');
  const [checkoutCouponError, setCheckoutCouponError] = useState<string | null>(null);
  const [isApplyingCheckoutCoupon, setIsApplyingCheckoutCoupon] = useState(false);

  const handleApplyCheckoutCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutCouponInput.trim()) return;

    setIsApplyingCheckoutCoupon(true);
    setCheckoutCouponError(null);

    try {
      const res = await validateCoupon(checkoutCouponInput.trim(), totalAmount);
      applyCoupon({
        code: res.code,
        discountType: res.discount_type,
        discountValue: Number(res.discount_value),
        discountAmount: Number(res.discount_amount),
        message: res.message,
      });
      setCheckoutCouponInput('');
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Invalid or expired coupon code.';
      setCheckoutCouponError(msg);
    } finally {
      setIsApplyingCheckoutCoupon(false);
    }
  };

  const finalCheckoutAmount = Math.max(0, totalAmount - (appliedCoupon?.discountAmount || 0));
  // Parses with libphonenumber-js so both the country AND the national
  // number are detected correctly, rather than assuming India.
  const parsePhoneForState = (rawPhone?: string | null) => {
    if (!rawPhone) return { country: DEFAULT_COUNTRY_ISO2, digits: '' };
    const parsed = parsePhoneNumberFromString(/^\d{11,}$/.test(rawPhone) ? `+${rawPhone}` : rawPhone, DEFAULT_COUNTRY_ISO2 as any);
    if (parsed && parsed.country) {
      return { country: parsed.country, digits: parsed.nationalNumber };
    }
    return { country: DEFAULT_COUNTRY_ISO2, digits: rawPhone.replace(/\D/g, '').slice(-10) };
  };

  const [phoneCountry, setPhoneCountry] = useState(() => parsePhoneForState(user?.phone).country);
  const [phone, setPhone] = useState(() => parsePhoneForState(user?.phone).digits);
  const [isLookupLoading, setIsLookupLoading] = useState(false);
  const [detectedCountryCode, setDetectedCountryCode] = useState('in');
  
  const [isLocating, setIsLocating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Placed Order & Payment Simulation state
  const [placedOrder, setPlacedOrder] = useState<OrderResponse | null>(null);
  const [paymentSession, setPaymentSession] = useState<PaymentResponse | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'CARD' | 'CASH'>('CARD');
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'IDLE' | 'PROCESSING' | 'SUCCESS' | 'FAILED'>('IDLE');

  // Phone Verification States
  const [isVerifyWarningOpen, setIsVerifyWarningOpen] = useState(false);
  const [isVerifyingPhone, setIsVerifyingPhone] = useState(false);
  const [verificationStep, setVerificationStep] = useState<1 | 2>(1);
  const [verificationChannel, setVerificationChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [codesLeft, setCodesLeft] = useState<{ left: number; limit: number } | null>(null);
  const otpStatus = useOtpStatus(isValidForCountry(phoneCountry, phone) ? toE164(phoneCountry, phone) : null, isVerifyingPhone && verificationStep === 1);
  const resumeCode = () => {
    if (!otpStatus) return;
    setCodesLeft({ left: otpStatus.attempts_remaining, limit: otpStatus.attempts_limit });
    setCooldownCountdown(otpStatus.cooldown_seconds);
    setVerificationStep(2);
  };
  const [verificationCode, setVerificationCode] = useState('');
  const [isVerifyingLoading, setIsVerifyingLoading] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [cooldownCountdown, setCooldownCountdown] = useState(0);

  // Manage SMS resend cooldown timer countdown
  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (cooldownCountdown > 0 && isVerifyingPhone) {
      timer = setInterval(() => {
        setCooldownCountdown((prev) => prev - 1);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [cooldownCountdown, isVerifyingPhone]);



  // Trigger confetti explosion on successful checkout
  useEffect(() => {
    if (paymentStatus === 'SUCCESS') {
      triggerCheckoutConfetti();
    }
  }, [paymentStatus]);

  useEffect(() => {
    if (user) {
      const parsedPhone = parsePhoneForState(user.phone);
      setPhoneCountry(parsedPhone.country);
      setPhone(parsedPhone.digits);
    }
  }, [user]);

  const mapRef = useRef<MapRefHandle | null>(null);
  const [mapCoords, setMapCoords] = useState<{ lat: number; lng: number }>({
    lat: 13.0827,
    lng: 80.2707,
  });

  // Dynamic Razorpay Checkout SDK Script Injection
  useEffect(() => {
    loadRazorpaySDK();
  }, []);

  const updateMapMarker = (lat: number, lng: number) => {
    setMapCoords({ lat, lng });
    if (mapRef.current) {
      mapRef.current.flyTo({
        center: [lng, lat],
        zoom: 15,
        duration: 1200,
      });
    }
  };

  const geocodeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (geocodeTimerRef.current) {
        clearTimeout(geocodeTimerRef.current);
      }
    };
  }, []);

  const reverseGeocode = (lat: number, lon: number, updateMap = true, delay = 0) => {
    if (geocodeTimerRef.current) {
      clearTimeout(geocodeTimerRef.current);
      geocodeTimerRef.current = null;
    }

    const executeLookup = async () => {
      try {
        const data = await apiReverseGeocode(lat, lon);
        if (data && data.address) {
          const addr = data.address;
          setDoorNo(addr.house_number || addr.building || '');
          
          // Build a complete street description incorporating road, district, and postcode
          const streetParts = [
            addr.road || addr.pedestrian || addr.suburb || addr.neighbourhood || '',
            addr.city_district || '',
            addr.postcode || ''
          ].filter(Boolean);
          
          setStreet(streetParts.join(', '));
          setCity(addr.city || addr.town || addr.village || addr.county || '');
          setState(addr.state || addr.region || '');
          setCountry(addr.country || '');
          
          if (addr.postcode) {
            setPincode(addr.postcode);
          }

          if (addr.country_code) {
            setDetectedCountryCode(addr.country_code.toLowerCase());
          }

          if (updateMap) {
            updateMapMarker(lat, lon);
          }
          
          // Display approximate location status warning
          setErrorMessage('⚠️ Location auto-detection is approximate. Please verify and edit all address fields below.');
        } else {
          setErrorMessage('Could not resolve coordinates to a physical address. Please enter details manually.');
        }
      } catch (err) {
        console.error('Reverse geocoding failed:', err);
        setErrorMessage('Failed to resolve address from coordinates.');
      }
    };

    if (delay > 0) {
      geocodeTimerRef.current = setTimeout(executeLookup, delay);
    } else {
      executeLookup();
    }
  };

  const handleDetectLocation = () => {
    setIsLocating(true);
    setErrorMessage('');

    const fallbackToIpGeocode = async () => {
      try {
        const ipData = await fetchIpLocation();
        
        if (ipData.latitude !== undefined && ipData.longitude !== undefined) {
          reverseGeocode(ipData.latitude, ipData.longitude, true);
        } else {
          throw new Error('IP coordinates not found');
        }
      } catch (err: any) {
        console.error('IP geocoding fallback failed:', err);
        setErrorMessage('Failed to detect location automatically. Please enter your address manually.');
      } finally {
        setIsLocating(false);
      }
    };

    if (!navigator.geolocation) {
      fallbackToIpGeocode();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          await reverseGeocode(latitude, longitude, true);
        } catch (err) {
          console.error('Error reverse geocoding browser coordinates:', err);
        } finally {
          setIsLocating(false);
        }
      },
      (err) => {
        console.warn('Browser Geolocation failed, attempting IP fallback...', err);
        fallbackToIpGeocode();
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const getCountryCode = (countryName: string): string => {
    const name = countryName.trim().toLowerCase();
    if (!name) return '';
    if (name.includes('india')) return 'in';
    if (name.includes('united states') || name.includes('usa') || name.includes('us')) return 'us';
    if (name.includes('united kingdom') || name.includes('uk') || name.includes('gb') || name.includes('england')) return 'gb';
    if (name.includes('canada')) return 'ca';
    if (name.includes('australia')) return 'au';
    if (name.includes('germany')) return 'de';
    if (name.includes('france')) return 'fr';
    return '';
  };

  const handleZipLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pincode.trim()) {
      setErrorMessage('Please enter a Pincode / Zip Code.');
      return;
    }

    setIsLookupLoading(true);
    setErrorMessage('');

    try {
      const data = await apiLookupPincode(pincode);
      
      if (data && data.length > 0) {
        const result = data[0];
        const lat = parseFloat(result.lat);
        const lon = parseFloat(result.lon);
        
        await reverseGeocode(lat, lon, true);
      } else {
        const activeCountryCode = getCountryCode(country) || detectedCountryCode || 'in';
        setErrorMessage(`Pincode / Zip Code not found (${activeCountryCode.toUpperCase()}). Please enter details manually.`);
      }
    } catch (err) {
      console.error('Pincode lookup failed:', err);
      setErrorMessage('Failed to search pincode details.');
    } finally {
      setIsLookupLoading(false);
    }
  };

  const handleIpLocate = async () => {
    setIsLocating(true);
    setErrorMessage('');
    try {
      const ipData = await fetchIpLocation();
      
      if (ipData.latitude !== undefined && ipData.longitude !== undefined) {
        reverseGeocode(ipData.latitude, ipData.longitude, true);
        setErrorMessage('🌐 Located approximately via secure IP Geolocation.');
      } else {
        throw new Error('IP coordinates not found');
      }
    } catch (err: any) {
      console.error('IP geocoding failed:', err);
      setErrorMessage('Failed to detect location via IP. Please enter your address manually.');
    } finally {
      setIsLocating(false);
    }
  };

  const handleStartPhoneVerification = () => {
    if (!isValidForCountry(phoneCountry, phone)) {
      setErrorMessage(`Please enter a valid phone number for ${getCountry(phoneCountry).name}.`);
      return;
    }

    setErrorMessage('');
    setVerifyError(null);
    setVerificationCode('');
    setVerificationStep(1);
    setVerificationChannel('whatsapp');
    setCodesLeft(null);
    setIsVerifyingPhone(true);
  };

  const handleSendOtp = async (channel: 'whatsapp' | 'sms' = 'whatsapp') => {
    setIsVerifyingLoading(true);
    setVerifyError(null);
    const fullPhone = toE164(phoneCountry, phone);
    try {
      const result = await sendWhatsAppOtp(fullPhone, channel);
      setVerificationChannel(result.channel === 'sms' ? 'sms' : 'whatsapp');
      if (result.attempts_remaining !== undefined && result.attempts_limit !== undefined) {
        setCodesLeft({ left: result.attempts_remaining, limit: result.attempts_limit });
      }
      setVerificationStep(2);
      setCooldownCountdown(60);
    } catch (err: any) {
      console.error('Error sending OTP:', err);
      setVerifyError(err.response?.data?.detail || "Couldn't send the code. Please try again in a moment.");
    } finally {
      setIsVerifyingLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!verificationCode) {
      setVerifyError('Please enter the 6-digit OTP code.');
      return;
    }
    setIsVerifyingLoading(true);
    setVerifyError(null);
    const fullPhone = toE164(phoneCountry, phone);
    try {
      const updatedUser = await verifyWhatsAppOtp(fullPhone, verificationCode);

      setAuth(updatedUser, accessToken);
      setIsVerifyingPhone(false);
      setErrorMessage('');
    } catch (err: any) {
      console.error('OTP Verification failed:', err);
      setVerifyError(err.response?.data?.detail || err.message || 'Incorrect OTP code. Please try again.');
    } finally {
      setIsVerifyingLoading(false);
    }
  };

  const handleCloseVerification = () => {
    setIsVerifyingPhone(false);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    posthog.capture('checkout_place_order_clicked');
    console.log("handlePlaceOrder triggered!");
    console.log("Current User:", user);
    console.log("Phone number state:", phone);
    console.log("Is phone verified:", user?.is_phone_verified);

    if (!user?.is_phone_verified) {
      console.log("Encountered unverified user - opening warning popup modal!");
      setIsVerifyWarningOpen(true);
      return;
    }

    const missingFields: string[] = [];
    if (!doorNo) missingFields.push('Door / Flat No');
    if (!street) missingFields.push('Street Name');
    if (!city) missingFields.push('City');
    if (!state) missingFields.push('State / Region');
    if (!country) missingFields.push('Country');
    if (!phone) missingFields.push('Contact Phone Number');

    if (missingFields.length > 0) {
      console.log("Address verification failed - missing fields:", missingFields);
      setErrorMessage(`Please fill in: ${missingFields.join(', ')}.`);
      return;
    }

    if (!isValidForCountry(phoneCountry, phone)) {
      console.log("Phone validation failed");
      setErrorMessage(`Please enter a valid phone number for ${getCountry(phoneCountry).name}.`);
      return;
    }

    const combinedAddress = `Door No: ${doorNo}, ${street}, ${city}, ${state}, ${country}`;

    if (combinedAddress.trim().length < 10) {
      console.log("Address length validation failed");
      setErrorMessage('Please enter a valid shipping address (minimum 10 characters).');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    console.log("Proceeding to checkoutCart API call...");

    try {
      const order = await checkoutCart(combinedAddress, 'CARD', toE164(phoneCountry, phone), appliedCoupon?.code);
      posthog.capture('checkout_order_placed', { order_id: order.id, amount: order.total_amount });
      setPlacedOrder(order);
      if (order.razorpay_order_id) {
        setPaymentSession({
          id: 0,
          order_id: order.id,
          payment_method: 'CARD',
          amount: order.total_amount,
          status: 'PENDING',
          transaction_id: null,
          razorpay_order_id: order.razorpay_order_id,
          razorpay_key_id: order.razorpay_key_id,
          created_at: order.created_at,
          updated_at: order.updated_at
        });
      } else {
        setPaymentSession(null);
      }
    } catch (err: any) {
      console.error('Checkout failed:', err);
      setErrorMessage(
        err.response?.data?.detail || 
        'Failed to process checkout. Please check your network and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckoutSuccess = () => {
    clearCart();
    setDoorNo('');
    setStreet('');
    setCity('');
    setState('');
    setCountry('');
    setPincode('');
    navigate('/orders');
  };

  const handlePayment = async (simulateSuccess: boolean) => {
    if (!placedOrder) return;
    posthog.capture('checkout_payment_button_clicked', { payment_method: paymentMethod, order_id: placedOrder.id });

    if (paymentMethod === 'CARD') {
      if (!simulateSuccess) {
        setPaymentStatus('PROCESSING');
        setErrorMessage('');
        try {
          if (!paymentSession) {
            await createPayment(placedOrder.id, paymentMethod);
          }
          await simulatePaymentFailure(placedOrder.id);
          setPaymentStatus('FAILED');
          setErrorMessage('Payment simulation declined. Please try again with a valid card.');
        } catch (err: any) {
          setPaymentStatus('FAILED');
          setErrorMessage(err.response?.data?.detail || 'Failed to simulate payment decline.');
        }
        return;
      }

      setPaymentStatus('PROCESSING');
      setErrorMessage('');

      try {
        const session = paymentSession || await createPayment(placedOrder.id, paymentMethod);
        
        if (session.razorpay_order_id && session.razorpay_key_id) {
          const options = {
            key: session.razorpay_key_id,
            amount: Math.round(parseFloat(session.amount) * 100),
            currency: 'INR',
            name: "Hearth & One",
            description: `Order Subscription #${placedOrder.id}`,
            order_id: session.razorpay_order_id,
            handler: async (response: any) => {
              setPaymentStatus('PROCESSING');
              try {
                const verifyRes = await verifyRazorpayPayment({
                  order_id: placedOrder.id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_signature: response.razorpay_signature,
                });
                if (verifyRes.status === 'COMPLETED' || (verifyRes.status as string) === 'success') {
                  posthog.capture('checkout_payment_success', { order_id: placedOrder.id, payment_method: 'razorpay' });
                  setPaymentStatus('SUCCESS');
                  handleCheckoutSuccess();
                } else {
                  posthog.capture('checkout_payment_failed', { order_id: placedOrder.id, reason: 'signature_mismatch' });
                  setPaymentStatus('FAILED');
                  setErrorMessage('Razorpay verification signature failed. Order cancelled.');
                }
              } catch (err: any) {
                posthog.capture('checkout_payment_failed', { order_id: placedOrder.id, reason: 'verify_error' });
                setPaymentStatus('FAILED');
                setErrorMessage(err.response?.data?.detail || 'Razorpay signature verification rejected.');
              }
            },
            prefill: {
              name: user?.first_name || 'Pet Parent',
              email: user?.email || '',
            },
            theme: {
              color: '#D97706',
            },
            modal: {
              ondismiss: () => {
                posthog.capture('checkout_payment_failed', { order_id: placedOrder.id, reason: 'dismissed' });
                setPaymentStatus('FAILED');
                setErrorMessage('Payment window dismissed by user.');
              }
            }
          };
          
          const isLoaded = await loadRazorpaySDK();
          if (isLoaded && (window as any).Razorpay) {
            const rzp = new (window as any).Razorpay(options);
            rzp.open();
          } else {
            setPaymentStatus('FAILED');
            setErrorMessage('Razorpay checkout SDK failed to load. Please check your internet connection.');
          }
        } else {
          if (!cardNumber || !cardHolder || !cardExpiry || !cardCvv) {
            setPaymentStatus('IDLE');
            setErrorMessage('Please enter all mock card details (or configure Razorpay API keys in backend).');
            return;
          }
          await simulatePaymentSuccess(placedOrder.id);
          posthog.capture('checkout_payment_success', { order_id: placedOrder.id, payment_method: 'card_simulated' });
          setPaymentStatus('SUCCESS');
          handleCheckoutSuccess();
        }
      } catch (err: any) {
        console.error('Payment processing failed:', err);
        posthog.capture('checkout_payment_failed', { order_id: placedOrder.id, reason: 'exception' });
        setPaymentStatus('FAILED');
        setErrorMessage(
          err.response?.data?.detail || 
          'Failed to process payment session. Please try again.'
        );
      }
    } else {
      setPaymentStatus('PROCESSING');
      setErrorMessage('');
      try {
        await createPayment(placedOrder.id, paymentMethod);
        await simulatePaymentSuccess(placedOrder.id);
        posthog.capture('checkout_payment_success', { order_id: placedOrder.id, payment_method: 'cod' });
        setPaymentStatus('SUCCESS');
        handleCheckoutSuccess();
      } catch (err: any) {
        posthog.capture('checkout_payment_failed', { order_id: placedOrder.id, reason: 'cod_error' });
        setPaymentStatus('FAILED');
        setErrorMessage(err.response?.data?.detail || 'COD payment initialization failed.');
      }
    }
  };

  return (
    <div className="min-h-screen bg-paper flex flex-col font-body selection:bg-turmeric selection:text-paper w-full">
      {/* Full-width Top Navigation Header bar */}
      <Header activeTab="shop" onCartToggle={() => setIsCartOpen(true)} />

      {/* Centered Main Content Wrapper */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 md:px-8 py-8">

      {/* Back Link */}
      <div className="mb-8 text-left">
        <button
          onClick={() => navigate('/shop/app')}
          className="font-mono text-[9px] uppercase tracking-wider text-ink opacity-70 hover:opacity-100 flex items-center space-x-1"
        >
          <ArrowLeft className="w-3 h-3" />
          <span>Back to Product Ledger</span>
        </button>
      </div>

      {placedOrder ? (
        /* Payment Simulation Screen */
        <div className="max-w-2xl mx-auto border-double border-4 border-cardboard bg-paperLight p-8 rounded-none shadow-md my-12 text-left space-y-6 relative animate-fade-in-up">
          <div className="absolute top-0 right-8 bg-cardboard bg-opacity-35 text-ink font-mono text-[8px] uppercase tracking-widest px-3 py-1 rounded-b-none border-x border-b border-cardboard font-bold">
            SECURE CHECKOUT TERMINAL
          </div>

          <div className="space-y-1">
            <Eyebrow label="STEP 2 OF 2 — PAYMENT PROCESSOR" />
            <h2 className="font-display font-black text-3xl uppercase tracking-tight text-ink">
              Secure Sourced Payment
            </h2>
            <p className="font-body text-xs text-ink opacity-70">
              Confirm your checkout selection for Order ID <span className="font-mono font-bold text-herb">#{placedOrder.id}</span>.
            </p>
          </div>

          <hr className="border-t border-dashed border-cardboard" />

          {paymentStatus === 'SUCCESS' ? (
            /* Success confirmation display */
            <div className="text-center py-8 space-y-6 animate-fade-in-up">
              <div className="w-20 h-20 bg-paper border-4 border-double border-cardboard text-herb flex items-center justify-center mx-auto animate-pulse">
                <ShieldCheck className="w-12 h-12" />
              </div>
              <div className="space-y-2">
                <h3 className="font-display font-black text-2xl uppercase tracking-tight text-ink">Payment Successful!</h3>
                <p className="font-body text-xs text-ink opacity-80 max-w-sm mx-auto leading-relaxed">
                  Your payment of <span className="font-mono font-bold text-turmeric">₹{parseFloat(placedOrder.total_amount).toFixed(2)}</span> has been confirmed. Recipes are being prepared fresh in the kitchen!
                </p>
              </div>
              <button
                onClick={() => navigate('/orders')}
                className="bg-turmeric text-ink font-mono text-[10px] uppercase font-bold px-8 py-4 rounded-none tracking-wider hover-bounce cursor-pointer shadow-sm"
              >
                Go to Order History 🐾
              </button>
            </div>
          ) : (
            /* Form inputs */
            <div className="space-y-6">
              <div className="flex justify-between items-center bg-paper p-4 rounded-none border border-cardboard border-dashed">
                <div>
                  <span className="font-mono text-[9px] uppercase text-cardboard font-bold block">Grand Total Due</span>
                  <span className="font-mono font-bold text-turmeric text-lg">₹{parseFloat(placedOrder.total_amount).toFixed(2)}</span>
                </div>
                <div className="flex space-x-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CARD')}
                    className={`font-mono text-[9px] uppercase font-bold py-2 px-4 rounded-none border ${
                      paymentMethod === 'CARD' ? 'bg-herb text-paper border-herb' : 'border-cardboard text-ink hover:bg-paper'
                    } cursor-pointer transition-colors`}
                  >
                    Credit Card 💳
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CASH')}
                    className={`font-mono text-[9px] uppercase font-bold py-2 px-4 rounded-none border ${
                      paymentMethod === 'CASH' ? 'bg-herb text-paper border-herb' : 'border-cardboard text-ink hover:bg-paper'
                    } cursor-pointer transition-colors`}
                  >
                    Cash / COD 💵
                  </button>
                </div>
              </div>

              <FeaturePrivacyNote>
                Payment is processed directly by Razorpay — we never see or store your card, UPI, or bank
                details. Your name, address, and phone are shared with our shipping partners only to deliver
                this order.
              </FeaturePrivacyNote>

              {paymentMethod === 'CARD' && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="cardholder" className="font-mono text-[9px] uppercase font-bold text-herb tracking-wide block">
                      Cardholder Name:
                    </label>
                    <input
                      type="text"
                      id="cardholder"
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value)}
                      placeholder="e.g. John Doe"
                      className="w-full px-3 py-2 border border-cardboard rounded-none bg-paper font-body text-xs text-ink placeholder-cardboard focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric"
                      disabled={paymentStatus === 'PROCESSING'}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="cardNumber" className="font-mono text-[9px] uppercase font-bold text-herb tracking-wide block">
                      Card Number:
                    </label>
                    <input
                      type="text"
                      id="cardNumber"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      placeholder="e.g. 4111 1111 1111 1111"
                      className="w-full px-3 py-2 border border-cardboard rounded-none bg-paper font-body text-xs text-ink placeholder-cardboard focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric"
                      disabled={paymentStatus === 'PROCESSING'}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="expiry" className="font-mono text-[9px] uppercase font-bold text-herb tracking-wide block">
                        Expiry Date:
                      </label>
                      <input
                        type="text"
                        id="expiry"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        placeholder="MM/YY"
                        className="w-full px-3 py-2 border border-cardboard rounded-none bg-paper font-body text-xs text-ink placeholder-cardboard focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric"
                        disabled={paymentStatus === 'PROCESSING'}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="cvv" className="font-mono text-[9px] uppercase font-bold text-herb tracking-wide block">
                        CVV Code:
                      </label>
                      <input
                        type="password"
                        id="cvv"
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value)}
                        placeholder="123"
                        maxLength={4}
                        className="w-full px-3 py-2 border border-cardboard rounded-none bg-paper font-body text-xs text-ink placeholder-cardboard focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric"
                        disabled={paymentStatus === 'PROCESSING'}
                      />
                    </div>
                  </div>
                </div>
              )}

              {errorMessage && (
                <div className="border border-turmeric border-opacity-35 bg-navy/10 p-3 rounded-none flex items-start space-x-2 text-paprika font-body text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className={`grid grid-cols-1 ${paymentMethod === 'CARD' && paymentSession?.razorpay_order_id ? 'sm:grid-cols-1' : 'sm:grid-cols-2'} gap-4 pt-2`}>
                <button
                  onClick={() => handlePayment(true)}
                  disabled={paymentStatus === 'PROCESSING'}
                  className="bg-herb hover:bg-opacity-95 text-paperLight font-body font-bold text-xs uppercase py-3.5 rounded-none tracking-wide transition-colors shadow-sm disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer hover-bounce"
                >
                  {paymentStatus === 'PROCESSING' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : paymentMethod === 'CASH' ? (
                    <span>💳 Confirm COD Order</span>
                  ) : paymentSession?.razorpay_order_id ? (
                    <span>💳 Pay with Razorpay</span>
                  ) : (
                    <span>💳 Complete Payment (Simulate Success)</span>
                  )}
                </button>
                {paymentMethod === 'CARD' && !paymentSession?.razorpay_order_id && (
                  <button
                    onClick={() => handlePayment(false)}
                    disabled={paymentStatus === 'PROCESSING'}
                    className="border border-cardboard text-ink hover:bg-navy/10 font-body font-bold text-xs uppercase py-3.5 rounded-none tracking-wide transition-colors shadow-sm disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer hover-bounce"
                  >
                    <span>⚠️ Simulate Failure</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      ) : cartItems.length === 0 ? (
        /* Empty State */
        <div className="max-w-md mx-auto border border-cardboard bg-paperLight p-8 rounded-sm text-center shadow-md my-12">
          <ShoppingCart className="w-12 h-12 text-cardboard mx-auto mb-4 stroke-1" />
          <h4 className="font-display font-bold text-lg text-ink mb-2">Your Ledger is Empty</h4>
          <p className="font-body text-xs text-ink opacity-80 mb-6">
            You cannot proceed to checkout without adding human-grade recipes to your cart first.
          </p>
          <button
            onClick={() => navigate('/shop/app')}
            className="bg-turmeric text-ink font-body font-bold text-xs uppercase px-4 py-2.5 rounded-sm tracking-wide"
          >
            Sourced Products Catalog
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start text-left">
          {/* Left Column - Shipping Form */}
          <div className="lg:col-span-7 space-y-6">
            <div className="border-double border-4 border-cardboard bg-paperLight p-8 rounded-none shadow-md space-y-6 relative animate-fade-in-up">
              <div className="space-y-1">
                <Eyebrow label="STEP 1 OF 2 — DELIVERY DETAILS" />
                <h2 className="font-display font-black text-3xl uppercase tracking-tight text-ink">
                  Sourcing Shipping Address
                </h2>
              </div>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-2 border-b border-dashed border-cardboard border-opacity-40">
                <p className="font-body text-xs text-ink opacity-70 leading-relaxed max-w-md">
                  Every order is prepared fresh in our veterinary kitchen. Provide a clear address for safe delivery.
                </p>
                <div className="flex space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    disabled={isLocating || isSubmitting}
                    className="font-mono text-[9px] uppercase tracking-wider text-herb border border-herb border-dashed hover:bg-paper rounded-none px-3 py-2 flex items-center space-x-1 hover:text-ink transition-colors disabled:opacity-50 hover-bounce cursor-pointer"
                  >
                    {isLocating ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin text-herb" />
                        <span>Locating...</span>
                      </>
                    ) : (
                      <>
                        <Compass className="w-3 h-3 text-herb" />
                        <span>GPS Locate 🐾</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleIpLocate}
                    disabled={isLocating || isSubmitting}
                    className="font-mono text-[9px] uppercase tracking-wider text-turmeric border border-turmeric border-dashed hover:bg-paper rounded-none px-3 py-2 flex items-center space-x-1 hover:text-ink transition-colors disabled:opacity-50 hover-bounce cursor-pointer"
                  >
                    {isLocating ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin text-turmeric" />
                        <span>Locating...</span>
                      </>
                    ) : (
                      <>
                        <MapPin className="w-3 h-3 text-turmeric" />
                        <span>IP Locate 🌐</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <form onSubmit={handlePlaceOrder} className="space-y-4">
                {/* Pincode / Zip Code Quick Search Lookup */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label htmlFor="pincode" className="font-mono text-[9px] uppercase font-bold text-herb tracking-wide block">
                      🔍 Quick Zip / Pincode Lookup:
                    </label>
                    <input
                      type="text"
                      id="pincode"
                      autoComplete="new-password"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      placeholder="e.g. 600016 or 90210"
                      className="w-full px-3 py-2 border border-cardboard rounded-none bg-paper font-body text-xs text-ink placeholder-cardboard focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                      disabled={isSubmitting || isLookupLoading}
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <button
                      type="button"
                      onClick={handleZipLookup}
                      disabled={isSubmitting || isLookupLoading || !pincode.trim()}
                      className="w-full bg-turmeric text-ink hover:bg-opacity-95 font-mono text-[9px] uppercase py-2.5 font-bold rounded-none disabled:opacity-50 transition-all flex items-center justify-center space-x-1.5 hover-bounce cursor-pointer"
                    >
                      {isLookupLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <span>Lookup 🔍</span>
                      )}
                    </button>
                  </div>
                </div>

                <hr className="border-t border-dashed border-cardboard border-opacity-40" />

                {/* Row 1: Door No & Street */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-1 space-y-1.5">
                    <label htmlFor="doorNo" className="font-mono text-[9px] uppercase font-bold text-herb tracking-wide block">
                      🏡 Door / Flat No:
                    </label>
                    <input
                      type="text"
                      id="doorNo"
                      autoComplete="new-password"
                      value={doorNo}
                      onChange={(e) => setDoorNo(e.target.value)}
                      placeholder="e.g. Flat 4B"
                      className="w-full px-3 py-2 border border-cardboard rounded-none bg-paper font-body text-xs text-ink placeholder-cardboard focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                      disabled={isSubmitting}
                      required
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1.5">
                    <label htmlFor="street" className="font-mono text-[9px] uppercase font-bold text-herb tracking-wide block">
                      🛣️ Street Name:
                    </label>
                    <input
                      type="text"
                      id="street"
                      autoComplete="new-password"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="e.g. Baker Street"
                      className="w-full px-3 py-2 border border-cardboard rounded-none bg-paper font-body text-xs text-ink placeholder-cardboard focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                      disabled={isSubmitting}
                      required
                    />
                  </div>
                </div>

                {/* Row 2: City & State */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="city" className="font-mono text-[9px] uppercase font-bold text-herb tracking-wide block">
                      🌆 City:
                    </label>
                    <input
                      type="text"
                      id="city"
                      autoComplete="new-password"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. London"
                      className="w-full px-3 py-2 border border-cardboard rounded-none bg-paper font-body text-xs text-ink placeholder-cardboard focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                      disabled={isSubmitting}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="state" className="font-mono text-[9px] uppercase font-bold text-herb tracking-wide block">
                      📍 State / Region:
                    </label>
                    <input
                      type="text"
                      id="state"
                      autoComplete="new-password"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="e.g. England"
                      className="w-full px-3 py-2 border border-cardboard rounded-none bg-paper font-body text-xs text-ink placeholder-cardboard focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                      disabled={isSubmitting}
                      required
                    />
                  </div>
                </div>

                {/* Row 3: Country & Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="country" className="font-mono text-[9px] uppercase font-bold text-herb tracking-wide block">
                      🇬🇧 Country:
                    </label>
                    <input
                      type="text"
                      id="country"
                      autoComplete="new-password"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="e.g. United Kingdom"
                      className="w-full px-3 py-2 border border-cardboard rounded-none bg-paper font-body text-xs text-ink placeholder-cardboard focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                      disabled={isSubmitting}
                      required
                    />
                  </div>
                  <div className="space-y-1.5" id="phone-container">
                    <div className="flex justify-between items-baseline">
                      <label htmlFor="phone" className="font-mono text-[9px] uppercase font-bold text-herb tracking-wide block">
                        📞 Contact Phone Number:
                      </label>
                      {user?.is_phone_verified ? (
                        <span className="font-mono text-[8px] text-herb font-bold flex items-center space-x-1 uppercase tracking-wider">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Phone Verified</span>
                        </span>
                      ) : (
                        <span className="font-mono text-[8px] text-paprika font-bold uppercase tracking-wider">
                          Unverified
                        </span>
                      )}
                    </div>
                    <div className="flex space-x-2">
                      <div className="flex-grow">
                        <PhoneNumberInput
                          country={phoneCountry}
                          onCountryChange={setPhoneCountry}
                          nationalNumber={phone}
                          onNationalNumberChange={setPhone}
                          disabled={!!(isSubmitting || user?.is_phone_verified)}
                          placeholder="0000000000"
                        />
                      </div>
                      {!user?.is_phone_verified && (
                        <button
                          type="button"
                          onClick={handleStartPhoneVerification}
                          disabled={!isValidForCountry(phoneCountry, phone)}
                          title={!isValidForCountry(phoneCountry, phone) ? `Enter a valid phone number for ${getCountry(phoneCountry).name}` : undefined}
                          className="bg-ink hover:bg-opacity-95 text-paperLight font-mono text-[9px] uppercase font-bold px-4 py-2 border border-cardboard cursor-pointer shrink-0 transition-colors shadow-xs disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-opacity-100"
                        >
                          Verify Phone
                        </button>
                      )}
                    </div>
                    {phone.length > 0 && !isValidForCountry(phoneCountry, phone) && (
                      <p className="font-mono text-[9px] text-paprika font-bold">
                        Enter a valid phone number for {getCountry(phoneCountry).name}.
                      </p>
                    )}
                  </div>
                </div>

                {/* Interactive mapcn Map Container */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-mono text-[9px] uppercase font-bold text-herb tracking-wide block">
                      📍 Verify Delivery Location (Drag pin, click map, or use Locate Me):
                    </label>
                    <span className="font-mono text-[9px] text-ink opacity-60 hidden sm:inline">
                      [{mapCoords.lat.toFixed(4)}, {mapCoords.lng.toFixed(4)}]
                    </span>
                  </div>
                  <div 
                    className="h-64 w-full border-double border-4 border-cardboard rounded-none shadow-sm relative overflow-hidden bg-paper"
                    style={{ zIndex: 1 }}
                  >
                    <Map
                      ref={mapRef}
                      center={[mapCoords.lng, mapCoords.lat]}
                      zoom={14}
                      className="w-full h-full min-h-[250px]"
                      onClick={(coords) => {
                        setMapCoords({ lat: coords.lat, lng: coords.lng });
                        reverseGeocode(coords.lat, coords.lng, false, 350);
                      }}
                    >
                      {/* Floating In-Map Controls with "Locate Me" */}
                      <MapControls
                        position="top-right"
                        showZoom={true}
                        showCompass={true}
                        showGeolocate={true}
                        isLocating={isLocating}
                        onGeolocate={(coords) => {
                          setMapCoords({ lat: coords.latitude, lng: coords.longitude });
                          reverseGeocode(coords.latitude, coords.longitude, false, 0);
                        }}
                      />

                      {/* Custom Draggable Delivery Pin */}
                      <MapMarker
                        position={[mapCoords.lng, mapCoords.lat]}
                        draggable={true}
                        onDragEnd={(coords) => {
                          setMapCoords({ lat: coords.lat, lng: coords.lng });
                          reverseGeocode(coords.lat, coords.lng, false, 350);
                        }}
                      >
                        <div className="flex flex-col items-center cursor-grab active:cursor-grabbing -translate-y-1/2">
                          <span className="bg-herb text-white font-mono text-[8px] font-bold px-1.5 py-0.5 rounded shadow-sm whitespace-nowrap mb-0.5">
                            Deliver Here 🐾
                          </span>
                          <MapPin className="w-7 h-7 text-herb fill-herb/20 drop-shadow-md" />
                        </div>
                      </MapMarker>
                    </Map>
                  </div>
                </div>

                {errorMessage && (
                  <div className="border border-turmeric border-opacity-35 bg-navy/10 p-3 rounded-none flex items-start space-x-2 text-paprika font-body text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* Shipping info cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="border border-cardboard border-dashed p-3 rounded-none flex items-center space-x-2.5 bg-paperLight bg-opacity-40">
                    <Truck className="w-5 h-5 text-herb shrink-0" />
                    <div>
                      <span className="font-mono text-[9px] uppercase font-bold text-herb block leading-tight">Fresh Transit</span>
                      <span className="font-body text-[10px] text-ink opacity-80 leading-none">Delivered in 2-3 Days</span>
                    </div>
                  </div>
                  <div className="border border-cardboard border-dashed p-3 rounded-none flex items-center space-x-2.5 bg-paperLight bg-opacity-40">
                    <ShieldCheck className="w-5 h-5 text-turmeric shrink-0" />
                    <div>
                      <span className="font-mono text-[9px] uppercase font-bold text-turmeric block leading-tight">100% Guaranteed</span>
                      <span className="font-body text-[10px] text-ink opacity-80 leading-none">Fresh-seal Packaging</span>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          </div>

          {/* Right Column - Receipt Summary */}
          <div className="lg:col-span-5">
            <div className="border-double border-4 border-cardboard bg-paperLight p-8 rounded-none shadow-md space-y-6 relative overflow-hidden animate-fade-in-up">
              {/* Page Tab */}
              <div className="absolute top-0 right-8 bg-cardboard bg-opacity-35 text-ink font-mono text-[8px] uppercase tracking-widest px-3 py-1 rounded-b-none border-x border-b border-cardboard font-bold">
                NOTEBOOK RECEIPT
              </div>

              <div className="space-y-1">
                <Eyebrow label="STEP 2 OF 2 — ORDER SUMMARY" />
                <h3 className="font-display font-black text-3xl uppercase tracking-tight text-ink">
                  Recipe Receipt
                </h3>
              </div>

              <hr className="border-t border-dashed border-cardboard" />

              {/* Items Breakdown */}
              <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                {cartItems.map((item) => (
                  <div key={item.id} className="flex justify-between items-start text-xs">
                    <div className="max-w-[70%] text-left">
                      <span className="font-display font-bold text-ink block">
                        {item.name} {item.selected_weight && <span className="text-[10px] text-herb font-mono ml-1 font-bold">({item.selected_weight})</span>}
                      </span>
                      <span className="font-mono text-[10px] text-herb">
                        Qty: {item.quantity} × ₹{parseFloat(item.price).toFixed(2)}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-ink">
                      ₹{parseFloat(item.subtotal).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              <hr className="border-t border-dashed border-cardboard" />

              {/* Promo Code Input & Applied Badge */}
              <div className="space-y-2">
                {appliedCoupon ? (
                  <div className="bg-herb/10 border border-herb/30 rounded-sm p-3 flex items-center justify-between">
                    <div className="flex items-center space-x-2 text-left min-w-0">
                      <Tag className="w-4 h-4 text-herb shrink-0" />
                      <div className="truncate">
                        <span className="font-mono font-bold text-xs text-herb uppercase tracking-wider block truncate">
                          {appliedCoupon.code} APPLIED
                        </span>
                        <span className="font-body text-[10px] text-ink opacity-70 block truncate">
                          {appliedCoupon.discountType === 'PERCENTAGE' 
                            ? `${appliedCoupon.discountValue}% discount savings`
                            : `Flat ₹${appliedCoupon.discountValue} off`}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={removeCoupon}
                      className="font-mono text-[10px] text-paprika hover:underline font-bold uppercase shrink-0 pl-2 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCheckoutCoupon} className="space-y-1">
                    <div className="flex items-center space-x-1.5">
                      <div className="relative flex-grow">
                        <Tag className="w-3.5 h-3.5 text-cardboard absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={checkoutCouponInput}
                          onChange={(e) => {
                            setCheckoutCouponInput(e.target.value.toUpperCase());
                            if (checkoutCouponError) setCheckoutCouponError(null);
                          }}
                          placeholder="PROMO CODE (e.g. PUPPY10)"
                          className="w-full bg-paper border border-cardboard text-ink font-mono text-xs pl-8 pr-2 py-2 rounded-sm uppercase tracking-wider placeholder:normal-case placeholder:font-body placeholder:text-[10px] placeholder:opacity-50 focus:outline-none focus:border-herb"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={!checkoutCouponInput.trim() || isApplyingCheckoutCoupon}
                        className="bg-cardboard hover:bg-herb text-paperLight font-mono font-bold text-xs uppercase px-3 py-2 rounded-sm transition-colors disabled:opacity-40 flex items-center justify-center space-x-1 cursor-pointer"
                      >
                        {isApplyingCheckoutCoupon ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <span>Apply</span>
                        )}
                      </button>
                    </div>
                    {checkoutCouponError && (
                      <p className="font-body text-[10px] text-paprika text-left flex items-center space-x-1 pt-0.5">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span>{checkoutCouponError}</span>
                      </p>
                    )}
                  </form>
                )}
              </div>

              <hr className="border-t border-dashed border-cardboard" />

              {/* Running Totals */}
              <div className="space-y-2 font-mono text-xs">
                {/* Subtotal */}
                <div className="flex justify-between items-center dotted-divider pb-1">
                  <span className="bg-paperLight pr-2 text-herb font-bold uppercase tracking-wider text-[10px]">SUBTOTAL</span>
                  <span className="bg-paperLight pl-2 text-ink font-bold">₹{totalAmount.toFixed(2)}</span>
                </div>

                {/* Coupon Savings */}
                {appliedCoupon && (
                  <div className="flex justify-between items-center dotted-divider pb-1 text-herb">
                    <span className="bg-paperLight pr-2 font-bold uppercase tracking-wider text-[10px] flex items-center space-x-1">
                      <span>COUPON SAVINGS</span>
                    </span>
                    <span className="bg-paperLight pl-2 font-bold font-mono">
                      - ₹{appliedCoupon.discountAmount.toFixed(2)}
                    </span>
                  </div>
                )}
                
                {/* Shipping */}
                <div className="flex justify-between items-center dotted-divider pb-1">
                  <span className="bg-paperLight pr-2 text-cardboard font-bold uppercase tracking-wider text-[10px]">SHIPPING</span>
                  <span className="bg-paperLight pl-2 text-herb font-bold">FREE TASTING SHIP</span>
                </div>

                {/* Grand Total */}
                <div className="flex justify-between items-center pt-2">
                  <span className="font-display text-xs font-bold text-ink uppercase tracking-wider">TOTAL DUE</span>
                  <span className="font-mono font-bold text-turmeric text-lg">₹{finalCheckoutAmount.toFixed(2)}</span>
                </div>
              </div>

              {/* Action Button */}
              <button
                type="submit"
                onClick={handlePlaceOrder}
                disabled={isSubmitting}
                className="w-full bg-turmeric hover:bg-opacity-95 text-ink font-body font-bold text-xs uppercase py-4 rounded-none tracking-wide transition-colors shadow-sm disabled:opacity-50 flex items-center justify-center space-x-2 hover-bounce cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Placing Order...</span>
                  </>
                ) : (
                  <span>Place Order 🐾</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cart Drawer */}
      <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />

      {/* Phone Verification Required Alert Warning Modal */}
      {isVerifyWarningOpen && (
        <div className="fixed inset-0 bg-ink bg-opacity-40 backdrop-blur-sm z-50 flex items-center justify-center p-4" style={{ zIndex: 9998 }}>
          <div className="bg-paperLight border-double border-4 border-cardboard rounded-none shadow-2xl max-w-md w-full p-6 space-y-6 animate-fade-in text-left">
            <div className="flex justify-between items-start border-b border-cardboard border-opacity-30 pb-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-paprika font-bold block">
                  ACTION REQUIRED
                </span>
                <h3 className="font-display font-black text-2xl text-ink uppercase tracking-tight">
                  Verify Phone Number
                </h3>
              </div>
              <button 
                onClick={() => setIsVerifyWarningOpen(false)}
                className="text-ink hover:text-paprika font-mono font-bold text-sm cursor-pointer border-0 bg-transparent"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <p className="font-body text-xs text-ink opacity-80 leading-relaxed">
                For secure packing and courier delivery updates, you must verify your contact phone number before placing this order.
              </p>
              
              <div className="p-3 bg-paper border border-cardboard border-dashed flex justify-between items-center">
                <span className="font-mono text-[10px] uppercase text-herb font-bold">Contact Number:</span>
                <span className="font-mono text-xs font-bold text-ink">+{getCountry(phoneCountry).dialCode} {phone || 'Not Provided'}</span>
              </div>

              {otpStatus && (
                <div className="space-y-1">
                  <p className="font-mono text-[9px] text-paprika font-bold uppercase">
                    {otpStatus.attempts_remaining > 0
                      ? `Codes left this hour: ${otpStatus.attempts_remaining} of ${otpStatus.attempts_limit}`
                      : `No more codes this hour. Try again in about ${Math.max(1, Math.ceil(otpStatus.retry_after_seconds / 60))} minutes.`}
                  </p>
                  {otpStatus.code_active && (
                    <button
                      type="button"
                      onClick={resumeCode}
                      className="font-mono text-[9px] uppercase tracking-wider font-bold text-herb underline underline-offset-2 hover:opacity-80 cursor-pointer"
                    >
                      You already have a code — enter it
                    </button>
                  )}
                </div>
              )}

              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsVerifyWarningOpen(false);
                    // Smoothly scroll to the phone container element
                    const element = document.getElementById('phone-container');
                    if (element) {
                      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      // Flash input border
                      const inputElement = document.getElementById('phone');
                      if (inputElement) {
                        inputElement.focus();
                        inputElement.classList.add('ring-2', 'ring-turmeric');
                        setTimeout(() => {
                          inputElement.classList.remove('ring-2', 'ring-turmeric');
                        }, 2500);
                      }
                    }
                    // Immediately trigger verification
                    handleStartPhoneVerification();
                  }}
                  className="w-full bg-turmeric hover:bg-opacity-95 text-ink font-body font-bold text-xs py-3.5 rounded-none tracking-wide uppercase transition-colors flex items-center justify-center space-x-2 cursor-pointer border-0"
                >
                  <span>Verify Contact Number</span>
                </button>
                
                <button
                  type="button"
                  onClick={() => setIsVerifyWarningOpen(false)}
                  className="w-full bg-paper hover:bg-paperLight text-ink font-mono text-[10px] py-2 rounded-none border border-cardboard border-opacity-50 uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Dismiss & Edit Info
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Retro Ledger Phone Verification Modal */}
      {isVerifyingPhone && (
        <div className="fixed inset-0 bg-ink bg-opacity-40 backdrop-blur-sm z-50 flex items-center justify-center p-4" style={{ zIndex: 9999 }}>
          <div className="bg-paperLight border-double border-4 border-cardboard rounded-none shadow-2xl max-w-md w-full p-6 space-y-6 animate-fade-in text-left">
            <div className="flex justify-between items-start border-b border-cardboard border-opacity-30 pb-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-paprika font-bold block">
                  REGISTRY PHONE VERIFICATION
                </span>
                <h3 className="font-display font-black text-2xl text-ink uppercase tracking-tight">
                  {verificationChannel === 'whatsapp' ? 'WhatsApp Verification' : 'SMS Verification'}
                </h3>
              </div>
              <button 
                onClick={handleCloseVerification}
                className="text-ink hover:text-paprika font-mono font-bold text-sm cursor-pointer border-0 bg-transparent"
              >
                ✕
              </button>
            </div>

            {verifyError && (
              <div className="bg-navy/10 border border-turmeric text-paprika font-body text-xs p-2.5 rounded-none font-bold">
                ⚠️ {verifyError}
              </div>
            )}

            {verificationStep === 1 ? (
              <div className="space-y-4">
                <p className="font-body text-xs text-ink opacity-80 leading-relaxed">
                  We'll send a one-time verification code via WhatsApp to your registered profile number:
                  <strong className="text-ink ml-1 font-mono">+{getCountry(phoneCountry).dialCode} {phone}</strong>.
                </p>

                <div className="pt-2 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => handleSendOtp()}
                    disabled={isVerifyingLoading || otpStatus?.attempts_remaining === 0}
                    className="w-full bg-turmeric hover:bg-opacity-95 text-ink font-body font-bold text-xs py-3.5 rounded-none tracking-wide uppercase transition-colors disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer border-0"
                  >
                    {isVerifyingLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Sending code...</span>
                      </>
                    ) : (
                      <span>Send Code via WhatsApp</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSendOtp('sms')}
                    disabled={isVerifyingLoading || otpStatus?.attempts_remaining === 0}
                    className="w-full font-mono text-[10px] py-2 text-ink opacity-60 hover:opacity-100 uppercase tracking-wider cursor-pointer transition-opacity disabled:opacity-30"
                  >
                    Can't use WhatsApp? Send via SMS instead
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] uppercase tracking-wider text-paprika font-bold block">
                    Enter 6-Digit OTP Code
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="123456"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                    className="w-full px-4 py-2.5 border border-cardboard border-opacity-60 rounded-none bg-paperLight font-mono text-center text-lg tracking-widest text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors"
                  />
                </div>

                <p className="font-body text-xs text-ink opacity-70 leading-relaxed">
                  Enter the verification code sent to your phone. Code is valid for 10 minutes.
                </p>

                {codesLeft && (
                  <p className="font-mono text-[9px] text-paprika font-bold uppercase">
                    {codesLeft.left > 0
                      ? `Codes left this hour: ${codesLeft.left} of ${codesLeft.limit}`
                      : 'No more codes this hour. Please try again later.'}
                  </p>
                )}

                <div className="pt-2 flex space-x-3">
                  {cooldownCountdown > 0 ? (
                    <button
                      type="button"
                      disabled={true}
                      className="w-1/3 border border-cardboard border-opacity-40 font-mono text-[10px] uppercase py-3 rounded-none text-cardboard cursor-not-allowed text-center bg-transparent"
                    >
                      Resend ({cooldownCountdown}s)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSendOtp(verificationChannel)}
                      disabled={isVerifyingLoading || codesLeft?.left === 0}
                      className="w-1/3 border border-cardboard bg-transparent hover:bg-paper font-mono text-[11px] uppercase py-3 rounded-none tracking-wide text-ink cursor-pointer transition-colors"
                    >
                      Resend
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    disabled={isVerifyingLoading}
                    className="w-2/3 bg-turmeric hover:bg-opacity-95 text-ink font-body font-bold text-xs py-3 rounded-none tracking-wide uppercase transition-colors disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer border-0"
                  >
                    {isVerifyingLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Verify OTP...</span>
                      </>
                    ) : (
                      <span>Verify Code</span>
                    )}
                  </button>
                </div>

                {verificationChannel === 'whatsapp' && (
                  <button
                    type="button"
                    onClick={() => {
                      setVerifyError(null);
                      handleSendOtp('sms');
                    }}
                    disabled={isVerifyingLoading}
                    className="w-full font-mono text-[10px] py-2 text-ink opacity-60 hover:opacity-100 uppercase tracking-wider cursor-pointer transition-opacity disabled:opacity-30"
                  >
                    Didn't get it on WhatsApp? Send via SMS instead
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      </main>
      {/* Footer */}
      <footer className="mt-auto border-t border-cardboard py-8 text-center text-ink opacity-60 w-full">
        <p className="font-mono text-[9px] uppercase tracking-wider">
          © {new Date().getFullYear()} Hearth & One. All rights reserved. ·{' '}
          <Link to="/privacy" className="hover:text-turmeric hover:opacity-100 transition-colors">Privacy Policy</Link>{' '}
          · <Link to="/terms" className="hover:text-turmeric hover:opacity-100 transition-colors">Terms & Conditions</Link>
        </p>
      </footer>
    </div>
  );
};
