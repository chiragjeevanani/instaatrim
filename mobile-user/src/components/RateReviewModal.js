// Port of web components/RateReviewModal.jsx — 1–5 stars + structured feedback.
import React, { useState } from 'react';
import { View, ScrollView } from 'react-native';
import { X, Star, Sparkles, Check } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { CenterModal } from './ui/Overlay';
import { Text, TextInput } from './ui/Text';
import { Press } from './ui/Press';
import { brand, stone, amber } from '../theme';

const RATING_TEXT = { 5: 'Outstanding Experience!', 4: 'Very Good Service', 3: 'Average Experience', 2: 'Below Expectations', 1: 'Poor Experience' };

const Choice = ({ label, options, value, onChange, cols }) => (
  <View style={{ gap: 6 }}>
    <Text style={{ color: stone[700], fontWeight: '600', fontSize: 11 }}>{label}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {options.map((opt) => {
        const active = value === opt;
        return (
          <Press
            key={opt}
            onPress={() => onChange(opt)}
            style={{
              width: cols === 4 ? '23.5%' : '31.8%',
              paddingVertical: 6,
              paddingHorizontal: 4,
              borderRadius: 12,
              borderWidth: 1,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: active ? brand.maroon : '#fff',
              borderColor: active ? brand.maroon : stone[200]
            }}
          >
            <Text style={{ fontSize: options.length === 3 && opt.length > 12 ? 10 : 10.5, fontWeight: '600', textAlign: 'center', color: active ? '#fff' : stone[600] }}>{opt}</Text>
          </Press>
        );
      })}
    </View>
  </View>
);

export const RateReviewModal = ({ isOpen, onClose, booking }) => {
  const { rateBooking } = useCustomer();
  const [rating, setRating] = useState(5);
  const [serviceQuality, setServiceQuality] = useState('Excellent');
  const [waitingTime, setWaitingTime] = useState('As Expected');
  const [valueForMoney, setValueForMoney] = useState('Good');
  const [bookingExperience, setBookingExperience] = useState('Easy');
  const [wouldRecommend, setWouldRecommend] = useState('Yes');
  const [suggestions, setSuggestions] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !booking) return null;

  const handleSubmit = async () => {
    setIsSubmitting(true);
    const serviceName = booking.services?.[0]?.name || 'Salon Treatment';
    const fullReviewSummary = suggestions.trim() || `Quality: ${serviceQuality}, Value: ${valueForMoney}`;
    await rateBooking(booking.id, rating, fullReviewSummary, booking.salonId, serviceName, {
      serviceQuality,
      waitingTime,
      valueForMoney,
      bookingExperience,
      wouldRecommend,
      suggestions: suggestions.trim()
    });
    setIsSubmitting(false);
    onClose();
  };

  return (
    <CenterModal visible onClose={onClose} backdrop="rgba(0,0,0,0.65)" maxWidth={440} padding={12}>
      <View style={{ backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(231,229,228,0.8)', maxHeight: '90%', overflow: 'hidden' }}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: stone[100], paddingBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: amber[100], alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={16} color={amber[600]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: stone[900], fontSize: 14 }}>Customer Feedback</Text>
                <Text numberOfLines={1} style={{ fontSize: 11, color: stone[500] }}>{booking.salonName}</Text>
              </View>
            </View>
            <Press onPress={onClose} style={{ padding: 6 }} accessibilityLabel="Close">
              <X size={16} color={stone[400]} />
            </Press>
          </View>

          <View style={{ backgroundColor: 'rgba(250,250,249,0.8)', padding: 12, borderRadius: 16, borderWidth: 1, borderColor: stone[100], alignItems: 'center', gap: 6 }}>
            <Text style={{ color: stone[800], fontWeight: '700', fontSize: 12 }}>⭐ Overall Experience: Rate 1–5 stars</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Press key={star} onPress={() => setRating(star)} style={{ padding: 4 }} accessibilityLabel={`${star} star${star > 1 ? 's' : ''}`}>
                  <Star size={28} color={rating >= star ? amber[400] : stone[200]} fill={rating >= star ? amber[400] : 'transparent'} />
                </Press>
              ))}
            </View>
            <Text style={{ fontSize: 10.5, fontWeight: '600', color: amber[700] }}>{RATING_TEXT[rating]}</Text>
          </View>

          <Choice label="Salon Service Quality" options={['Excellent', 'Good', 'Average', 'Poor']} value={serviceQuality} onChange={setServiceQuality} cols={4} />
          <Choice label="Waiting Time" options={['As Expected', 'Less Than Expected', 'More Than Expected']} value={waitingTime} onChange={setWaitingTime} cols={3} />
          <Choice label="Value for Money" options={['Excellent', 'Good', 'Average', 'Poor']} value={valueForMoney} onChange={setValueForMoney} cols={4} />
          <Choice label="Booking Experience" options={['Easy', 'Average', 'Difficult']} value={bookingExperience} onChange={setBookingExperience} cols={3} />
          <Choice label="Would You Recommend DrimStyle?" options={['Yes', 'Maybe', 'No']} value={wouldRecommend} onChange={setWouldRecommend} cols={3} />

          <View style={{ gap: 6 }}>
            <Text style={{ color: stone[700], fontWeight: '600', fontSize: 11 }}>Suggestions (Optional)</Text>
            <TextInput
              multiline
              numberOfLines={2}
              placeholder="Share any comments or suggestions to improve service..."
              value={suggestions}
              onChangeText={setSuggestions}
              textAlignVertical="top"
              style={{ minHeight: 56, fontSize: 12, padding: 10, backgroundColor: stone[50], borderWidth: 1, borderColor: stone[200], borderRadius: 12 }}
            />
          </View>

          <Press
            onPress={handleSubmit}
            disabled={isSubmitting}
            scale={0.985}
            style={{ width: '100%', paddingVertical: 11, backgroundColor: brand.maroon, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: isSubmitting ? 0.5 : 1 }}
          >
            <Check size={16} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>{isSubmitting ? 'Submitting Feedback...' : 'Submit Feedback'}</Text>
          </Press>
        </ScrollView>
      </View>
    </CenterModal>
  );
};

export default RateReviewModal;
