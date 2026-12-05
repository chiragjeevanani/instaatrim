// Port of web components/EliteModal.jsx — Elite plans; "Pay Online" runs Razorpay (test mode) in a WebView.
import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { X, Sparkles, Check, Crown } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { api } from '../shared/services/api';
import { CenterModal } from './ui/Overlay';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { RazorpayCheckout } from './RazorpayCheckout';
import { stone, amber, emerald } from '../theme';

export const EliteModal = () => {
  const { isEliteModalOpen, setIsEliteModalOpen, user, showToast, fetchMyProfile } = useCustomer();
  const [config, setConfig] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedPlanIndex, setSelectedPlanIndex] = useState(0);
  const [rzpOptions, setRzpOptions] = useState(null);

  useEffect(() => {
    if (isEliteModalOpen) {
      api.campaigns
        .elite()
        .then((data) => data && setConfig(data))
        .catch(() => {});
    }
  }, [isEliteModalOpen]);

  if (!isEliteModalOpen) return null;

  const benefits = config?.benefits || [];
  const plans = config?.plans?.length > 0 ? config.plans : [{ planName: 'Annual', durationMonths: 12, price: 299, originalPrice: 999 }];
  const selectedPlan = plans[selectedPlanIndex] || plans[0];
  const price = selectedPlan.price;
  const close = () => !isProcessing && setIsEliteModalOpen(false);

  const confirmMembership = async () => {
    if (!user || !user.id) {
      showToast('Please login to purchase membership');
      return;
    }
    try {
      await api.customers.activateElite(user.id);
      showToast('You are now an DrimStyle Elite Club Member! 🎉');
      if (fetchMyProfile) await fetchMyProfile();
      setIsEliteModalOpen(false);
    } catch {
      showToast('Error confirming membership');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleJoinRazorpay = async () => {
    if (!user || !user.id) {
      showToast('Please login to purchase membership');
      return;
    }
    setIsProcessing(true);
    try {
      const order = await api.payments.createOrder(price);
      setRzpOptions({
        amount: order.amount,
        currency: order.currency,
        description: 'Elite Membership',
        order_id: order.id,
        prefill: { name: user.name || 'Customer', contact: user.phone || '' },
        theme: { color: '#fbbf24' }
      });
    } catch (err) {
      showToast(err?.message || 'Failed to start payment');
      setIsProcessing(false);
    }
  };

  const onPaid = async (response) => {
    setRzpOptions(null);
    try {
      await api.payments.verify(response);
      confirmMembership();
    } catch {
      showToast('Payment verification failed. Please contact support.');
      setIsProcessing(false);
    }
  };

  return (
    <>
      <CenterModal visible onClose={close} backdrop="rgba(0,0,0,0.7)" maxWidth={380} dismissable={!isProcessing}>
        <LinearGradient colors={[stone[900], '#000']} style={{ borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: 'rgba(251,191,36,0.3)', overflow: 'hidden' }}>
          <Press onPress={close} style={{ position: 'absolute', top: 12, right: 12, padding: 4, zIndex: 2 }} accessibilityLabel="Close">
            <X size={16} color={stone[400]} />
          </Press>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: amber[400], alignItems: 'center', justifyContent: 'center' }}>
              <Crown size={20} color={stone[950]} />
            </View>
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ fontFamily: 'serif', fontSize: 18, fontWeight: '700', color: amber[300], letterSpacing: 0.9 }}>ELITE</Text>
                <Text style={{ fontSize: 9, backgroundColor: 'rgba(251,191,36,0.2)', color: amber[300], fontWeight: '700', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 9999, borderWidth: 1, borderColor: 'rgba(251,191,36,0.4)', textTransform: 'uppercase', overflow: 'hidden' }}>
                  VIP Club
                </Text>
              </View>
              <Text style={{ fontSize: 10.5, color: stone[300], marginTop: 2 }}>Luxury perks & guaranteed savings</Text>
            </View>
          </View>

          <View style={{ gap: 6, paddingTop: 4 }}>
            {benefits.map((b, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: 'rgba(251,191,36,0.2)', alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
                  <Check size={10} color={amber[300]} strokeWidth={2.5} />
                </View>
                <Text style={{ fontSize: 11, color: stone[200], flex: 1, lineHeight: 14 }}>{b}</Text>
              </View>
            ))}
          </View>

          <View style={{ gap: 8, marginTop: 8 }}>
            {plans.map((plan, idx) => {
              const isSelected = selectedPlanIndex === idx;
              const discountPercent = Math.round(((plan.originalPrice - plan.price) / plan.originalPrice) * 100);
              return (
                <Press
                  key={idx}
                  scale={0.99}
                  onPress={() => setSelectedPlanIndex(idx)}
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    borderWidth: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: isSelected ? 'rgba(251,191,36,0.1)' : 'rgba(255,255,255,0.05)',
                    borderColor: isSelected ? amber[400] : stone[700]
                  }}
                >
                  <View>
                    <Text style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: '700', color: isSelected ? amber[400] : stone[300] }}>{plan.planName} Membership</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 2 }}>
                      <Text style={{ fontSize: 16, fontWeight: '800', color: '#fff' }}>₹{plan.price}</Text>
                      {plan.originalPrice > plan.price && (
                        <>
                          <Text style={{ fontSize: 10, color: stone[400], textDecorationLine: 'line-through' }}>₹{plan.originalPrice}</Text>
                          <Text style={{ fontSize: 9.5, fontWeight: '700', color: emerald[400] }}>{discountPercent}% OFF</Text>
                        </>
                      )}
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 10, color: stone[300], fontWeight: '500' }}>{plan.durationMonths} Months</Text>
                    <View style={{ width: 16, height: 16, borderRadius: 8, marginTop: 4, alignItems: 'center', justifyContent: 'center', borderWidth: 1, backgroundColor: isSelected ? amber[400] : 'transparent', borderColor: isSelected ? amber[400] : stone[500] }}>
                      {isSelected && <Check size={12} color={stone[900]} strokeWidth={3} />}
                    </View>
                  </View>
                </Press>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <View style={{ flex: 1, backgroundColor: stone[900], paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: stone[800], flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, opacity: 0.5 }}>
              <Check size={16} color={stone[500]} />
              <Text style={{ color: stone[500], fontWeight: '700', fontSize: 12 }}>Pay via COD</Text>
            </View>
            <Press disabled={isProcessing} onPress={handleJoinRazorpay} scale={0.985} style={{ flex: 1, opacity: isProcessing ? 0.5 : 1 }}>
              <LinearGradient colors={[amber[400], amber[300]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ paddingVertical: 10, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                {isProcessing ? (
                  <Text style={{ color: stone[950], fontWeight: '700', fontSize: 12 }}>Processing...</Text>
                ) : (
                  <>
                    <Sparkles size={14} color={stone[950]} />
                    <Text style={{ color: stone[950], fontWeight: '700', fontSize: 12 }}>Pay Online</Text>
                  </>
                )}
              </LinearGradient>
            </Press>
          </View>
        </LinearGradient>
      </CenterModal>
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
          setIsProcessing(false);
          showToast('Payment failed: ' + (err?.description || 'Please try again'));
        }}
      />
    </>
  );
};

export default EliteModal;
