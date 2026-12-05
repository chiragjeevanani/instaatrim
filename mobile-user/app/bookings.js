// Port of web pages/BookingsPage.jsx — upcoming/history tabs with bill breakdown, reschedule, cancel, rate.
import React, { useState } from 'react';
import { View, FlatList, Linking, StyleSheet } from 'react-native';
import { Calendar, Clock, MapPin, Star, RotateCcw, Check, Sparkles, Navigation, Phone } from 'lucide-react-native';
import { useCustomer } from '../src/context/CustomerContext';
import { useAppData } from '../src/shared/store/AppDataProvider';
import { BOOKING_STATUS, STATUS_META, isUpcoming } from '../src/shared/lib/bookingStatus';
import { formatDateKeyFriendly } from '../src/shared/lib/time';
import { salonPhone, salonDirectionsUrl } from '../src/shared/store/selectors';
import { BottomNav, BOTTOM_NAV_HEIGHT } from '../src/components/BottomNav';
import { RateReviewModal } from '../src/components/RateReviewModal';
import { RescheduleModal } from '../src/components/RescheduleModal';
import { Screen } from '../src/components/ui/Screen';
import { Text } from '../src/components/ui/Text';
import { Press } from '../src/components/ui/Press';
import { go } from '../src/lib/nav';
import { brand, stone, purple, amber, emerald, red, blue, pillBg, headerBg } from '../src/theme';

const TONE = {
  ok: { bg: emerald[100], fg: emerald[800] },
  warn: { bg: amber[100], fg: amber[900] },
  info: { bg: blue[100], fg: blue[800] },
  bad: { bg: red[100], fg: red[700] },
  neutral: { bg: stone[200], fg: stone[700] }
};
const ToneBadge = ({ meta }) => {
  const t = TONE[meta.tone] || TONE.neutral;
  return <Text style={{ fontSize: 10, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, overflow: 'hidden', backgroundColor: t.bg, color: t.fg }}>{meta.label}</Text>;
};

const SalonContact = ({ salon }) => {
  const phone = salonPhone(salon);
  const maps = salonDirectionsUrl(salon);
  if (!phone && !maps) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {maps ? (
        <Press onPress={() => Linking.openURL(maps).catch(() => {})} style={s.linkBtn}>
          <Navigation size={14} color={brand.maroon} />
          <Text style={s.linkText}>Directions</Text>
        </Press>
      ) : null}
      {phone ? (
        <Press onPress={() => Linking.openURL(`tel:${phone.replace(/\s/g, '')}`).catch(() => {})} style={s.linkBtn}>
          <Phone size={14} color={brand.maroon} />
          <Text numberOfLines={1} style={s.linkText}>Call {phone}</Text>
        </Press>
      ) : null}
    </View>
  );
};

const PROGRESSION = [BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CHECKED_IN, BOOKING_STATUS.SERVICE_STARTED, BOOKING_STATUS.COMPLETED];

