// Port of web components/CartDrawer.jsx — bottom-sheet cart with coupons and bill breakdown.
import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Trash2, Calendar, Zap, Tag, ChevronRight, ShieldCheck } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { formatDuration } from '../shared/store/selectors';
import { isScheduledSlotPast, formatDateKeyFriendly } from '../shared/lib/time';
import { StylistPicker } from './StylistPicker';
import { BottomSheet } from './ui/Overlay';
import { Text, TextInput } from './ui/Text';
import { Press } from './ui/Press';
import { go } from '../lib/nav';
import { brand, stone, purple, amber, emerald, red, pageGradient, shadow } from '../theme';

const Row = ({ label, value, green, children }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
    {children || <Text style={[s.billText, green && s.green]}>{label}</Text>}
    {typeof value === 'string' || typeof value === 'number' ? <Text style={[s.billText, green && s.green]}>{value}</Text> : value}
  </View>
);
const Free = ({ label = 'FREE' }) => <Text style={{ fontSize: 11, color: emerald[600], fontWeight: '700' }}>{label}</Text>;

export const CartDrawer = () => {
  const {
    isCartOpen,
    setIsCartOpen,
    cartItems,
    removeFromCart,
    cartSummary,
    bookingSlot,
    setIsSlotPickerOpen,
    setIsBookingFlowOpen,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    availableCoupons
  } = useCustomer();
  const [couponInput, setCouponInput] = useState('');

  if (!isCartOpen) return null;

  const handleCheckout = () => {
    setIsCartOpen(false);
    if (bookingSlot && bookingSlot.time) go('/customer/checkout');
    else setIsBookingFlowOpen(true);
  };

  const billValue = cartSummary.subtotal || 0;
  const instantDiscount = cartSummary.instantDiscount || 0;
  const walletCashbackIssued = cartSummary.walletCashback || 0;
  const couponDiscount = cartSummary.discount || 0;
  const convenienceFee = cartSummary.convenienceFee || 0;
  const walletRedeemed = cartSummary.walletRedeemed || 0;
  const finalPayableTotal = cartSummary.finalAmount || 0;
  const isInstant = bookingSlot.type === 'Instant';

  return (
    <BottomSheet visible onClose={() => setIsCartOpen(false)} maxHeightPct={0.88} style={{ paddingBottom: 0 }}>
      <LinearGradient colors={pageGradient} style={s.sheet}>
        <View style={s.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ fontWeight: '700', color: stone[900], fontSize: 14 }}>Your Cart</Text>
            <Text style={s.countPill}>
              {cartItems.length} {cartItems.length === 1 ? 'service' : 'services'}
            </Text>
          </View>
          <Press onPress={() => setIsCartOpen(false)} style={{ padding: 4 }} accessibilityLabel="Close cart">
            <X size={16} color={stone[500]} />
          </Press>
        </View>

        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 12, gap: 10 }} keyboardShouldPersistTaps="handled">
          {cartItems.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 32 }}>
              <View style={{ width: 48, height: 48, backgroundColor: stone[200], borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                <Tag size={20} color={stone[700]} />
              </View>
              <Text style={{ fontWeight: '700', color: stone[800], fontSize: 12 }}>Your cart is empty</Text>
              <Text style={{ fontSize: 10.5, color: stone[500], marginTop: 2 }}>Explore trending treatments and add services to book</Text>
              <Press onPress={() => setIsCartOpen(false)} style={{ marginTop: 12, paddingHorizontal: 16, paddingVertical: 6, backgroundColor: brand.maroon, borderRadius: 12 }}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>Browse Services</Text>
              </Press>
            </View>
          ) : (
            <>
              <View style={[s.card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  <View style={{ padding: 8, borderRadius: 8, backgroundColor: isInstant ? amber[100] : purple[100] }}>
                    {isInstant ? <Zap size={16} color={amber[900]} fill={amber[500]} /> : <Calendar size={16} color={brand.maroon} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>{isInstant ? 'Instant Booking' : 'Scheduled Slot'}</Text>
                      <Text style={s.miniPill}>
                        {isInstant ? 'Ready Now' : bookingSlot.dateKey ? formatDateKeyFriendly(bookingSlot.dateKey).split(',')[0] : bookingSlot.date}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 10.5, color: stone[500] }}>
                      {isInstant ? 'Seat ready in 15 mins' : bookingSlot.time}
                      {!isInstant && bookingSlot.altTimes?.length > 0 ? <Text style={{ fontSize: 10.5, color: stone[400] }}> · also {bookingSlot.altTimes.join(', ')}</Text> : null}
                    </Text>
                    {isScheduledSlotPast(bookingSlot) && (
                      <Text style={{ fontSize: 10, fontWeight: '700', color: red[600], marginTop: 2 }}>This time has passed — tap Change to pick a new slot</Text>
                    )}
                  </View>
                </View>
                <Press onPress={() => setIsSlotPickerOpen(true)} style={s.changeBtn}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: brand.maroon }}>Change</Text>
                </Press>
              </View>

              <View style={{ gap: 8 }}>
                <Text style={s.sectionLabel}>Selected Services</Text>
                {cartItems.flatMap((item) =>
                  Array.from({ length: item.quantity || 1 }).map((_, idx) => (
                    <View key={`${item.id}-${idx}`} style={[s.card, { padding: 10, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }]}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>{item.name || item.title}</Text>
                        <Text style={{ fontSize: 10, color: stone[500], marginTop: 2 }}>
                          {formatDuration(item.duration)} • {item.salonName || 'Salon Partner'}
                        </Text>
                        {Number(item.offerSavings) > 0 ? (
                          <>
                            <View style={s.priceRow}>
                              <Text style={s.price}>₹{item.price}</Text>
                              <Text style={s.strike}>₹{item.basePrice ?? item.originalPrice}</Text>
                              {item.discount ? <Text style={{ fontSize: 9, fontWeight: '700', color: emerald[700] }}>{item.discount}</Text> : null}
                            </View>
                            {Number(item.offerCashback) > 0 && (
                              <Text style={{ fontSize: 9.5, color: amber[700], fontWeight: '600', marginTop: 2 }}>
                                ₹{item.offerSavings} off now + ₹{Number(item.offerCashback) || 0} in wallet after service
                              </Text>
                            )}
                          </>
                        ) : (
                          <View style={s.priceRow}>
                            <Text style={s.price}>₹{item.price}</Text>
                            {Number(item.originalPrice) > Number(item.price) && <Text style={s.strike}>₹{item.originalPrice}</Text>}
                          </View>
                        )}
                      </View>
                      <Press onPress={() => removeFromCart(item.id)} style={{ padding: 4 }} accessibilityLabel="Remove service">
                        <Trash2 size={14} color={stone[400]} />
                      </Press>
                    </View>
                  ))
                )}
              </View>

              <StylistPicker cartItem={cartItems[0]} />

              <View style={[s.card, { padding: 10 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <Tag size={14} color={brand.maroon} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>Offers & Coupons</Text>
                </View>
                {appliedCoupon ? (
                  <View style={s.applied}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: emerald[800], textTransform: 'uppercase', letterSpacing: 0.3 }}>{appliedCoupon.code}</Text>
                        <Text style={s.appliedPill}>Applied</Text>
                      </View>
                      {appliedCoupon.description ? <Text style={{ fontSize: 10, color: emerald[700], marginTop: 2 }}>{appliedCoupon.description}</Text> : null}
                    </View>
                    <Press onPress={removeCoupon} style={{ paddingHorizontal: 4 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: red[600] }}>Remove</Text>
                    </Press>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TextInput
                      placeholder="Enter Promo Code"
                      value={couponInput}
                      onChangeText={(t) => setCouponInput(t.toUpperCase())}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      returnKeyType="done"
                      onSubmitEditing={() => couponInput && applyCoupon(couponInput)}
                      style={s.input}
                    />
                    <Press onPress={() => couponInput && applyCoupon(couponInput)} style={s.applyBtn}>
                      <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>Apply</Text>
                    </Press>
                  </View>
                )}
                {!appliedCoupon && availableCoupons && availableCoupons.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: stone[100] }} contentContainerStyle={{ alignItems: 'center', gap: 6 }} keyboardShouldPersistTaps="handled">
                    <Text style={{ fontSize: 9.5, color: stone[400], fontWeight: '500' }}>Try:</Text>
                    {availableCoupons.map((coupon) => (
                      <Press key={coupon.id || coupon._id || coupon.code} onPress={() => applyCoupon(coupon.code)} style={s.chip}>
                        <Text style={{ fontSize: 9.5, fontWeight: '700', color: brand.maroon }}>
                          {coupon.code} ({coupon.discountPercent ? `${coupon.discountPercent}% OFF` : `₹${coupon.flatDiscount} OFF`})
                        </Text>
                      </Press>
                    ))}
                  </ScrollView>
                )}
              </View>

              <View style={[s.card, { padding: 12, gap: 6 }]}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: stone[800] }}>Bill Breakdown</Text>
                <Row label="Item Total" value={`₹${billValue + (cartSummary.offerInstantDiscount || 0)}`} />
                {cartSummary.offerInstantDiscount > 0 && (
                  <Row green label={`Instant Discount${cartSummary.offerWalletCashback > 0 ? ' (50% of offer)' : ''}`} value={`-₹${cartSummary.offerInstantDiscount}`} />
                )}
                {instantDiscount > 0 && <Row green label={`Instant Discount (${cartSummary.instantDiscountPercent}%)`} value={`-₹${instantDiscount}`} />}
                {walletRedeemed > 0 && <Row green label="Wallet Redeemed (50% of balance)" value={`-₹${walletRedeemed}`} />}
                {couponDiscount > 0 && appliedCoupon && <Row green label={`Coupon Savings (${appliedCoupon?.code})`} value={`-₹${couponDiscount}`} />}
                <Row value={cartSummary.safetyHygieneFee > 0 ? `₹${cartSummary.safetyHygieneFee}` : <Free />}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={s.billText}>Safety & Hygiene Kit</Text>
                    <ShieldCheck size={12} color={emerald[600]} />
                  </View>
                </Row>
                {cartSummary.stylistFee > 0 && <Row label={`Stylist Fee (${cartSummary.stylistName})`} value={`₹${cartSummary.stylistFee}`} />}
                <Row label="Platform Convenience Fee" value={convenienceFee > 0 ? `₹${convenienceFee}` : <Free />} />
                <Row label={`Taxes & GST (${cartSummary.taxRatePercent ?? 0}%)`} value={cartSummary.taxAmount > 0 ? `₹${cartSummary.taxAmount}` : <Free label="₹0" />} />
                <View style={{ borderTopWidth: 1, borderTopColor: stone[200], paddingTop: 6, flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '800', fontSize: 12, color: stone[900] }}>To Pay</Text>
                  <Text style={{ fontWeight: '800', fontSize: 12, color: stone[900] }}>₹{finalPayableTotal}</Text>
                </View>
                {walletCashbackIssued > 0 && (
                  <View style={s.cashback}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={s.cbText}>✨ Wallet Cashback (after service):</Text>
                      <Text style={[s.cbText, { fontWeight: '800', color: amber[800] }]}>+₹{walletCashbackIssued}</Text>
                    </View>
                    {cartSummary.offerWalletCashback > 0 && (
                      <View style={{ marginTop: 4, gap: 2 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={s.cbSub}>• Offer cashback (50% of offer)</Text>
                          <Text style={s.cbSub}>₹{cartSummary.offerWalletCashback}</Text>
                        </View>
                        {walletCashbackIssued - cartSummary.offerWalletCashback > 0 && (
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Text style={s.cbSub}>• DrimStyle cashback ({cartSummary.walletCashbackPercent}% of bill)</Text>
                            <Text style={s.cbSub}>₹{walletCashbackIssued - cartSummary.offerWalletCashback}</Text>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                )}
              </View>
            </>
          )}
        </ScrollView>

        {cartItems.length > 0 && <CartFooter total={finalPayableTotal} onPress={handleCheckout} />}
      </LinearGradient>
    </BottomSheet>
  );
};

const CartFooter = ({ total, onPress }) => {
  const insets = useSafeAreaInsets();
  return (
  <View style={[s.footer, { paddingBottom: Math.max(12, insets.bottom) }]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
      <Text style={{ fontSize: 12, color: stone[500], fontWeight: '500' }}>Total Payable</Text>
      <Text style={{ fontSize: 14, fontWeight: '800', color: stone[900] }}>₹{total}</Text>
    </View>
    <Press onPress={onPress} scale={0.985} style={[s.checkout, shadow.md]}>
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>Proceed to Checkout</Text>
      <ChevronRight size={14} color="#fff" />
    </Press>
  </View>
  );
};

const s = StyleSheet.create({
  sheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden', borderTopWidth: 1, borderColor: 'rgba(233,213,255,0.8)', flexShrink: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(233,213,255,0.6)', backgroundColor: 'rgba(255,255,255,0.9)' },
  countPill: { fontSize: 10.5, backgroundColor: purple[100], color: brand.maroon, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, overflow: 'hidden' },
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(231,229,228,0.8)', borderRadius: 12 },
  miniPill: { fontSize: 9.5, backgroundColor: stone[100], paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, color: stone[600], fontWeight: '600', overflow: 'hidden' },
  changeBtn: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(136,19,55,0.3)' },
  sectionLabel: { fontSize: 10, fontWeight: '700', color: stone[400], textTransform: 'uppercase', letterSpacing: 0.5, paddingHorizontal: 2 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 },
  price: { fontSize: 12, fontWeight: '800', color: stone[900] },
  strike: { fontSize: 10, color: stone[400], textDecorationLine: 'line-through' },
  applied: { backgroundColor: emerald[50], borderWidth: 1, borderColor: emerald[200], borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  appliedPill: { fontSize: 9, backgroundColor: emerald[200], color: emerald[900], paddingHorizontal: 6, borderRadius: 9999, fontWeight: '700', overflow: 'hidden' },
  input: { flex: 1, backgroundColor: stone[100], color: stone[800], fontSize: 12, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: stone[300], fontWeight: '600' },
  applyBtn: { backgroundColor: stone[900], paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' },
  chip: { backgroundColor: purple[50], paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: purple[200] },
  billText: { fontSize: 11, color: stone[600] },
  green: { color: emerald[600], fontWeight: '500' },
  cashback: { backgroundColor: 'rgba(255,251,235,0.8)', borderWidth: 1, borderColor: 'rgba(253,230,138,0.8)', borderRadius: 8, padding: 8, marginTop: 4 },
  cbText: { fontSize: 10, color: amber[900], fontWeight: '700' },
  cbSub: { fontSize: 10, color: 'rgba(146,64,14,0.9)', fontWeight: '500' },
  footer: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: stone[200] },
  checkout: { width: '100%', paddingVertical: 11, backgroundColor: brand.maroon, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }
});

export default CartDrawer;
