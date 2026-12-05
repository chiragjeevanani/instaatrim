// Port of web pages/BookingConfirmationPage.jsx — confirmation/pending state with bill breakdown.
import React, { useEffect, useState } from 'react';
import { View, ScrollView, ActivityIndicator, Linking, Animated, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { Calendar, Clock, MapPin, Check, ArrowRight, Home, Sparkles, Navigation, Phone } from 'lucide-react-native';
import { useCustomer } from '../../src/context/CustomerContext';
import { useAppData } from '../../src/shared/store/AppDataProvider';
import { api } from '../../src/shared/services/api';
import { formatDateKeyFriendly } from '../../src/shared/lib/time';
import { salonPhone, salonDirectionsUrl } from '../../src/shared/store/selectors';
import { Screen } from '../../src/components/ui/Screen';
import { Text } from '../../src/components/ui/Text';
import { Press } from '../../src/components/ui/Press';
import { Confetti } from '../../src/components/Confetti';
import { replace } from '../../src/lib/nav';
import { brand, stone, purple, amber, emerald, shadow } from '../../src/theme';

export default function BookingConfirmationScreen() {
  const { bookingId } = useLocalSearchParams();
  const { bookings = [] } = useCustomer();
  const { state } = useAppData();
  const stateBooking = bookings.find((b) => b.id === bookingId || b._id === bookingId);
  const [fetchedBooking, setFetchedBooking] = useState(null);
  const [loading, setLoading] = useState(!stateBooking);
  const pop = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    // Booking already in the store → nothing to fetch (the spinner only shows while there is no booking).
    if (stateBooking) return;
    api.bookings
      .getRemote(bookingId)
      .then((b) => b && setFetchedBooking(b))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [bookingId, stateBooking]);

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, stiffness: 260, damping: 20, useNativeDriver: true }).start();
  }, [pop]);

  const booking = stateBooking || fetchedBooking || (bookings.length > 0 ? bookings[0] : null);

  if (loading && !booking) {
    return (
      <Screen style={{ alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <ActivityIndicator size="large" color={brand.maroon} />
        <Text style={{ fontSize: 12, fontWeight: '700', color: stone[700] }}>Loading booking confirmation...</Text>
      </Screen>
    );
  }

  const idDisplay = booking?.id || booking?._id || bookingId;
  const isPending = booking?.status === 'Pending';
  const salon = booking ? (state.salons || []).find((x) => String(x.id || x._id) === String(booking.salonId)) || null : null;
  const salonTel = salonPhone(salon);
  const salonMaps = salonDirectionsUrl(salon);

  let billRows = null;
  if (booking) {
    const total = Number(booking.totalAmount) || 0;
    const coupon = Number(booking.discountAmount) || 0;
    const instant = Number(booking.instantDiscount) || 0;
    const wallet = Number(booking.walletRedeemed) || 0;
    const paid = Number(booking.finalPaid ?? total) || 0;
    const taxesFees = Math.max(0, Math.round(paid - (total - coupon - instant - wallet)));
    const rows = [
      { label: 'Service total', value: `₹${total}` },
      instant > 0 && { label: 'Instant discount', value: `−₹${instant}`, green: true },
      coupon > 0 && { label: `Coupon${booking.couponApplied ? ` (${booking.couponApplied})` : ''}`, value: `−₹${Math.round(coupon)}`, green: true },
      wallet > 0 && { label: 'Wallet used', value: `−₹${wallet}`, green: true },
      taxesFees > 0 && { label: 'Taxes & fees', value: `+₹${taxesFees}` }
    ].filter(Boolean);
    if (rows.length >= 2) billRows = rows;
  }
  const cancelled = booking?.status === 'Cancelled' || booking?.status === 'No-Show' || booking?.status === 'No Show';

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={{ padding: 16, alignItems: 'center', gap: 14 }}>
          <Animated.View style={[{ width: 56, height: 56, borderRadius: 28, backgroundColor: isPending ? amber[500] : emerald[600], alignItems: 'center', justifyContent: 'center', marginTop: 8, transform: [{ scale: pop }] }, shadow.md]}>
            {isPending ? <Clock size={28} color="#fff" strokeWidth={3} /> : <Check size={28} color="#fff" strokeWidth={3} />}
          </Animated.View>

          <View style={{ alignItems: 'center' }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: isPending ? amber[700] : emerald[700], textTransform: 'uppercase', letterSpacing: 1, marginBottom: 2 }}>
              {isPending ? 'Booking Request Sent!' : 'Booking Confirmed!'}
            </Text>
            <Text style={{ fontSize: 18, fontWeight: '800', color: stone[900], letterSpacing: -0.4 }}>{isPending ? 'Waiting for salon confirmation' : "We've got you scheduled"}</Text>
            <Text style={{ fontSize: 11, color: stone[500], marginTop: 2, textAlign: 'center' }}>
              {isPending
                ? "The salon will confirm your time within 15 mins. You'll hear a sound and get a notification once it's confirmed."
                : 'Appointment details generated successfully.'}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.8)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 9999, borderWidth: 1, borderColor: 'rgba(214,211,209,0.8)' }}>
            <Text style={{ fontSize: 10, color: stone[500], fontWeight: '600', marginRight: 4 }}>Booking ID:</Text>
            <Text selectable style={{ fontSize: 12, fontWeight: '800', color: stone[900], letterSpacing: 0.6 }}>{idDisplay}</Text>
          </View>

          <View style={s.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: stone[100], gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: stone[900], fontSize: 14 }}>{booking?.salonName || 'Partner Salon'}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4, marginTop: 2 }}>
                  <MapPin size={12} color={brand.maroon} style={{ marginTop: 1 }} />
                  <Text style={{ fontSize: 10.5, color: stone[500], flex: 1 }}>{salon?.address || booking?.address || 'Address not available'}</Text>
                </View>
              </View>
              <Text style={{ fontSize: 10, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, overflow: 'hidden', backgroundColor: isPending ? amber[100] : emerald[100], color: isPending ? amber[900] : emerald[800] }}>
                {isPending ? 'Awaiting Confirmation' : booking?.status || 'Confirmed'}
              </Text>
            </View>

            {(salonMaps || salonTel) && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {salonMaps ? (
                  <Press onPress={() => Linking.openURL(salonMaps).catch(() => {})} style={s.linkBtn}>
                    <Navigation size={14} color={brand.maroon} />
                    <Text style={s.linkText}>Directions</Text>
                  </Press>
                ) : null}
                {salonTel ? (
                  <Press onPress={() => Linking.openURL(`tel:${salonTel.replace(/\s/g, '')}`).catch(() => {})} style={s.linkBtn}>
                    <Phone size={14} color={brand.maroon} />
                    <Text numberOfLines={1} style={s.linkText}>Call {salonTel}</Text>
                  </Press>
                ) : null}
              </View>
            )}

            <View style={{ flexDirection: 'row', gap: 8, backgroundColor: stone[50], padding: 10, borderRadius: 12, borderWidth: 1, borderColor: stone[100] }}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Calendar size={14} color={brand.maroon} />
                <View style={{ flex: 1 }}>
                  <Text style={s.tiny}>Date</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: stone[800] }}>{booking?.dateKey ? formatDateKeyFriendly(booking.dateKey) : 'Today'}</Text>
                </View>
              </View>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Clock size={14} color={brand.maroon} />
                <View>
                  <Text style={s.tiny}>Time</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: stone[800] }}>{booking?.time || 'Immediate'}</Text>
                </View>
              </View>
            </View>
            {isPending && booking?.altTimes?.length > 0 && (
              <Text style={{ fontSize: 10.5, color: stone[600], marginTop: -4 }}>
                Also OK: <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[600] }}>{booking.altTimes.join(', ')}</Text>
              </Text>
            )}

            <View style={{ gap: 4 }}>
              <Text style={[s.tiny, { letterSpacing: 0.5 }]}>Booked Services</Text>
              {(booking?.services || []).map((item, idx) => (
                <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 11, color: stone[700], flex: 1 }}>{item.name || item.title}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: stone[700] }}>₹{item.price}</Text>
                </View>
              ))}
            </View>

            {booking?.preferredProduct ? (
              <View style={{ backgroundColor: 'rgba(250,245,255,0.8)', borderWidth: 1, borderColor: 'rgba(233,213,255,0.7)', padding: 10, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={14} color={brand.maroon} />
                  <View>
                    <Text style={{ fontSize: 9.5, fontWeight: '700', textTransform: 'uppercase', color: purple[900] }}>Treatment Formulation</Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: brand.maroon }}>{booking.preferredProduct}</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 9, backgroundColor: '#fff', borderWidth: 1, borderColor: purple[200], color: purple[900], fontWeight: '800', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, overflow: 'hidden' }}>Customized</Text>
              </View>
            ) : null}

            {billRows && (
              <View style={{ paddingTop: 8, borderTopWidth: 1, borderTopColor: stone[100], gap: 4 }}>
                {billRows.map((r) => (
                  <View key={r.label} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, color: r.green ? emerald[700] : stone[600] }}>{r.label}</Text>
                    <Text style={{ fontSize: 11, fontWeight: '600', color: r.green ? emerald[700] : stone[600] }}>{r.value}</Text>
                  </View>
                ))}
                {Number(booking.walletCashback) > 0 && (
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <Text style={{ fontSize: 11, color: amber[700], flex: 1 }}>
                      Wallet cashback {booking.cashbackCredited ? '(credited ✓)' : cancelled ? '(not applicable — booking cancelled)' : '(added after service is completed)'}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '600', color: amber[700] }}>+₹{booking.walletCashback}</Text>
                  </View>
                )}
              </View>
            )}

            <View style={{ paddingTop: 8, borderTopWidth: 1, borderTopColor: stone[100], flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text style={{ fontSize: 10.5, color: stone[500] }}>Paid via {booking?.paymentMethod || 'Online'}</Text>
                {booking?.couponApplied ? <Text style={{ fontSize: 9.5, color: emerald[600], fontWeight: '700' }}>Coupon {booking.couponApplied} applied</Text> : null}
              </View>
              <Text style={{ fontSize: 14, fontWeight: '800', color: stone[900] }}>₹{booking?.finalPaid ?? booking?.totalAmount ?? 0}</Text>
            </View>
          </View>

          <LinearGradient colors={['#fff', 'rgba(250,245,255,0.3)', stone[50]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: '100%', borderRadius: 16, padding: 14, borderWidth: 2, borderColor: 'rgba(233,213,255,0.8)' }}>
            <View
              style={{
                borderRadius: 12,
                paddingHorizontal: 12,
                paddingVertical: 8,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                borderWidth: 1,
                backgroundColor: isPending ? amber[50] : emerald[50],
                borderColor: isPending ? amber[300] : emerald[300]
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                {isPending ? <Clock size={14} color={amber[600]} strokeWidth={3} /> : <Check size={14} color={emerald[600]} strokeWidth={3} />}
                <Text numberOfLines={2} style={{ fontSize: 12, fontWeight: '800', color: isPending ? amber[900] : emerald[900], flex: 1 }}>
                  {isPending ? 'Request Sent!' : 'Booking Confirmed!'} ID: #{idDisplay}
                </Text>
              </View>
              <Text style={{ fontSize: 9, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, overflow: 'hidden', backgroundColor: isPending ? 'rgba(253,230,138,0.8)' : 'rgba(167,243,208,0.8)', color: isPending ? amber[950] : emerald[950] }}>
                {isPending ? 'Awaiting Salon' : 'Ready For Visit'}
              </Text>
            </View>
          </LinearGradient>
        </View>

        <View style={{ padding: 16, gap: 8 }}>
          <Press onPress={() => replace('/customer/bookings')} scale={0.985} style={[s.primary]}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>View in My Bookings</Text>
            <ArrowRight size={14} color="#fff" />
          </Press>
          <Press onPress={() => replace('/customer')} style={s.secondary}>
            <Home size={14} color={stone[800]} />
            <Text style={{ color: stone[800], fontWeight: '700', fontSize: 12 }}>Back to Home</Text>
          </Press>
        </View>
      </ScrollView>
      <Confetti />
    </Screen>
  );
}

const s = StyleSheet.create({
  card: { width: '100%', backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: stone[200], gap: 12 },
  linkBtn: { flex: 1, minWidth: 0, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: stone[300], flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  linkText: { fontSize: 11, fontWeight: '700', color: stone[800], flexShrink: 1 },
  tiny: { fontSize: 9, color: stone[400], fontWeight: '700', textTransform: 'uppercase' },
  primary: { width: '100%', paddingVertical: 12, backgroundColor: brand.maroon, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  secondary: { width: '100%', paddingVertical: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: stone[300], borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }
});
