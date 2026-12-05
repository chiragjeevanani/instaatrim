// Port of web pages/CheckoutPage.jsx — review, stylist, payment method, price details, pay & confirm.
import React, { useState, useEffect } from 'react';
import { View, ScrollView, ActivityIndicator, Animated, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Calendar, Zap, MapPin, ShieldCheck, Smartphone, Banknote, AlertCircle, AlertTriangle, Sparkles, Check } from 'lucide-react-native';
import { useCustomer } from '../src/context/CustomerContext';
import { useAppData } from '../src/shared/store/AppDataProvider';
import { api } from '../src/shared/services/api';
import { storage, TOKEN_KEY } from '../src/shared/services/storage';
import { isScheduledSlotPast, formatDateKeyFriendly } from '../src/shared/lib/time';
import { pickedStylistId } from '../src/shared/lib/stylist';
import { releaseHold, isHoldStillValid } from '../src/shared/lib/slotLock';
import { formatDuration } from '../src/shared/store/selectors';
import { StylistPicker } from '../src/components/StylistPicker';
import { HoldCountdown } from '../src/components/HoldCountdown';
import { RazorpayCheckout } from '../src/components/RazorpayCheckout';
import { Screen } from '../src/components/ui/Screen';
import { Text } from '../src/components/ui/Text';
import { Press } from '../src/components/ui/Press';
import { back, go, replace } from '../src/lib/nav';
import { brand, stone, purple, amber, emerald, rose, red, green, headerBg, shadow } from '../src/theme';

const PAYMENT_OPTIONS = [
  { id: 'pay-online', name: 'Pay Online', sub: 'Cards, UPI, Wallets, NetBanking (via Razorpay)', Icon: Smartphone, color: emerald[600] },
  { id: 'pay-at-salon', name: 'Pay at Salon (COD)', sub: 'Pay cash or card after service', Icon: Banknote, color: amber[600] }
];

const SuccessTick = () => {
  const v = useState(() => new Animated.Value(0.5))[0];
  useEffect(() => {
    Animated.spring(v, { toValue: 1, damping: 15, stiffness: 200, useNativeDriver: true }).start();
  }, [v]);
  return (
    <View style={{ flex: 1, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ alignItems: 'center', gap: 16, transform: [{ scale: v }], opacity: v }}>
        <View style={[{ width: 96, height: 96, borderRadius: 48, backgroundColor: green[500], alignItems: 'center', justifyContent: 'center' }, shadow.lg]}>
          <Check size={48} color="#fff" strokeWidth={3} />
        </View>
        <Text style={{ fontSize: 24, fontWeight: '800', color: stone[900] }}>Booking Confirmed!</Text>
      </Animated.View>
    </View>
  );
};

const Row = ({ label, value, green: g, bold }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
    {typeof label === 'string' ? <Text style={[s.bill, g && s.green, bold && { fontWeight: '700' }]}>{label}</Text> : label}
    {typeof value === 'string' ? <Text style={[s.bill, g && s.green, bold && { fontWeight: '700' }]}>{value}</Text> : value}
  </View>
);
const Free = ({ t = 'FREE' }) => <Text style={{ fontSize: 11, color: emerald[600], fontWeight: '700' }}>{t}</Text>;

