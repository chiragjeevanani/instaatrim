// Port of web components/BookingFlowModal.jsx — 4-step booking flow (cart → slot → upsell → summary).
import React, { useState, useMemo } from 'react';
import { View, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Trash2, Calendar, Clock, Zap, Tag, ChevronRight, ChevronLeft, CheckCircle2, Sparkles, ShieldCheck, AlertCircle, ShoppingBag, Check } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { useAppData } from '../shared/store/AppDataProvider';
import { getDaySlots, getInstantAvailability } from '../shared/lib/availability';
import { acquireHold, releaseHold } from '../shared/lib/slotLock';
import { keepPickedStylist, pickedStylistId, usePickedStylistBusy } from '../shared/lib/stylist';
import { rollingDays, dateKey } from '../shared/lib/time';
import { getRecommendationsForCategories } from '../shared/data/productRecommendations';
import { formatDuration } from '../shared/store/selectors';
import { BottomSheet } from './ui/Overlay';
import { Text, TextInput } from './ui/Text';
import { Press } from './ui/Press';
import { go } from '../lib/nav';
import { twGradient } from '../lib/tw';
import { brand, stone, purple, amber, emerald, rose, red, pillBg, shadow } from '../theme';

const CHOICE = ['', '1st choice', '2nd choice', '3rd choice'];

