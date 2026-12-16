import React, { memo, useEffect, useRef } from 'react';
import { Animated, View, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2, Clock, MapPin, CreditCard, Truck, Package, PawPrint } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { Order } from '../../api/orders';
import { styles } from './cartStyles';

interface OrderSuccessScreenProps {
  order: Order;
  onTrackOrder: () => void;
  onBackToHome: () => void;
}

// What was actually ordered, e.g. "HEARTH & HOUND DRY FOOD" or
// "HEARTH & HOUND DRY FOOD + 1 more item" -- shown in place of the raw
// order number, which doesn't mean anything to the shopper.
function orderSummary(order: Order): string {
  const items = order.items || [];
  if (items.length === 0) return 'Your order';
  const firstName = items[0].product_name || 'Your order';
  if (items.length === 1) return firstName;
  return `${firstName} + ${items.length - 1} more item${items.length > 2 ? 's' : ''}`;
}

export const OrderSuccessScreen = memo(function OrderSuccessScreen({
  order,
  onTrackOrder,
  onBackToHome,
}: OrderSuccessScreenProps) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true }).start();
  }, [pop]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.successContainer}>
        <Animated.View style={[styles.successIconCircle, { transform: [{ scale: pop }] }]}>
          <CheckCircle2 size={48} color={COLORS.successGreen} />
        </Animated.View>
        <Text style={styles.successTitle}>Order Placed!</Text>
        <Text style={styles.successSub}>{orderSummary(order)}</Text>

        <View style={styles.dispatchCard}>
          <View style={styles.dispatchRow}>
            <Clock size={16} color={COLORS.brandGold} />
            <Text style={styles.dispatchText}>Estimated Dispatch: 1–2 Business Days</Text>
          </View>
          <View style={styles.dispatchRow}>
            <MapPin size={16} color={COLORS.brandGold} />
            <Text style={styles.dispatchText}>{order.shipping_address}</Text>
          </View>
          <View style={styles.dispatchRow}>
            <CreditCard size={16} color={COLORS.coffee} />
            <Text style={styles.dispatchText}>
              Status: PAID • Total: ₹{order.total_amount}
            </Text>
          </View>
          <View style={styles.dispatchRow}>
            <Truck size={16} color={COLORS.coffee} />
            <Text style={styles.dispatchText}>Courier Tracking: Assigned upon kitchen dispatch</Text>
          </View>
        </View>

        {/* Action CTAs */}
        <View style={styles.successBtnRow}>
          <TouchableOpacity
            style={styles.viewOrderHistoryBtn}
            onPress={onTrackOrder}
            accessibilityRole="button"
            accessibilityLabel="Track order details"
          >
            <Package size={18} color="#FFFFFF" />
            <Text style={styles.viewOrderHistoryText}>Track Order Details</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backToMenuBtn}
            onPress={onBackToHome}
            accessibilityRole="button"
            accessibilityLabel="Back to home"
          >
            <PawPrint size={18} color={COLORS.coffee} fill={COLORS.coffee} />
            <Text style={styles.backToMenuText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
});