export default function CheckoutScreen() {
  const insets = useSafeAreaInsets();
  const { cartItems, cartSummary, bookingSlot, setBookingSlot, preferredProduct, currentLocation, appliedCoupon, createBooking, showToast, user, setIsSlotPickerOpen } = useCustomer();
  const { state } = useAppData();

  const [paymentMethod, setPaymentMethod] = useState('Pay Online');
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const [showLoginRequired, setShowLoginRequired] = useState(false);
  const [rzpOptions, setRzpOptions] = useState(null);
  const isRealCustomer = Boolean(user?.isLoggedIn && /^[a-f0-9]{24}$/i.test(String(user?.id || '')) && storage.getItem(TOKEN_KEY));
  const holdKey = bookingSlot.holdId || bookingSlot.holdExpiresAt || 'none';
  const [expiredHoldKey, setExpiredHoldKey] = useState(null);
  const holdExpired = expiredHoldKey === holdKey;
  const setHoldExpired = (val) => setExpiredHoldKey(val ? holdKey : null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const slotPassed = isScheduledSlotPast(bookingSlot, nowTick);
  const [showSuccessTick, setShowSuccessTick] = useState(false);

  const billValue = cartSummary.subtotal || 0;
  const instantDiscount = cartSummary.instantDiscount || 0;
  const walletCashbackIssued = cartSummary.walletCashback || 0;
  const walletBalance = cartSummary.walletBalance || 0;
  const walletRedeemed = cartSummary.walletRedeemed || 0;
  const walletCashbackLeft = Math.max(0, walletBalance - walletRedeemed);
  const calculatedPayable = cartSummary.payableBeforeTax || 0;
  const newEndingWalletBalance = walletCashbackLeft + walletCashbackIssued;
  const payable = Math.max(0, calculatedPayable + (cartSummary.taxAmount || 0));

  if (showSuccessTick) return <SuccessTick />;

  if (cartItems.length === 0) {
    return (
      <Screen style={{ alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: stone[900] }}>No Services to Checkout</Text>
        <Text style={{ fontSize: 12, color: stone[500], marginTop: 4 }}>Please add services to your cart first.</Text>
        <Press onPress={() => replace('/customer')} style={{ marginTop: 16, paddingHorizontal: 20, paddingVertical: 8, backgroundColor: brand.maroon, borderRadius: 12 }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>Go to Home</Text>
        </Press>
      </Screen>
    );
  }

  const handleHoldExpire = () => {
    if (holdExpired) return;
    setHoldExpired(true);
    releaseHold(bookingSlot.holdId);
    showToast('Your held slot expired. Please pick a new one.');
  };

  const confirmBookingAfterPayment = async (paymentStatus, transactionId) => {
    try {
      const newBooking = await createBooking({
        salonId: cartItems[0]?.salonId,
        salonName: cartItems[0]?.salonName || '',
        address: currentLocation?.area || currentLocation?.address || '',
        paymentMethod,
        paymentStatus,
        transactionId,
        holdId: bookingSlot.holdId,
        staffId: pickedStylistId(bookingSlot),
        staffName: pickedStylistId(bookingSlot) ? bookingSlot.staffName : null,
        finalPaid: calculatedPayable + (cartSummary.taxAmount || 0)
      });
      await releaseHold(bookingSlot.holdId);
      setBookingSlot((prev) => ({ ...prev, holdId: null, holdExpiresAt: null }));
      setShowSuccessTick(true);
      setTimeout(() => {
        setShowSuccessTick(false);
        replace(`/customer/booking-confirmation/${newBooking.id}`);
      }, 2000);
    } catch (err) {
      setPaymentError(err?.message || 'Booking failed to save.');
      showToast(err?.message || 'Booking failed');
      setIsProcessing(false);
    }
  };

  const handlePayAndConfirm = async () => {
    setPaymentError(null);
    if (!isRealCustomer) {
      setShowLoginRequired(true);
      return;
    }
    if (isScheduledSlotPast(bookingSlot)) {
      showToast('This time has already passed. Please pick a new slot.');
      return;
    }
    if (bookingSlot.holdId && !isHoldStillValid({ id: bookingSlot.holdId }, state.holds)) {
      setHoldExpired(true);
      releaseHold(bookingSlot.holdId);
      showToast('Your held slot has expired. Please choose a new slot.');
      return;
    }
    setIsProcessing(true);
    if (paymentMethod === 'Pay at Salon (COD)') {
      await confirmBookingAfterPayment('Pending', null);
      return;
    }
    try {
      const order = await api.payments.createOrder(payable);
      setRzpOptions({
        amount: order.amount,
        currency: order.currency,
        description: 'Salon Booking Payment',
        order_id: order.id,
        prefill: { name: 'Customer', email: 'customer@example.com', contact: '9999999999' },
        theme: { color: '#881337' }
      });
    } catch (err) {
      setPaymentError(err?.message || 'Failed to start payment');
      showToast(err?.message || 'Payment failed');
      setIsProcessing(false);
    }
  };

  const onPaid = async (response) => {
    setRzpOptions(null);
    try {
      await api.payments.verify(response);
    } catch {
      setPaymentError('Payment verification failed. Please contact support.');
      setIsProcessing(false);
      return;
    }
    await confirmBookingAfterPayment('Paid', response.razorpay_payment_id);
  };

  const isInstant = bookingSlot.type === 'Instant';
  const payDisabled = isProcessing || holdExpired || slotPassed;

  return (
    <Screen>
      <View style={s.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Press onPress={back} style={{ width: 36, height: 36, marginLeft: -6, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Go back">
            <ArrowLeft size={16} color={stone[700]} />
          </Press>
          <View>
            <Text style={{ fontSize: 15, fontWeight: '700', color: stone[900] }}>Review & Payment</Text>
            <Text style={{ fontSize: 11, color: stone[500] }}>Secure Checkout</Text>
          </View>
        </View>
        {bookingSlot.holdExpiresAt && !holdExpired ? <HoldCountdown expiresAt={bookingSlot.holdExpiresAt} onExpire={handleHoldExpire} /> : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 150 + insets.bottom }}>
        {slotPassed && !holdExpired && (
          <View style={s.alert}>
            <AlertTriangle size={16} color={red[600]} style={{ marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: red[800] }}>This time has already passed</Text>
              <Text style={{ fontSize: 10.5, color: red[700], marginTop: 2 }}>
                {formatDateKeyFriendly(bookingSlot.dateKey)}, {bookingSlot.time} is over. Please pick a new slot.
              </Text>
              <Press onPress={() => setIsSlotPickerOpen(true)} style={{ marginTop: 8 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: red[700], textDecorationLine: 'underline' }}>Pick a new slot</Text>
              </Press>
            </View>
          </View>
        )}
        {holdExpired && (
          <View style={s.alert}>
            <AlertTriangle size={16} color={red[600]} style={{ marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: red[800] }}>Your slot hold expired</Text>
              <Text style={{ fontSize: 10.5, color: red[700], marginTop: 2 }}>Pick a slot again — someone else may now hold it.</Text>
              <Press onPress={() => setIsSlotPickerOpen(true)} style={{ marginTop: 8 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: red[700], textDecorationLine: 'underline' }}>Pick a new slot</Text>
              </Press>
            </View>
          </View>
        )}

        <View style={[s.card, { gap: 8 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: stone[100] }}>
            <Text style={s.upper}>Appointment</Text>
            <Text style={{ fontSize: 9.5, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, overflow: 'hidden', backgroundColor: isInstant ? amber[100] : rose[100], color: isInstant ? amber[900] : brand.maroon }}>
              {isInstant ? 'Express Instant' : 'Scheduled'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
            <View style={{ padding: 6, backgroundColor: stone[100], borderRadius: 8 }}>
              {isInstant ? <Zap size={16} color={amber[500]} fill={amber[500]} /> : <Calendar size={16} color={stone[800]} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>
                {isInstant ? `Today (${bookingSlot.time})` : `${bookingSlot.dateKey ? formatDateKeyFriendly(bookingSlot.dateKey).split(',')[0] : bookingSlot.date} at ${bookingSlot.time}`}
              </Text>
              {!isInstant && bookingSlot.altTimes?.length > 0 && (
                <Text style={{ fontSize: 10.5, color: stone[600], marginTop: 2 }}>
                  Also OK: <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[600] }}>{bookingSlot.altTimes.join(', ')}</Text>
                </Text>
              )}
              {!isInstant && <Text style={{ fontSize: 10, color: amber[700], fontWeight: '600', marginTop: 2 }}>The salon will confirm your time within 15 mins.</Text>}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <MapPin size={12} color={brand.maroon} />
                <Text style={{ fontSize: 10.5, color: stone[500], flexShrink: 1 }}>{currentLocation?.area || currentLocation?.address || 'Location not set'}</Text>
              </View>
            </View>
          </View>
          {preferredProduct ? (
            <View style={s.pref}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                <Sparkles size={14} color={brand.maroon} />
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: purple[950] }}>
                  Preferred Treatment: <Text style={{ fontSize: 10.5, fontWeight: '700', color: brand.maroon }}>{preferredProduct}</Text>
                </Text>
              </View>
              <Text style={{ fontSize: 9, backgroundColor: '#fff', color: brand.maroon, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' }}>Requested</Text>
            </View>
          ) : null}
        </View>

        <View style={[s.card, { gap: 8 }]}>
          <Text style={s.upper}>Services ({cartItems.length})</Text>
          <View>
            {cartItems.flatMap((item, itemIdx) =>
              Array.from({ length: item.quantity || 1 }).map((_, idx) => (
                <View key={`${item.id}-${idx}`} style={{ paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: itemIdx || idx ? 1 : 0, borderTopColor: stone[100] }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '700', color: stone[900], fontSize: 12 }}>{item.name || item.title}</Text>
                    <Text style={{ fontSize: 10, color: stone[500] }}>{formatDuration(item.duration)}</Text>
                    {Number(item.offerSavings) > 0 && Number(item.offerCashback) > 0 && (
                      <Text style={{ fontSize: 9.5, color: amber[700], fontWeight: '600' }}>
                        ₹{item.offerSavings} off now + ₹{Number(item.offerCashback) || 0} in wallet after service
                      </Text>
                    )}
                  </View>
                  {Number(item.offerSavings) > 0 ? (
                    <Text style={{ fontWeight: '800', color: stone[900], fontSize: 12 }}>
                      ₹{item.price} <Text style={{ fontSize: 10, color: stone[400], textDecorationLine: 'line-through', fontWeight: '400' }}>₹{item.basePrice ?? item.originalPrice}</Text>
                    </Text>
                  ) : (
                    <Text style={{ fontWeight: '800', color: stone[900], fontSize: 12 }}>₹{item.price}</Text>
                  )}
                </View>
              ))
            )}
          </View>
        </View>

        <StylistPicker cartItem={cartItems[0]} />

        <View style={[s.card, { gap: 8 }]}>
          <Text style={s.upper}>Payment Method</Text>
          <View style={{ gap: 6 }}>
            {PAYMENT_OPTIONS.map((opt) => {
              const active = paymentMethod === opt.name;
              return (
                <Press
                  key={opt.id}
                  scale={0.99}
                  onPress={() => setPaymentMethod(opt.name)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={[s.payOpt, active ? { borderColor: brand.maroon, backgroundColor: 'rgba(255,241,242,0.5)' } : null]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <View style={{ padding: 6, backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: stone[200] }}>
                      <opt.Icon size={16} color={opt.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>{opt.name}</Text>
                      <Text style={{ fontSize: 9.5, color: stone[500] }}>{opt.sub}</Text>
                    </View>
                  </View>
                  <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: active ? brand.maroon : stone[400], backgroundColor: active ? brand.maroon : 'transparent' }}>
                    {active && <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#fff' }} />}
                  </View>
                </Press>
              );
            })}
          </View>
        </View>

        {paymentError ? (
          <View style={[s.alert, { padding: 10 }]}>
            <AlertCircle size={14} color={red[600]} style={{ marginTop: 2 }} />
            <Text style={{ fontSize: 10.5, color: red[700], lineHeight: 14, flex: 1 }}>{paymentError}</Text>
          </View>
        ) : null}

        <View style={{ backgroundColor: 'rgba(231,229,228,0.6)', borderRadius: 12, padding: 10, flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <AlertCircle size={14} color={brand.maroon} style={{ marginTop: 2 }} />
          <Text style={{ fontSize: 10.5, color: stone[600], lineHeight: 14, flex: 1 }}>
            Free cancellation up to {state.platformSettings?.cancellationFreeHours || 1} hr before your slot with 100% full refund guarantee.
          </Text>
        </View>

        <View style={[s.card, { gap: 8 }]}>
          <Text style={{ fontWeight: '700', color: stone[800], fontSize: 12 }}>Price Details</Text>
          <Row label="Salon Bill Value" value={`₹${billValue + (cartSummary.offerInstantDiscount || 0)}`} />
          {cartSummary.offerWalletCashback > 0 && (
            <Text style={{ fontSize: 10.5, color: amber[700], fontWeight: '600', marginTop: -4 }}>(50% Discount transferred to wallet — ₹{cartSummary.offerWalletCashback} after service)</Text>
          )}
          {cartSummary.offerInstantDiscount > 0 && (
            <Row green bold label={`Instant Discount${cartSummary.offerWalletCashback > 0 ? ' (50% of offer)' : ''}`} value={`-₹${cartSummary.offerInstantDiscount}`} />
          )}
          {instantDiscount > 0 && <Row green bold label={`Instant Discount (${cartSummary.instantDiscountPercent}%)`} value={`-₹${instantDiscount}`} />}
          {walletRedeemed > 0 && <Row green bold label="Wallet Redeemed (50% of balance)" value={`-₹${walletRedeemed}`} />}
          {cartSummary.discount > 0 && appliedCoupon && <Row green bold label={`Coupon Savings (${appliedCoupon?.code})`} value={`-₹${cartSummary.discount}`} />}
          <Row label="Safety & Hygiene Kit" value={cartSummary.safetyHygieneFee > 0 ? `₹${cartSummary.safetyHygieneFee}` : <Free />} />
          {cartSummary.stylistFee > 0 && <Row label={`Stylist Fee (${cartSummary.stylistName})`} value={`₹${cartSummary.stylistFee}`} />}
          <Row label="Platform Convenience Fee" value={cartSummary.convenienceFee > 0 ? `₹${cartSummary.convenienceFee}` : <Free />} />
          <Row label={`Taxes & GST (${cartSummary.taxRatePercent ?? 0}%)`} value={cartSummary.taxAmount > 0 ? `₹${cartSummary.taxAmount}` : <Free t="₹0" />} />
          <View style={{ borderTopWidth: 1, borderTopColor: stone[200], paddingTop: 6, flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: stone[900] }}>Customer Pays</Text>
            <Text style={{ fontSize: 12, fontWeight: '800', color: stone[900] }}>₹{payable}</Text>
          </View>
          <View style={s.wallet}>
            {walletCashbackIssued > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Sparkles size={12} color={amber[600]} />
                  <Text style={{ fontSize: 11, color: amber[900], fontWeight: '700' }}>Wallet Cashback (after service):</Text>
                </View>
                <Text style={{ fontSize: 11, fontWeight: '800', color: amber[700] }}>+₹{walletCashbackIssued}</Text>
              </View>
            )}
            {cartSummary.offerWalletCashback > 0 && (
              <View style={{ gap: 2 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={s.wSub}>• Offer cashback (50% of offer)</Text>
                  <Text style={s.wSub}>₹{cartSummary.offerWalletCashback}</Text>
                </View>
                {walletCashbackIssued - cartSummary.offerWalletCashback > 0 && (
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={s.wSub}>• DrimStyle cashback ({cartSummary.walletCashbackPercent}% of bill)</Text>
                    <Text style={s.wSub}>₹{walletCashbackIssued - cartSummary.offerWalletCashback}</Text>
                  </View>
                )}
              </View>
            )}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 2, borderTopWidth: 1, borderTopColor: 'rgba(253,230,138,0.6)' }}>
              <Text style={{ fontSize: 10, color: amber[800] }}>Wallet balance after booking:</Text>
              <Text style={{ fontSize: 10, color: amber[800], fontWeight: '700' }}>₹{walletCashbackLeft}</Text>
            </View>
            {walletCashbackIssued > 0 && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 10, color: amber[800], flex: 1 }}>Wallet balance after service is completed:</Text>
                <Text style={{ fontSize: 10, color: amber[800], fontWeight: '700' }}>₹{newEndingWalletBalance}</Text>
              </View>
            )}
            {walletCashbackIssued > 0 && (
              <Text style={{ fontSize: 9.5, color: 'rgba(180,83,9,0.9)', lineHeight: 13 }}>
                Cashback is added to your wallet once the salon marks your service as completed. Not given if the booking is cancelled.
              </Text>
            )}
          </View>
        </View>
      </ScrollView>

      <View style={[s.payBar, { paddingBottom: Math.max(12, insets.bottom) }]}>
        {showLoginRequired && !isRealCustomer && (
          <Text style={s.loginReq}>
            Please{' '}
            <Text onPress={() => go('/customer/auth', { redirectTo: '/customer/checkout' })} style={{ fontSize: 11.5, fontWeight: '700', color: red[700], textDecorationLine: 'underline' }}>
              login / sign up
            </Text>{' '}
            first to confirm your booking.
          </Text>
        )}
        <Press disabled={payDisabled} onPress={handlePayAndConfirm} scale={0.985} style={[s.payBtn, payDisabled && { opacity: 0.6 }]}>
          {isProcessing ? (
            <>
              <ActivityIndicator size="small" color="#fff" />
              <Text style={s.payText}>Processing...</Text>
            </>
          ) : (
            <>
              <ShieldCheck size={16} color="#fff" />
              <Text style={s.payText}>Pay ₹{payable} & Confirm Booking</Text>
            </>
          )}
        </Press>
      </View>

      <RazorpayCheckout
        visible={!!rzpOptions}
        options={rzpOptions}
        onSuccess={onPaid}
        onDismiss={() => {
          setRzpOptions(null);
          setIsProcessing(false);
          showToast('Payment cancelled');
        }}
        onFailure={(err) => {
          setRzpOptions(null);
          setPaymentError('Payment failed: ' + (err?.description || 'Please try again'));
          setIsProcessing(false);
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: headerBg, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: purple[100], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  alert: { backgroundColor: red[50], borderWidth: 1, borderColor: red[200], borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: stone[200] },
  upper: { fontSize: 10.5, fontWeight: '700', color: stone[400], textTransform: 'uppercase', letterSpacing: 0.5 },
  pref: { marginTop: 8, padding: 8, backgroundColor: 'rgba(250,245,255,0.7)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(233,213,255,0.6)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  payOpt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: stone[200] },
  bill: { fontSize: 11, color: stone[600], flexShrink: 1 },
  green: { color: emerald[600] },
  wallet: { backgroundColor: 'rgba(255,251,235,0.8)', borderWidth: 1, borderColor: 'rgba(253,230,138,0.8)', borderRadius: 12, padding: 10, marginTop: 8, gap: 4 },
  wSub: { fontSize: 10, color: 'rgba(146,64,14,0.9)' },
  payBar: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 12, paddingTop: 12, backgroundColor: 'rgba(255,255,255,0.95)', borderTopWidth: 1, borderTopColor: stone[200], ...shadow.nav },
  loginReq: { marginBottom: 8, fontSize: 11.5, color: red[700], backgroundColor: red[50], borderWidth: 1, borderColor: red[200], borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, textAlign: 'center', overflow: 'hidden' },
  payBtn: { width: '100%', paddingVertical: 14, backgroundColor: brand.maroon, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  payText: { color: '#fff', fontWeight: '700', fontSize: 13 }
});