export const BookingFlowModal = ({ salonId: propSalonId }) => {
  const insets = useSafeAreaInsets();
  const {
    isBookingFlowOpen,
    setIsBookingFlowOpen,
    cartItems,
    removeFromCart,
    cartSummary,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    bookingSlot,
    setBookingSlot,
    preferredProduct,
    setPreferredProduct,
    showToast
  } = useCustomer();
  const { state } = useAppData();

  const salonId = propSalonId || cartItems[0]?.salonId;
  const salon = state.salons.find((s) => s.id === salonId) || state.salons[0];
  const staffList = useMemo(() => state.staff.filter((s) => s.salonId === salon?.id), [state.staff, salon?.id]);
  const durationMinutes = useMemo(() => cartItems.reduce((sum, item) => sum + (item.durationMinutes || 30), 0) || 30, [cartItems]);
  const cartCategories = useMemo(() => Array.from(new Set(cartItems.map((item) => item.category).filter(Boolean))), [cartItems]);
  const productRecommendations = useMemo(() => getRecommendationsForCategories(cartCategories), [cartCategories]);
  const hasUpsell = productRecommendations.length > 0;

  const [currentStep, setCurrentStep] = useState(1);
  const [couponInput, setCouponInput] = useState('');
  const days = useMemo(() => rollingDays(14), []);
  const [bookingType, setBookingType] = useState(bookingSlot.type || 'Scheduled');
  const [selectedDayKey, setSelectedDayKey] = useState(bookingSlot.dateKey || days[1]?.key || days[0]?.key);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [extraSlots, setExtraSlots] = useState([]);
  const [isHoldingSlot, setIsHoldingSlot] = useState(false);
  const selectedDay = days.find((d) => d.key === selectedDayKey) || days[0];

  const pickedId = pickedStylistId(bookingSlot);
  const pickedForDay = usePickedStylistBusy(salon?.id, pickedId, selectedDay?.key, isBookingFlowOpen);
  const pickedForToday = usePickedStylistBusy(salon?.id, pickedId, dateKey(new Date()), isBookingFlowOpen);

  const { slots: daySlots, reason: daySlotsReason } = useMemo(() => {
    if (!salon || !selectedDay) return { slots: [], reason: 'Loading…' };
    return getDaySlots({
      salon,
      staffList,
      durationMinutes,
      category: cartCategories[0] || null,
      bookings: state.bookings,
      holds: state.holds,
      dateObj: selectedDay.date,
      excludeHoldId: bookingSlot.holdId,
      pickedStaff: pickedForDay
    });
  }, [salon, staffList, durationMinutes, cartCategories, state.bookings, state.holds, selectedDay, bookingSlot.holdId, pickedForDay]);

  const instantAvailability = useMemo(() => {
    if (!salon) return { state: 'unavailable', label: 'Unavailable', slot: null };
    return getInstantAvailability({ salon, staffList, durationMinutes, category: cartCategories[0] || null, bookings: state.bookings, holds: state.holds, pickedStaff: pickedForToday });
  }, [salon, staffList, durationMinutes, cartCategories, state.bookings, state.holds, pickedForToday]);

  // Re-opening the flow starts at step 1 (web did this in an effect).
  const [prevOpen, setPrevOpen] = useState(isBookingFlowOpen);
  if (isBookingFlowOpen !== prevOpen) {
    setPrevOpen(isBookingFlowOpen);
    if (isBookingFlowOpen) setCurrentStep(1);
  }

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

  if (!isBookingFlowOpen || !salon) return null;

  const handleClose = () => setIsBookingFlowOpen(false);

  const handleNextFromCart = () => {
    if (cartItems.length === 0) {
      showToast('Your cart is empty. Add services first.');
      return;
    }
    setCurrentStep(2);
  };

  const handleConfirmSlotAndNext = async () => {
    setIsHoldingSlot(true);
    try {
      if (bookingType === 'Instant') {
        if (instantAvailability.state === 'unavailable' || !instantAvailability.slot) {
          showToast('Instant booking is not available right now. Please choose a scheduled slot.');
          setIsHoldingSlot(false);
          return;
        }
        if (bookingSlot.holdId) await releaseHold(bookingSlot.holdId);
        const hold = await acquireHold({
          salonId: salon.id,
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
        showToast('Instant slot locked for 15 mins!');
      } else {
        if (!selectedSlot) {
          showToast('Please select a timeslot first.');
          setIsHoldingSlot(false);
          return;
        }
        if (bookingSlot.holdId) await releaseHold(bookingSlot.holdId);
        const hold = await acquireHold({
          salonId: salon.id,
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
        showToast(`Slot locked for 15 mins — ${selectedDay.label}, ${selectedSlot.time}`);
      }
      setCurrentStep(hasUpsell ? 3 : 4);
    } catch {
      showToast('Could not hold slot. Please pick another timeslot.');
    } finally {
      setIsHoldingSlot(false);
    }
  };

  const handleProductSelect = (brandName) => setPreferredProduct(preferredProduct === brandName ? null : brandName);
  const handleProceedToCheckout = () => {
    setIsBookingFlowOpen(false);
    go('/customer/checkout');
  };

  const stepTitles = [
    { num: 1, label: 'Cart' },
    { num: 2, label: 'Slot & Date' },
    ...(hasUpsell ? [{ num: 3, label: 'Treatment Option' }] : []),
    { num: 4, label: 'Summary' }
  ];
  const isInstant = bookingType === 'Instant';
  const unavailable = instantAvailability.state === 'unavailable';
  const slotNextDisabled = isHoldingSlot || (isInstant ? unavailable : !selectedSlot);

  return (
    <BottomSheet visible onClose={handleClose} maxHeightPct={0.9} style={{ paddingBottom: 0 }}>
      <View style={s.sheet}>
        {/* Header */}
        <View style={s.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              {currentStep > 1 && (
                <Press
                  onPress={() => (currentStep === 4 && !hasUpsell ? setCurrentStep(2) : setCurrentStep((p) => Math.max(1, p - 1)))}
                  style={{ padding: 4 }}
                  accessibilityLabel="Back"
                >
                  <ChevronLeft size={16} color={stone[600]} />
                </Press>
              )}
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ fontWeight: '700', color: stone[900], fontSize: 14 }}>Service Booking Flow</Text>
                  <Text style={s.stepPill}>
                    Step {currentStep === 4 && !hasUpsell ? 3 : currentStep} of {hasUpsell ? 4 : 3}
                  </Text>
                </View>
                <Text style={{ fontSize: 10.5, color: stone[500] }}>{salon.name}</Text>
              </View>
            </View>
            <Press onPress={handleClose} style={{ padding: 6 }} accessibilityLabel="Close">
              <X size={16} color={stone[400]} />
            </Press>
          </View>
          <View style={{ flexDirection: 'row', gap: 4, paddingTop: 4 }}>
            {stepTitles.map((step) => {
              const isActive = step.num === currentStep;
              const isPast = step.num < currentStep;
              return (
                <View key={step.num} style={{ flex: 1, alignItems: 'center' }}>
                  <View style={{ height: 6, width: '100%', borderRadius: 3, backgroundColor: isPast ? emerald[500] : isActive ? brand.maroon : stone[200] }} />
                  <Text numberOfLines={1} style={{ fontSize: 9, marginTop: 4, fontWeight: '700', color: isActive ? brand.maroon : isPast ? emerald[700] : stone[400] }}>
                    {step.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, gap: 12 }} keyboardShouldPersistTaps="handled">
          {currentStep === 1 &&
            (cartItems.length === 0 ? (
              <View style={[s.card, { alignItems: 'center', paddingVertical: 32 }]}>
                <ShoppingBag size={40} color={stone[300]} style={{ marginBottom: 8 }} />
                <Text style={{ fontWeight: '700', color: stone[800], fontSize: 12 }}>Your cart is empty</Text>
                <Text style={{ fontSize: 10.5, color: stone[500], marginTop: 4 }}>Please add services to start your booking.</Text>
              </View>
            ) : (
              <>
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={s.upper}>Selected Treatments ({cartItems.length})</Text>
                    <Text style={{ fontSize: 10, color: stone[400] }}>Total duration: ~{durationMinutes} mins</Text>
                  </View>
                  {cartItems.flatMap((item) =>
                    Array.from({ length: item.quantity || 1 }).map((_, idx) => (
                      <View key={`${item.id}-${idx}`} style={[s.itemCard]}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: stone[900], lineHeight: 16 }}>{item.name || item.title}</Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                              <Clock size={12} color={stone[400]} />
                              <Text style={{ fontSize: 10.5, color: stone[500] }}>{formatDuration(item.duration)}</Text>
                            </View>
                            <Text style={{ fontSize: 10.5, color: stone[500] }}>•</Text>
                            <Text style={{ fontSize: 10.5, color: purple[900], fontWeight: '600' }}>{item.category || 'Service'}</Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 6 }}>
                            <Text style={{ fontSize: 12, fontWeight: '800', color: stone[900] }}>₹{item.price}</Text>
                            {Number(item.originalPrice) > Number(item.price) && <Text style={s.strike}>₹{item.originalPrice}</Text>}
                          </View>
                        </View>
                        <Press onPress={() => removeFromCart(item.id)} style={{ padding: 6 }} accessibilityLabel="Remove service">
                          <Trash2 size={14} color={stone[400]} />
                        </Press>
                      </View>
                    ))
                  )}
                </View>

                <View style={[s.itemCard, { flexDirection: 'column', alignItems: 'stretch' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                    <Tag size={14} color={brand.maroon} />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>Coupons & Offers</Text>
                  </View>
                  {appliedCoupon ? (
                    <View style={s.applied}>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: emerald[800], textTransform: 'uppercase' }}>{appliedCoupon.code}</Text>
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
                        style={s.input}
                      />
                      <Press onPress={() => couponInput && applyCoupon(couponInput)} style={s.applyBtn}>
                        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>Apply</Text>
                      </Press>
                    </View>
                  )}
                </View>

                <View style={[s.itemCard, { flexDirection: 'column', alignItems: 'stretch', gap: 6 }]}>
                  <View style={s.row}>
                    <Text style={s.bill}>Subtotal ({cartItems.length} items)</Text>
                    <Text style={s.bill}>₹{cartSummary.subtotal}</Text>
                  </View>
                  {cartSummary.discount > 0 && (
                    <View style={s.row}>
                      <Text style={[s.bill, s.green]}>Discount Savings</Text>
                      <Text style={[s.bill, s.green]}>-₹{cartSummary.discount}</Text>
                    </View>
                  )}
                  <View style={[s.row, { borderTopWidth: 1, borderTopColor: stone[100], paddingTop: 6 }]}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: stone[900] }}>Total Payable</Text>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: brand.maroon }}>₹{cartSummary.finalAmount}</Text>
                  </View>
                </View>
              </>
            ))}

          {currentStep === 2 && (
            <>
              <View style={s.toggle}>
                <Press scale={0.98} onPress={() => setBookingType('Scheduled')} style={[s.toggleBtn, !isInstant && { backgroundColor: '#fff' }]}>
                  <Calendar size={14} color={!isInstant ? stone[900] : stone[600]} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: !isInstant ? stone[900] : stone[600] }}>Scheduled Slot</Text>
                </Press>
                <Press
                  scale={0.98}
                  disabled={!salon.hasInstantBooking}
                  onPress={() => setBookingType('Instant')}
                  style={[s.toggleBtn, isInstant && { backgroundColor: brand.maroon }, !salon.hasInstantBooking && { opacity: 0.4 }]}
                >
                  <Zap size={14} color={amber[400]} fill={amber[400]} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: isInstant ? '#fff' : stone[600] }}>Instant / Now</Text>
                </Press>
              </View>

              {isInstant ? (
                <View style={[s.instant, unavailable ? { backgroundColor: stone[100], borderColor: stone[200] } : { backgroundColor: 'rgba(255,251,235,0.9)', borderColor: amber[200] }]}>
                  <View style={[s.instantIcon, { backgroundColor: unavailable ? stone[200] : amber[100] }]}>
                    <Zap size={20} color={unavailable ? stone[500] : amber[700]} fill={unavailable ? stone[500] : amber[700]} />
                  </View>
                  <Text style={{ fontWeight: '700', fontSize: 12, color: unavailable ? stone[700] : amber[950] }}>
                    {unavailable ? 'Instant Booking Unavailable' : 'Express Immediate Seat'}
                  </Text>
                  <Text style={{ fontSize: 10.5, lineHeight: 16, maxWidth: 280, textAlign: 'center', color: unavailable ? stone[500] : amber[800] }}>{instantAvailability.label}</Text>
                </View>
              ) : (
                <View style={[s.itemCard, { flexDirection: 'column', alignItems: 'stretch', gap: 12, padding: 14, borderRadius: 16 }]}>
                  <View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <Text style={s.label}>Select Date</Text>
                      <Text style={{ fontSize: 10, color: brand.maroon, fontWeight: '700' }}>14 Days Window</Text>
                    </View>
                    <View style={s.grid}>
                      {days.slice(0, 8).map((d) => {
                        const active = selectedDayKey === d.key;
                        return (
                          <Press key={d.key} onPress={() => setSelectedDayKey(d.key)} style={[s.day, active && { borderColor: brand.maroon, backgroundColor: 'rgba(255,241,242,0.5)' }]}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: active ? brand.maroon : stone[700] }}>{d.label}</Text>
                            <Text style={{ fontSize: 9.5, color: stone[400] }}>{d.sub}</Text>
                          </Press>
                        );
                      })}
                    </View>
                  </View>
                  <View>
                    <Text style={[s.label, { marginBottom: 6 }]}>Select Start Time</Text>
                    <Text style={{ fontSize: 10, color: stone[500], marginBottom: 6 }}>Pick up to 3 times (1st = your preferred). The salon confirms one within 15 mins.</Text>
                    {daySlots.length === 0 ? (
                      <View style={s.empty}>
                        <AlertCircle size={16} color={stone[500]} style={{ marginTop: 2 }} />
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
                                  ? { borderColor: stone[100], backgroundColor: stone[50], opacity: 0.6 }
                                  : first
                                  ? { borderColor: brand.maroon, backgroundColor: brand.maroon }
                                  : n > 1
                                  ? { borderColor: brand.maroon, backgroundColor: rose[50] }
                                  : null
                              ]}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                {first && <CheckCircle2 size={12} color="#fff" />}
                                <Text style={{ fontSize: 11, fontWeight: n ? '700' : '500', color: fg }}>{slot.time}</Text>
                              </View>
                              {n > 0 && <Text style={{ fontSize: 8, textTransform: 'uppercase', letterSpacing: 0.4, fontWeight: '800', color: fg }}>{CHOICE[n]}</Text>}
                              {!slot.available && <Text style={{ fontSize: 8.5, fontWeight: '700', color: rose[500], textTransform: 'uppercase' }}>Booked</Text>}
                            </Press>
                          );
                        })}
                      </View>
                    )}
                  </View>
                </View>
              )}
            </>
          )}

          {currentStep === 3 && hasUpsell && (
            <>
              <View style={[s.card, { borderWidth: 2, borderColor: 'rgba(233,213,255,0.8)', padding: 14, gap: 6 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={s.customizer}>
                    <Sparkles size={10} color={amber[600]} fill={amber[600]} />
                    <Text style={{ fontSize: 8.5, fontWeight: '800', color: amber[900], textTransform: 'uppercase', letterSpacing: 0.4 }}>Treatment Customizer</Text>
                  </View>
                  <Text style={{ fontSize: 8.5, backgroundColor: purple[100], color: brand.maroon, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' }}>
                    In-Salon Service Upgrade
                  </Text>
                </View>
                <Text style={{ fontSize: 12, fontWeight: '800', color: stone[900] }}>
                  Step 3: Customise {cartCategories[0] ? `${cartCategories[0]} Service` : 'Treatment Service'}
                </Text>
                <Text style={{ fontSize: 10.5, color: stone[500], lineHeight: 14 }}>
                  Select your preferred treatment formulation. Your salon specialist will tailor your session with this certified treatment ritual.
                </Text>
              </View>

              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 }}>
                  <Text style={s.upper}>Suggested Formulations ({productRecommendations.length})</Text>
                  {preferredProduct ? (
                    <Press onPress={() => setPreferredProduct(null)}>
                      <Text style={{ fontSize: 10, color: rose[600], fontWeight: '700' }}>Reset Selection</Text>
                    </Press>
                  ) : null}
                </View>
                {productRecommendations.map((prod) => {
                  const isSelected = preferredProduct === prod.brand;
                  return (
                    <Press
                      key={prod.id}
                      scale={0.99}
                      onPress={() => handleProductSelect(prod.brand)}
                      style={[s.prod, isSelected ? [{ borderColor: brand.maroon, borderWidth: 2 }, shadow.md] : null]}
                    >
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: stone[900] }}>{prod.brand}</Text>
                          <LinearGradient colors={twGradient(prod.accentColor)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 9999, paddingHorizontal: 6 }}>
                            <Text style={{ fontSize: 8.5, fontWeight: '800', color: '#fff' }}>{prod.badge}</Text>
                          </LinearGradient>
                        </View>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: stone[700], marginTop: 2, lineHeight: 14 }}>{prod.tagline}</Text>
                        <Text style={{ fontSize: 10, color: stone[500], marginTop: 2, lineHeight: 13 }}>{prod.description}</Text>
                      </View>
                      {isSelected ? (
                        <View style={s.selectedBtn}>
                          <Check size={12} color="#fff" strokeWidth={3} />
                          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 9.5, letterSpacing: 0.5 }}>SELECTED</Text>
                        </View>
                      ) : (
                        <View style={s.selectBtn}>
                          <Text style={{ color: brand.maroon, fontWeight: '700', fontSize: 10 }}>+ Select</Text>
                        </View>
                      )}
                    </Press>
                  );
                })}
              </View>

              <View style={{ padding: 10, backgroundColor: 'rgba(245,245,244,0.8)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(231,229,228,0.7)' }}>
                <Text style={{ fontSize: 10, color: stone[500], fontWeight: '500', textAlign: 'center' }}>
                  This selection is optional. You can also customize your product kit at the salon chair.
                </Text>
              </View>
            </>
          )}

          {currentStep === 4 && (
            <>
              <View style={[s.card, { padding: 14, gap: 10 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: stone[100], paddingBottom: 8 }}>
                  <Text style={[s.upper, { color: stone[400] }]}>Appointment Summary</Text>
                  <Text
                    style={{
                      fontSize: 9,
                      fontWeight: '700',
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                      borderRadius: 9999,
                      overflow: 'hidden',
                      backgroundColor: bookingSlot.type === 'Instant' ? amber[100] : rose[100],
                      color: bookingSlot.type === 'Instant' ? amber[900] : brand.maroon
                    }}
                  >
                    {bookingSlot.type === 'Instant' ? 'Express Instant' : 'Scheduled Slot'}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                  <View style={{ padding: 8, backgroundColor: purple[50], borderRadius: 12 }}>
                    {bookingSlot.type === 'Instant' ? <Zap size={16} color={brand.maroon} fill={amber[500]} /> : <Calendar size={16} color={brand.maroon} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>
                      {bookingSlot.type === 'Instant' ? `Today (${bookingSlot.time})` : `${bookingSlot.date} at ${bookingSlot.time}`}
                    </Text>
                    {bookingSlot.type !== 'Instant' && bookingSlot.altTimes?.length > 0 && (
                      <Text style={{ fontSize: 10.5, color: stone[600], marginTop: 2 }}>
                        Also OK: <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[600] }}>{bookingSlot.altTimes.join(', ')}</Text>
                      </Text>
                    )}
                    <Text style={{ fontSize: 10.5, color: stone[500], marginTop: 2 }}>{salon.address}</Text>
                  </View>
                </View>
                {preferredProduct ? (
                  <View style={s.kit}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                      <Sparkles size={14} color={brand.maroon} />
                      <Text style={{ fontSize: 11, fontWeight: '700', color: purple[950] }}>
                        Kit Preference: <Text style={{ fontSize: 11, fontWeight: '700', color: brand.maroon }}>{preferredProduct}</Text>
                      </Text>
                    </View>
                    <Text style={{ fontSize: 9, backgroundColor: '#fff', color: brand.maroon, fontWeight: '700', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' }}>Included</Text>
                  </View>
                ) : null}
              </View>

              <View style={[s.card, { padding: 14, gap: 8 }]}>
                <Text style={[s.upper, { color: stone[400] }]}>Services ({cartItems.length})</Text>
                <View>
                  {cartItems.flatMap((item) =>
                    Array.from({ length: item.quantity || 1 }).map((_, idx) => (
                      <View key={`${item.id}-${idx}`} style={{ paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: idx || item !== cartItems[0] ? 1 : 0, borderTopColor: stone[100] }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontWeight: '700', color: stone[900], fontSize: 12 }}>{item.name || item.title}</Text>
                          <Text style={{ fontSize: 10, color: stone[500] }}>{formatDuration(item.duration)}</Text>
                        </View>
                        <Text style={{ fontWeight: '800', color: stone[900], fontSize: 12 }}>₹{item.price}</Text>
                      </View>
                    ))
                  )}
                </View>
              </View>

              <View style={[s.card, { padding: 14, gap: 6 }]}>
                <Text style={{ fontWeight: '700', color: stone[800], fontSize: 12 }}>Price Breakdown</Text>
                <View style={s.row}>
                  <Text style={s.bill}>Item Total</Text>
                  <Text style={s.bill}>₹{cartSummary.subtotal}</Text>
                </View>
                {cartSummary.discount > 0 && (
                  <View style={s.row}>
                    <Text style={[s.bill, s.green, { fontWeight: '700' }]}>Coupon Applied ({appliedCoupon?.code})</Text>
                    <Text style={[s.bill, s.green, { fontWeight: '700' }]}>-₹{cartSummary.discount}</Text>
                  </View>
                )}
                <View style={s.row}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={s.bill}>Safety Kit & Sanitation</Text>
                    <ShieldCheck size={12} color={emerald[600]} />
                  </View>
                  <Text style={{ fontSize: 11, color: emerald[600], fontWeight: '700' }}>FREE</Text>
                </View>
                <View style={[s.row, { borderTopWidth: 1, borderTopColor: stone[100], paddingTop: 6 }]}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: stone[900] }}>Total Amount Payable</Text>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: brand.maroon }}>₹{cartSummary.finalAmount}</Text>
                </View>
              </View>
            </>
          )}
        </ScrollView>

        {/* Footer */}
        <View style={[s.footer, { paddingBottom: Math.max(14, insets.bottom) }]}>
          {currentStep === 1 && (
            <View style={s.footRow}>
              <View>
                <Text style={{ fontSize: 10, color: stone[400] }}>Total</Text>
                <Text style={{ fontSize: 14, fontWeight: '800', color: stone[900] }}>₹{cartSummary.finalAmount}</Text>
              </View>
              <Press disabled={cartItems.length === 0} onPress={handleNextFromCart} scale={0.985} style={[s.primary, { maxWidth: 260 }, cartItems.length === 0 && { opacity: 0.5 }]}>
                <Text style={s.primaryText}>Select Date & Slot</Text>
                <ChevronRight size={14} color="#fff" />
              </Press>
            </View>
          )}
          {currentStep === 2 && (
            <View style={s.footRow}>
              <Press onPress={() => setCurrentStep(1)} style={s.back}>
                <Text style={s.backText}>Back</Text>
              </Press>
              <Press disabled={slotNextDisabled} onPress={handleConfirmSlotAndNext} scale={0.985} style={[s.primary, slotNextDisabled && { opacity: 0.5 }]}>
                {isHoldingSlot ? (
                  <>
                    <ActivityIndicator size="small" color="#fff" />
                    <Text style={s.primaryText}>Locking Slot...</Text>
                  </>
                ) : (
                  <>
                    <Text style={s.primaryText}>{hasUpsell ? 'Customize Treatment' : 'Review Summary'}</Text>
                    <ChevronRight size={14} color="#fff" />
                  </>
                )}
              </Press>
            </View>
          )}
          {currentStep === 3 && hasUpsell && (
            <View style={[s.footRow, { gap: 10 }]}>
              <Press onPress={() => setCurrentStep(2)} style={s.back}>
                <Text style={s.backText}>Back</Text>
              </Press>
              <Press onPress={() => setCurrentStep(4)} style={[s.back, { borderColor: purple[200], backgroundColor: purple[50] }]}>
                <Text style={[s.backText, { color: brand.maroon }]}>Skip</Text>
              </Press>
              <Press onPress={() => setCurrentStep(4)} scale={0.985} style={s.primary}>
                <Text numberOfLines={1} style={s.primaryText}>{preferredProduct ? `Confirm ${preferredProduct}` : 'Proceed to Summary'}</Text>
                <ChevronRight size={14} color="#fff" />
              </Press>
            </View>
          )}
          {currentStep === 4 && (
            <View style={s.footRow}>
              <Press onPress={() => setCurrentStep(hasUpsell ? 3 : 2)} style={s.back}>
                <Text style={s.backText}>Back</Text>
              </Press>
              <Press onPress={handleProceedToCheckout} scale={0.985} style={[s.primary, { paddingVertical: 12 }]}>
                <ShieldCheck size={16} color="#fff" />
                <Text style={s.primaryText}>Proceed to Payment (₹{cartSummary.finalAmount})</Text>
              </Press>
            </View>
          )}
        </View>
      </View>
    </BottomSheet>
  );
};

