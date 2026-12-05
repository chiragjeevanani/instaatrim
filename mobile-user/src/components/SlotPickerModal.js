// Port of web components/SlotPickerModal.jsx — real availability + slot hold.
import React, { useState, useMemo, useEffect } from 'react';
import { View, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { X, Zap, Calendar, CheckCircle2, AlertCircle } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { useAppData } from '../shared/store/AppDataProvider';
import { getDaySlots, getInstantAvailability } from '../shared/lib/availability';
import { acquireHold, releaseHold } from '../shared/lib/slotLock';
import { rollingDays, dateKey } from '../shared/lib/time';
import { keepPickedStylist, pickedStylistId, usePickedStylistBusy } from '../shared/lib/stylist';
import { BottomSheet, CenterModal } from './ui/Overlay';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { brand, stone, amber, rose, pageGradient, pillBg } from '../theme';

const CHOICE = ['', '1st choice', '2nd choice', '3rd choice'];

export const SlotPickerModal = ({ salonId: propSalonId }) => {
  const { isSlotPickerOpen, setIsSlotPickerOpen, bookingSlot, setBookingSlot, cartItems, showToast } = useCustomer();
  const { state } = useAppData();

  const cartSalonId = cartItems[0]?.salonId;
  const cartSalonName = cartItems[0]?.salonName;
  const salonId = propSalonId || cartSalonId;
  const salon = state.salons.find((s) => (salonId && s.id === salonId) || (cartSalonName && s.name === cartSalonName));
  const finalSalonId = salon?.id || salonId;
  const staffList = useMemo(() => {
    const list = state.staff.filter((s) => s.salonId === finalSalonId);
    if (list.length > 0) return list.map((st) => ({ ...st, weeklyHours: st.weeklyHours || salon?.weeklyHours }));
    return [
      {
        id: `staff-db-${finalSalonId}`,
        salonId: finalSalonId,
        name: 'Senior Stylist',
        role: 'Stylist',
        serviceCategories: ["Men's Hair & Grooming", 'Nails, Art & Extensions', 'Hair & Styling', 'Facials & Skincare', 'Makeup & Bridals'],
        weeklyHours: salon?.weeklyHours
      }
    ];
  }, [state.staff, finalSalonId, salon]);

  const durationMinutes = useMemo(() => {
    let total = 0;
    cartItems.forEach((item) => {
      const realService = state.services.find((s) => s.id === item.id || s._id === item.id);
      const dur = realService?.duration || realService?.durationMinutes || item.durationMinutes || item.duration || 30;
      total += (typeof dur === 'number' ? dur : 30) * (item.quantity || 1);
    });
    return total || 30;
  }, [cartItems, state.services]);
  const category = cartItems[0]?.category || null;

  const days = useMemo(() => rollingDays(14), []);
  const [bookingType, setBookingType] = useState(bookingSlot.type || 'Scheduled');
  const [selectedDayKey, setSelectedDayKey] = useState(bookingSlot.dateKey || days[1]?.key || days[0]?.key);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [extraSlots, setExtraSlots] = useState([]);
  const [isConfirming, setIsConfirming] = useState(false);
  const [pendingHold, setPendingHold] = useState(null);

  const selectedDay = days.find((d) => d.key === selectedDayKey) || days[0];
  const pickedId = pickedStylistId(bookingSlot);
  const pickedForDay = usePickedStylistBusy(finalSalonId, pickedId, selectedDay?.key, isSlotPickerOpen);
  const pickedForToday = usePickedStylistBusy(finalSalonId, pickedId, dateKey(new Date()), isSlotPickerOpen);

  const { slots: daySlots, reason: daySlotsReason } = useMemo(() => {
    if (!salon || !selectedDay) return { slots: [], reason: 'Loading…' };
    return getDaySlots({
      salon,
      staffList,
      durationMinutes,
      category,
      bookings: state.bookings,
      holds: state.holds,
      dateObj: selectedDay.date,
      excludeHoldId: pendingHold?.id,
      pickedStaff: pickedForDay
    });
  }, [salon, staffList, durationMinutes, category, state.bookings, state.holds, selectedDay, pendingHold, pickedForDay]);

  const instantAvailability = useMemo(() => {
    if (!salon) return { state: 'unavailable', label: 'Unavailable', slot: null };
    return getInstantAvailability({ salon, staffList, durationMinutes, category, bookings: state.bookings, holds: state.holds, pickedStaff: pickedForToday });
  }, [salon, staffList, durationMinutes, category, state.bookings, state.holds, pickedForToday]);

  useEffect(() => {
    if (!isSlotPickerOpen && pendingHold) {
      releaseHold(pendingHold.id)
        .catch(() => {})
        .finally(() => setPendingHold(null));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSlotPickerOpen]);

  // Changing the day or booking type clears the picked times.
  const slotKey = `${selectedDayKey}|${bookingType}`;
  const [prevSlotKey, setPrevSlotKey] = useState(slotKey);
  if (slotKey !== prevSlotKey) {
    setPrevSlotKey(slotKey);
    setSelectedSlot(null);
    setExtraSlots([]);
  }

  const toggleSlot = (slot) => {
    if (!slot.available) return;
    if (selectedSlot?.time === slot.time) {
      setSelectedSlot(extraSlots[0] || null);
      setExtraSlots(extraSlots.slice(1));
    } else if (extraSlots.some((x) => x.time === slot.time)) {
      setExtraSlots(extraSlots.filter((x) => x.time !== slot.time));
    } else if (!selectedSlot) {
      setSelectedSlot(slot);
    } else if (extraSlots.length < 2) {
      setExtraSlots([...extraSlots, slot]);
    } else {
      showToast('You can pick up to 3 times');
    }
  };
  const choiceNo = (slot) => {
    if (selectedSlot?.time === slot.time) return 1;
    const i = extraSlots.findIndex((x) => x.time === slot.time);
    return i === -1 ? 0 : i + 2;
  };

  if (!isSlotPickerOpen) return null;
  const close = () => setIsSlotPickerOpen(false);

  if (!salon) {
    return (
      <CenterModal visible onClose={close} maxWidth={300}>
        <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 20, alignItems: 'center' }}>
          <AlertCircle size={24} color={amber[600]} style={{ marginBottom: 8 }} />
          <Text style={{ fontSize: 12, color: stone[700], textAlign: 'center' }}>Add a service from a salon first to pick a slot.</Text>
        </View>
      </CenterModal>
    );
  }

  const handleConfirm = async () => {
    setIsConfirming(true);
    try {
      if (bookingType === 'Instant') {
        if (instantAvailability.state === 'unavailable' || !instantAvailability.slot) {
          showToast('Instant booking is not available right now — try a scheduled slot.');
          setIsConfirming(false);
          return;
        }
        const hold = await acquireHold({
          salonId: finalSalonId,
          serviceId: cartItems[0]?.id || null,
          staffId: instantAvailability.slot.staffId,
          dateObj: new Date(),
          startMin: instantAvailability.slot.startMin,
          endMin: instantAvailability.slot.endMin
        });
        setBookingSlot((prev) => ({
          type: 'Instant',
          dateKey: dateKey(new Date()),
          date: 'Today',
          time: instantAvailability.slot.time,
          altTimes: [],
          ...keepPickedStylist(prev, instantAvailability.slot.staffId),
          holdId: hold.id,
          holdExpiresAt: hold.expiresAt,
          durationMinutes
        }));
        showToast(`Instant slot held for 15 minutes — ${instantAvailability.label}`);
      } else {
        if (!selectedSlot) {
          showToast('Pick a time slot first');
          setIsConfirming(false);
          return;
        }
        const hold = await acquireHold({
          salonId: finalSalonId,
          serviceId: cartItems[0]?.id || null,
          staffId: selectedSlot.staffId,
          dateObj: selectedDay.date,
          startMin: selectedSlot.startMin,
          endMin: selectedSlot.endMin
        });
        setBookingSlot((prev) => ({
          type: 'Scheduled',
          dateKey: selectedDay.key,
          date: selectedDay.isToday ? 'Today' : selectedDay.label,
          time: selectedSlot.time,
          altTimes: extraSlots.map((x) => x.time),
          ...keepPickedStylist(prev, selectedSlot.staffId),
          holdId: hold.id,
          holdExpiresAt: hold.expiresAt,
          durationMinutes
        }));
        showToast(`Slot held for 15 minutes — ${selectedDay.label}, ${selectedSlot.time}`);
      }
      setPendingHold(null);
      setIsSlotPickerOpen(false);
    } catch {
      showToast('Could not hold this slot — please try another.');
    } finally {
      setIsConfirming(false);
    }
  };

  const unavailable = instantAvailability.state === 'unavailable';
  const confirmDisabled = isConfirming || (bookingType === 'Instant' ? unavailable : !selectedSlot);

  return (
    <BottomSheet visible onClose={close} maxHeightPct={0.85} style={{ paddingBottom: 0 }}>
      <LinearGradient colors={pageGradient} style={s.sheet}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
          <View style={s.head}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: stone[900], fontSize: 14 }}>Choose Appointment Slot</Text>
              <Text style={{ fontSize: 10, color: stone[500] }}>
                {salon.name} · {durationMinutes} min service
              </Text>
            </View>
            <Press onPress={close} style={{ padding: 4 }} accessibilityLabel="Close">
              <X size={16} color={stone[500]} />
            </Press>
          </View>

          <View style={s.toggle}>
            <Press scale={0.98} onPress={() => setBookingType('Scheduled')} style={[s.toggleBtn, bookingType === 'Scheduled' && { backgroundColor: '#fff' }]}>
              <Calendar size={14} color={bookingType === 'Scheduled' ? stone[900] : stone[600]} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: bookingType === 'Scheduled' ? stone[900] : stone[600] }}>Scheduled Slot</Text>
            </Press>
            <Press
              scale={0.98}
              disabled={!salon.hasInstantBooking}
              onPress={() => setBookingType('Instant')}
              style={[s.toggleBtn, bookingType === 'Instant' && { backgroundColor: brand.maroon }, !salon.hasInstantBooking && { opacity: 0.4 }]}
            >
              <Zap size={14} color={amber[400]} fill={amber[400]} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: bookingType === 'Instant' ? '#fff' : stone[600] }}>Instant / Book Now</Text>
            </Press>
          </View>

          {bookingType === 'Instant' ? (
            <View style={[s.instant, unavailable ? { backgroundColor: stone[100], borderColor: stone[200] } : { backgroundColor: amber[50], borderColor: 'rgba(253,230,138,0.8)' }]}>
              <View style={[s.instantIcon, { backgroundColor: unavailable ? stone[200] : amber[100] }]}>
                <Zap size={16} color={unavailable ? stone[500] : amber[700]} fill={unavailable ? stone[500] : amber[700]} />
              </View>
              <Text style={{ fontWeight: '700', fontSize: 12, color: unavailable ? stone[600] : amber[950] }}>
                {unavailable ? 'Instant Booking Unavailable' : 'Real-Time Express Booking'}
              </Text>
              <Text style={{ fontSize: 10.5, lineHeight: 16, maxWidth: 260, textAlign: 'center', color: unavailable ? stone[500] : amber[800] }}>{instantAvailability.label}</Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              <View>
                <Text style={s.label}>Select Day</Text>
                <View style={s.grid}>
                  {days.slice(0, 8).map((d) => {
                    const active = selectedDayKey === d.key;
                    return (
                      <Press key={d.key} onPress={() => setSelectedDayKey(d.key)} style={[s.day, active ? { borderColor: brand.maroon, backgroundColor: '#fff' } : null]}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: active ? brand.maroon : stone[700] }}>{d.label}</Text>
                        <Text style={{ fontSize: 9.5, color: stone[400] }}>{d.sub}</Text>
                      </Press>
                    );
                  })}
                </View>
              </View>

              <View>
                <Text style={s.label}>Available Time Slots</Text>
                <Text style={{ fontSize: 10, color: stone[500], marginBottom: 6 }}>Pick up to 3 times (1st = your preferred). The salon confirms one within 15 mins.</Text>
                {daySlots.length === 0 ? (
                  <View style={s.empty}>
                    <AlertCircle size={14} color={stone[500]} style={{ marginTop: 2 }} />
                    <Text style={{ fontSize: 10.5, color: stone[600], flex: 1 }}>{daySlotsReason}</Text>
                  </View>
                ) : (
                  <View style={s.grid}>
                    {daySlots.map((slot) => {
                      const n = choiceNo(slot);
                      const first = n === 1;
                      const fg = !slot.available ? stone[400] : first ? '#fff' : n > 1 ? brand.maroon : stone[700];
                      return (
                        <Press
                          key={slot.time}
                          disabled={!slot.available}
                          onPress={() => toggleSlot(slot)}
                          style={[
                            s.slot,
                            !slot.available
                              ? { borderColor: stone[200], backgroundColor: stone[100], opacity: 0.75 }
                              : first
                              ? { borderColor: brand.maroon, backgroundColor: brand.maroon }
                              : n > 1
                              ? { borderColor: brand.maroon, backgroundColor: rose[50] }
                              : null
                          ]}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            {first && <CheckCircle2 size={12} color="#fff" />}
                            <Text style={{ fontSize: 11, fontWeight: n ? '700' : '500', color: fg, textDecorationLine: slot.available ? 'none' : 'line-through' }}>{slot.time}</Text>
                          </View>
                          {n > 0 && <Text style={{ fontSize: 8, textTransform: 'uppercase', letterSpacing: 0.4, fontWeight: '800', color: fg }}>{CHOICE[n]}</Text>}
                          {!slot.available && <Text style={{ fontSize: 8, textTransform: 'uppercase', letterSpacing: 0.8, fontWeight: '800', color: 'rgba(244,63,94,0.8)' }}>Booked</Text>}
                        </Press>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>
          )}

          <Press onPress={handleConfirm} disabled={confirmDisabled} scale={0.985} style={[s.confirm, confirmDisabled && { opacity: 0.5 }]}>
            {isConfirming ? (
              <>
                <ActivityIndicator size="small" color="#fff" />
                <Text style={s.confirmText}>Holding slot…</Text>
              </>
            ) : (
              <Text style={s.confirmText}>Confirm Slot</Text>
            )}
          </Press>
        </ScrollView>
      </LinearGradient>
    </BottomSheet>
  );
};

const s = StyleSheet.create({
  sheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden', borderTopWidth: 1, borderColor: 'rgba(233,213,255,0.8)' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: 'rgba(233,213,255,0.6)', paddingBottom: 8 },
  toggle: { flexDirection: 'row', gap: 6, backgroundColor: pillBg, borderWidth: 1, borderColor: 'rgba(233,213,255,0.5)', padding: 4, borderRadius: 12 },
  toggleBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 7, borderRadius: 8 },
  instant: { borderRadius: 12, padding: 12, alignItems: 'center', gap: 6, borderWidth: 1 },
  instantIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 10.5, fontWeight: '700', color: stone[600], marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: { width: '23.5%', paddingVertical: 6, paddingHorizontal: 4, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: stone[200], backgroundColor: 'rgba(255,255,255,0.7)' },
  slot: { width: '31.8%', paddingVertical: 6, paddingHorizontal: 4, borderRadius: 8, alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1, borderColor: stone[300], backgroundColor: '#fff' },
  empty: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: stone[100], borderWidth: 1, borderColor: stone[200], borderRadius: 8, padding: 10 },
  confirm: { width: '100%', paddingVertical: 11, backgroundColor: brand.maroon, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  confirmText: { color: '#fff', fontWeight: '700', fontSize: 12 }
});

export default SlotPickerModal;
