// Port of web components/RescheduleModal.jsx — pick a real free slot, send to salon.
import React, { useMemo, useState } from 'react';
import { View, ScrollView, ActivityIndicator } from 'react-native';
import { X, Calendar } from 'lucide-react-native';
import { useAppData } from '../shared/store/AppDataProvider';
import { useCustomer } from '../context/CustomerContext';
import { getDaySlots } from '../shared/lib/availability';
import { rollingDays, parseDurationToMinutes } from '../shared/lib/time';
import { BottomSheet } from './ui/Overlay';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { DayGrid, SlotGrid } from './SlotGrid';
import { brand, stone } from '../theme';

export const RescheduleModal = ({ booking, onClose }) => {
  const { state } = useAppData();
  const { rescheduleBooking } = useCustomer();
  const days = useMemo(() => rollingDays(14), []);
  const [selectedDayKey, setSelectedDayKey] = useState(days[1]?.key);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [extraSlots, setExtraSlots] = useState([]);
  const [isSaving, setIsSaving] = useState(false);

  const salon = booking ? state.salons.find((x) => x.id === booking.salonId) : null;
  const finalSalonId = salon?.id || booking?.salonId;
  const staffList = useMemo(() => {
    const list = state.staff.filter((x) => x.salonId === finalSalonId || x.salonId === salon?.id || x.salonId === salon?._id);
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
  const durationMinutes = (booking?.services || []).reduce((sum, x) => sum + parseDurationToMinutes(x.duration), 0) || 30;
  const category = booking?.services?.[0]?.category || null;
  const selectedDay = days.find((d) => d.key === selectedDayKey) || days[0];

  const { slots, reason } = useMemo(() => {
    if (!salon) return { slots: [], reason: 'Salon not found' };
    return getDaySlots({ salon, staffList, durationMinutes, category, bookings: state.bookings.filter((b) => b.id !== booking.id), holds: state.holds, dateObj: selectedDay.date });
  }, [salon, staffList, durationMinutes, category, state.bookings, state.holds, selectedDay, booking]);

  if (!booking) return null;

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
    }
  };
  const choiceNo = (slot) => {
    if (selectedSlot?.time === slot.time) return 1;
    const i = extraSlots.findIndex((x) => x.time === slot.time);
    return i === -1 ? 0 : i + 2;
  };

  const handleSave = async () => {
    if (!selectedSlot) return;
    setIsSaving(true);
    try {
      await rescheduleBooking(booking.id, selectedDay.key, selectedSlot.time, selectedDay.label, extraSlots.map((x) => x.time));
      onClose();
    } catch {
      // reason already shown as a toast → stay to pick another time
    } finally {
      setIsSaving(false);
    }
  };

  const disabled = !selectedSlot || isSaving;
  return (
    <BottomSheet visible onClose={onClose} maxHeightPct={0.8} style={{ paddingBottom: 0 }}>
      <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden', flexShrink: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: stone[200], paddingBottom: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: stone[900], fontSize: 14 }}>Reschedule Booking</Text>
              <Text numberOfLines={1} style={{ fontSize: 10, color: stone[500] }}>
                {booking.salonName} · {booking.id}
              </Text>
            </View>
            <Press onPress={onClose} style={{ padding: 4 }} accessibilityLabel="Close">
              <X size={16} color={stone[400]} />
            </Press>
          </View>
          <View>
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[600], marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>Select Day</Text>
            <DayGrid
              days={days.slice(0, 8)}
              selectedKey={selectedDayKey}
              onSelect={(k) => {
                setSelectedDayKey(k);
                setSelectedSlot(null);
                setExtraSlots([]);
              }}
            />
          </View>
          <View>
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[600], marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>Available Times</Text>
            <Text style={{ fontSize: 10, color: stone[500], marginBottom: 6 }}>Pick up to 3 times (1st = your preferred). The salon confirms your new time within 15 mins.</Text>
            <SlotGrid slots={slots} reason={reason} choiceNo={choiceNo} onToggle={toggleSlot} />
          </View>
          <Press onPress={handleSave} disabled={disabled} style={{ width: '100%', paddingVertical: 11, backgroundColor: brand.maroon, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: disabled ? 0.5 : 1 }}>
            {isSaving ? <ActivityIndicator size="small" color="#fff" /> : <Calendar size={14} color="#fff" />}
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>{isSaving ? 'Saving…' : 'Send New Slot to Salon'}</Text>
          </Press>
        </ScrollView>
      </View>
    </BottomSheet>
  );
};

export default RescheduleModal;