const s = StyleSheet.create({
  sheet: { backgroundColor: '#faf9f6', borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden', borderTopWidth: 1, borderColor: 'rgba(214,211,209,0.8)', flexShrink: 1 },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, backgroundColor: 'rgba(255,255,255,0.95)', borderBottomWidth: 1, borderBottomColor: 'rgba(231,229,228,0.8)' },
  stepPill: { fontSize: 10, backgroundColor: purple[100], color: brand.maroon, fontWeight: '800', paddingHorizontal: 6, borderRadius: 9999, overflow: 'hidden' },
  card: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: purple[100] },
  itemCard: { backgroundColor: '#fff', borderWidth: 1, borderColor: purple[100], borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  upper: { fontSize: 10.5, fontWeight: '700', color: stone[500], textTransform: 'uppercase', letterSpacing: 0.5 },
  strike: { fontSize: 10, color: stone[400], textDecorationLine: 'line-through' },
  applied: { backgroundColor: emerald[50], borderWidth: 1, borderColor: emerald[200], borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  appliedPill: { fontSize: 9, backgroundColor: emerald[200], color: emerald[900], paddingHorizontal: 6, borderRadius: 9999, fontWeight: '700', overflow: 'hidden' },
  input: { flex: 1, backgroundColor: stone[100], color: stone[800], fontSize: 12, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: stone[200], fontWeight: '600' },
  applyBtn: { backgroundColor: stone[900], paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bill: { fontSize: 11, color: stone[600] },
  green: { color: emerald[600] },
  toggle: { flexDirection: 'row', gap: 6, backgroundColor: pillBg, borderWidth: 1, borderColor: 'rgba(233,213,255,0.5)', padding: 4, borderRadius: 12 },
  toggleBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 7, borderRadius: 8 },
  instant: { borderRadius: 16, padding: 16, alignItems: 'center', gap: 8, borderWidth: 1 },
  instantIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 10.5, fontWeight: '700', color: stone[600], textTransform: 'uppercase', letterSpacing: 0.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: { width: '23.4%', paddingVertical: 6, paddingHorizontal: 4, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: stone[200], backgroundColor: '#fff' },
  slot: { width: '31.7%', paddingVertical: 6, paddingHorizontal: 4, borderRadius: 8, alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1, borderColor: stone[200], backgroundColor: '#fff' },
  empty: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: stone[100], borderWidth: 1, borderColor: stone[200], borderRadius: 12, padding: 12 },
  customizer: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: amber[100], borderWidth: 1, borderColor: amber[300], paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999 },
  prod: { padding: 12, borderRadius: 16, borderWidth: 1, borderColor: stone[200], backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  selectedBtn: { backgroundColor: brand.maroon, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  selectBtn: { backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(233,213,255,0.8)' },
  kit: { padding: 8, backgroundColor: 'rgba(250,245,255,0.7)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(233,213,255,0.6)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footer: { paddingHorizontal: 14, paddingTop: 14, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: stone[200] },
  footRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  primary: { flex: 1, paddingVertical: 10, backgroundColor: brand.maroon, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  back: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: stone[300] },
  backText: { color: stone[700], fontWeight: '700', fontSize: 12 }
});

export default BookingFlowModal;