const StatusProgress = ({ status }) => {
  if (status === BOOKING_STATUS.PENDING) {
    return <Text style={{ fontSize: 10, color: amber[700], fontWeight: '700', paddingTop: 6, borderTopWidth: 1, borderTopColor: stone[100] }}>Awaiting salon confirmation — the salon confirms your time within 15 mins</Text>;
  }
  const currentIdx = PROGRESSION.indexOf(status);
  if (currentIdx === -1) return null;
  return (
    <View style={{ paddingTop: 6, borderTopWidth: 1, borderTopColor: stone[100], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {PROGRESSION.map((step, idx) => (
        <React.Fragment key={step}>
          {idx > 0 && <Text style={s.prog}>→</Text>}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            {idx < currentIdx && <Check size={10} color={emerald[700]} />}
            <Text style={[s.prog, idx <= currentIdx && { color: emerald[700] }]}>{idx === currentIdx ? `● ${STATUS_META[step].label}` : STATUS_META[step].label}</Text>
          </View>
        </React.Fragment>
      ))}
    </View>
  );
};

const ServiceLines = ({ b }) => {
  const shown = b.billBreakdown?.items || [];
  if (!b.services?.length) return null;
  return (
    <View style={{ gap: 4 }}>
      {b.services.map((item, i) => {
        const sv = shown.find((x) => x.id && x.id === item.id) || shown[i] || null;
        return (
          <View key={i}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ fontSize: 11, color: stone[700], flex: 1 }}>
                {item.name || item.title}
                {(item.quantity || 1) > 1 ? ` × ${item.quantity}` : ''}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: stone[700] }}>₹{sv ? Number(sv.price) + (Number(sv.offerSavings) > 0 ? Number(sv.offerCashback) || 0 : 0) : item.price}</Text>
                {sv && Number(sv.cutPrice) > Number(sv.price) && <Text style={{ fontSize: 10, color: stone[400], textDecorationLine: 'line-through' }}>₹{sv.cutPrice}</Text>}
                {sv?.discountLabel ? <Text style={{ fontSize: 9, fontWeight: '700', color: emerald[700] }}>{sv.discountLabel}</Text> : null}
              </View>
            </View>
            {sv && Number(sv.offerSavings) > 0 && Number(sv.offerCashback) > 0 && (
              <Text style={{ fontSize: 9.5, color: amber[700], fontWeight: '600' }}>
                ₹{sv.offerSavings} off now + ₹{Number(sv.offerCashback) || 0} in wallet after service
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
};

const FREE = 'FREE';
const BookingBill = ({ b }) => {
  const n = (v) => Number(v) || 0;
  const bb = b.billBreakdown || null;
  const total = n(b.totalAmount);
  const coupon = Math.round(n(b.discountAmount));
  const instant = n(b.instantDiscount);
  const wallet = n(b.walletRedeemed);
  const stylistFee = n(b.stylistFee);
  const paid = n(b.finalPaid ?? b.totalAmount);
  const cashback = n(b.walletCashback);
  const cancelled = b.status === 'Cancelled' || b.status === 'No-Show' || b.status === 'No Show';
  const rows = [];
  if (bb) {
    rows.push({ label: 'Item Total', value: `₹${n(bb.itemTotal)}` });
    if (n(bb.offerInstantDiscount) > 0) rows.push({ label: n(bb.offerWalletCashback) > 0 ? 'Instant Discount (50% of offer)' : 'Instant Discount', value: `-₹${n(bb.offerInstantDiscount)}`, green: true });
    if (instant > 0) rows.push({ label: `Instant Discount${n(bb.instantDiscountPercent) > 0 ? ` (${n(bb.instantDiscountPercent)}%)` : ''}`, value: `-₹${instant}`, green: true });
    if (wallet > 0) rows.push({ label: `Wallet Redeemed${n(bb.walletRedeemPercent) > 0 ? ` (${n(bb.walletRedeemPercent)}% of balance)` : ''}`, value: `-₹${wallet}`, green: true });
    if (coupon > 0) rows.push({ label: `Coupon Savings${b.couponApplied ? ` (${b.couponApplied})` : ''}`, value: `-₹${coupon}`, green: true });
    rows.push({ label: 'Safety & Hygiene Kit', value: n(bb.safetyHygieneFee) > 0 ? `₹${n(bb.safetyHygieneFee)}` : FREE });
    if (stylistFee > 0) rows.push({ label: `Stylist Fee${b.staffName ? ` (${b.staffName})` : ''}`, value: `₹${stylistFee}` });
    rows.push({ label: 'Platform Convenience Fee', value: n(bb.convenienceFee) > 0 ? `₹${n(bb.convenienceFee)}` : FREE });
    rows.push({ label: `Taxes & GST (${n(bb.taxRatePercent)}%)`, value: `₹${n(bb.taxAmount)}` });
  } else {
    const taxesFees = Math.max(0, Math.round(paid - (total - coupon - instant - wallet + stylistFee)));
    rows.push({ label: 'Item Total', value: `₹${total}` });
    if (instant > 0) rows.push({ label: 'Instant Discount', value: `-₹${instant}`, green: true });
    if (wallet > 0) rows.push({ label: 'Wallet Redeemed', value: `-₹${wallet}`, green: true });
    if (coupon > 0) rows.push({ label: `Coupon Savings${b.couponApplied ? ` (${b.couponApplied})` : ''}`, value: `-₹${coupon}`, green: true });
    if (stylistFee > 0) rows.push({ label: `Stylist Fee${b.staffName ? ` (${b.staffName})` : ''}`, value: `₹${stylistFee}` });
    if (taxesFees > 0) rows.push({ label: 'Taxes & fees', value: `₹${taxesFees}` });
  }
  const offerCb = bb ? n(bb.offerWalletCashback) : 0;
  const totalLabel = cancelled ? 'Total' : /salon|cod/i.test(b.paymentMethod || '') && b.status !== 'Completed' ? 'To Pay at Salon' : 'Total Paid';
  return (
    <View style={{ paddingTop: 8, borderTopWidth: 1, borderTopColor: stone[100], gap: 4 }}>
      <Text style={{ fontSize: 11, fontWeight: '700', color: stone[800] }}>Bill Breakdown</Text>
      {rows.map((r) => (
        <View key={r.label} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={{ fontSize: 11, color: r.green ? emerald[600] : stone[600], fontWeight: r.green ? '500' : '400', flex: 1 }}>{r.label}</Text>
          <Text style={{ fontSize: 11, color: r.value === FREE ? emerald[600] : r.green ? emerald[600] : stone[600], fontWeight: r.value === FREE ? '700' : r.green ? '500' : '400' }}>{r.value}</Text>
        </View>
      ))}
      <View style={{ borderTopWidth: 1, borderTopColor: stone[200], paddingTop: 4, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 12, fontWeight: '800', color: stone[900] }}>{totalLabel}</Text>
        <Text style={{ fontSize: 12, fontWeight: '800', color: stone[900] }}>₹{paid}</Text>
      </View>
      {cashback > 0 && (
        <View style={{ backgroundColor: 'rgba(255,251,235,0.7)', borderWidth: 1, borderColor: amber[200], borderRadius: 8, padding: 8, gap: 2 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ fontSize: 10.5, color: amber[900], fontWeight: '700', flex: 1 }}>
              Wallet Cashback {b.cashbackCredited ? '(credited ✓)' : cancelled ? '(not applicable — booking cancelled)' : '(after service)'}
            </Text>
            <Text style={{ fontSize: 10.5, color: amber[700], fontWeight: '700' }}>+₹{cashback}</Text>
          </View>
          {offerCb > 0 && (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={s.cb}>• Offer cashback (50% of offer)</Text>
                <Text style={s.cb}>₹{offerCb}</Text>
              </View>
              {cashback - offerCb > 0 && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={s.cb}>• DrimStyle cashback{n(bb.walletCashbackPercent) > 0 ? ` (${n(bb.walletCashbackPercent)}% of bill)` : ''}</Text>
                  <Text style={s.cb}>₹{cashback - offerCb}</Text>
                </View>
              )}
            </>
          )}
        </View>
      )}
    </View>
  );
};

export default function BookingsScreen() {
  const { bookings, cancelBooking } = useCustomer();
  const { state } = useAppData();
  const salonOf = (b) => (state.salons || []).find((x) => String(x.id || x._id) === String(b.salonId)) || null;
  const [activeTab, setActiveTab] = useState('upcoming');
  const [selectedBookingForReview, setSelectedBookingForReview] = useState(null);
  const [bookingToReschedule, setBookingToReschedule] = useState(null);

  const upcomingBookings = bookings.filter((b) => isUpcoming(b.status));
  const pastBookings = bookings.filter((b) => !isUpcoming(b.status));
  const data = activeTab === 'upcoming' ? upcomingBookings : pastBookings;

  const renderUpcoming = (b) => {
    const meta = STATUS_META[b.status] || STATUS_META[BOOKING_STATUS.CONFIRMED];
    const canModify = b.status === BOOKING_STATUS.PENDING || b.status === BOOKING_STATUS.CONFIRMED;
    return (
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text selectable numberOfLines={1} style={s.id}>ID: {b.id}</Text>
          <ToneBadge meta={meta} />
        </View>
        <View style={{ gap: 8 }}>
          <View>
            <Text style={{ fontWeight: '700', color: stone[900], fontSize: 12 }}>{b.salonName}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4, marginTop: 2 }}>
              <MapPin size={12} color={brand.maroon} style={{ marginTop: 1 }} />
              <Text style={{ fontSize: 10.5, color: stone[500], flex: 1 }}>{salonOf(b)?.address || b.address}</Text>
            </View>
          </View>
          <SalonContact salon={salonOf(b)} />
        </View>
        <View style={{ backgroundColor: stone[50], padding: 8, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: stone[100] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Calendar size={14} color={brand.maroon} />
            <Text style={{ fontWeight: '700', color: stone[800], fontSize: 11 }}>{formatDateKeyFriendly(b.dateKey)}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Clock size={14} color={brand.maroon} />
            <Text style={{ fontWeight: '700', color: stone[800], fontSize: 11 }}>{b.time}</Text>
          </View>
        </View>
        {b.status === BOOKING_STATUS.PENDING && b.altTimes?.length > 0 && (
          <Text style={{ fontSize: 10.5, color: stone[600], marginTop: -4 }}>
            Also OK: <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[600] }}>{b.altTimes.join(', ')}</Text>
          </Text>
        )}
        <ServiceLines b={b} />
        {b.preferredProduct ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: purple[50], paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(233,213,255,0.5)' }}>
            <Sparkles size={12} color={brand.maroon} />
            <Text numberOfLines={1} style={{ fontSize: 10, color: purple[900], flex: 1 }}>
              Treatment formulation: <Text style={{ fontSize: 10, fontWeight: '700', color: brand.maroon }}>{b.preferredProduct}</Text>
            </Text>
          </View>
        ) : null}
        <BookingBill b={b} />
        <StatusProgress status={b.status} />
        {canModify && (
          <View style={{ paddingTop: 8, borderTopWidth: 1, borderTopColor: stone[100], flexDirection: 'row', gap: 8 }}>
            <Press onPress={() => setBookingToReschedule(b)} style={[s.actBtn, { borderColor: stone[300] }]}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: stone[700] }}>Reschedule</Text>
            </Press>
            <Press onPress={() => cancelBooking(b.id)} style={[s.actBtn, { borderColor: red[200], backgroundColor: 'rgba(254,242,242,0.4)' }]}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: red[600] }}>Cancel</Text>
            </Press>
          </View>
        )}
      </View>
    );
  };

  const renderPast = (b) => {
    const meta = STATUS_META[b.status] || STATUS_META[BOOKING_STATUS.COMPLETED];
    return (
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text selectable numberOfLines={1} style={s.id}>ID: {b.id}</Text>
          <ToneBadge meta={meta} />
        </View>
        <View>
          <Text style={{ fontWeight: '700', color: stone[900], fontSize: 12 }}>{b.salonName}</Text>
          <Text style={{ fontSize: 10.5, color: stone[500], marginTop: 2 }}>
            {formatDateKeyFriendly(b.dateKey)} at {b.time} • ₹{b.finalPaid}
          </Text>
        </View>
        <ServiceLines b={b} />
        <BookingBill b={b} />
        {b.rating ? (
          <View style={{ backgroundColor: amber[50], borderWidth: 1, borderColor: amber[200], borderRadius: 8, padding: 6, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Star size={12} color={amber[500]} fill={amber[500]} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: amber[900] }}>{b.rating}/5 Stars</Text>
            {b.review ? <Text numberOfLines={1} style={{ fontSize: 11, color: stone[600], flex: 1 }}>• {b.review}</Text> : null}
          </View>
        ) : null}
        <View style={{ paddingTop: 8, borderTopWidth: 1, borderTopColor: stone[100], flexDirection: 'row', gap: 8 }}>
          <Press onPress={() => go('/customer')} style={[s.actBtn, { backgroundColor: brand.maroon, borderColor: brand.maroon, flexDirection: 'row', gap: 4 }]}>
            <RotateCcw size={12} color="#fff" />
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#fff' }}>Rebook</Text>
          </Press>
          {b.status === BOOKING_STATUS.COMPLETED && (
            <Press onPress={() => setSelectedBookingForReview(b)} style={[s.actBtn, { flex: 0, paddingHorizontal: 10, borderColor: stone[300], flexDirection: 'row', gap: 4 }]}>
              <Star size={12} color={stone[700]} />
              <Text style={{ fontSize: 11, fontWeight: '700', color: stone[700] }}>{b.rating ? 'Edit Review' : 'Rate'}</Text>
            </Press>
          )}
        </View>
      </View>
    );
  };

  const empty =
    activeTab === 'upcoming' ? (
      <View style={{ alignItems: 'center', paddingVertical: 56 }}>
        <Calendar size={40} color={stone[400]} style={{ marginBottom: 6 }} />
        <Text style={{ fontWeight: '700', fontSize: 12, color: stone[700] }}>No upcoming appointments</Text>
        <Text style={{ fontSize: 11, color: stone[500], marginTop: 2 }}>Ready for a pampering session?</Text>
        <Press onPress={() => go('/customer')} style={{ marginTop: 16, paddingHorizontal: 20, paddingVertical: 10, backgroundColor: brand.maroon, borderRadius: 12 }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Book a Service</Text>
        </Press>
      </View>
    ) : (
      <View style={{ alignItems: 'center', paddingVertical: 56 }}>
        <Text style={{ color: stone[400], fontSize: 12 }}>No booking history yet.</Text>
      </View>
    );

  return (
    <Screen>
      <View style={s.header}>
        <Text style={{ fontSize: 18, fontWeight: '700', color: stone[900], letterSpacing: -0.4 }}>My Bookings</Text>
        <Text style={{ fontSize: 12, color: stone[500] }}>Manage appointments or view history</Text>
        <View style={s.tabs}>
          {[
            ['upcoming', `Upcoming (${upcomingBookings.length})`],
            ['history', `History (${pastBookings.length})`]
          ].map(([key, label]) => (
            <Press key={key} scale={0.98} onPress={() => setActiveTab(key)} style={[s.tab, activeTab === key && { backgroundColor: '#fff' }]}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: activeTab === key ? stone[900] : stone[600] }}>{label}</Text>
            </Press>
          ))}
        </View>
      </View>

      <FlatList
        data={data}
        keyExtractor={(b) => String(b.id)}
        renderItem={({ item }) => (activeTab === 'upcoming' ? renderUpcoming(item) : renderPast(item))}
        ListEmptyComponent={empty}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: BOTTOM_NAV_HEIGHT + 24 }}
      />
      <BottomNav />

      <RateReviewModal isOpen={Boolean(selectedBookingForReview)} onClose={() => setSelectedBookingForReview(null)} booking={selectedBookingForReview} />
      {bookingToReschedule && <RescheduleModal booking={bookingToReschedule} onClose={() => setBookingToReschedule(null)} />}
    </Screen>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: headerBg, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: purple[100] },
  tabs: { flexDirection: 'row', gap: 6, backgroundColor: pillBg, borderWidth: 1, borderColor: 'rgba(233,213,255,0.5)', padding: 4, borderRadius: 12, marginTop: 8 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: stone[200], gap: 10 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: stone[100], gap: 8 },
  id: { fontSize: 10, fontWeight: '700', color: stone[400], flex: 1 },
  linkBtn: { flex: 1, minWidth: 0, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: stone[300], flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  linkText: { fontSize: 11, fontWeight: '700', color: stone[800], flexShrink: 1 },
  prog: { fontSize: 9.5, fontWeight: '700', color: stone[400] },
  actBtn: { flex: 1, paddingVertical: 6, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  cb: { fontSize: 10.5, color: amber[800] }
});
