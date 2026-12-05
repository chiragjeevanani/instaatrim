// Port of web components/AdOfferModal.jsx — sponsored offer details sheet.
import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import { X, Sparkles, Check, Copy, ArrowRight, ShieldCheck } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { BottomSheet } from './ui/Overlay';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { Img } from './ui/Img';
import { go } from '../lib/nav';
import { brand, stone, amber, purple, emerald } from '../theme';

export const AdOfferModal = ({ ad, isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);
  const { applyCoupon, showToast, currentLocation } = useCustomer();
  if (!isOpen || !ad) return null;

  const handleCopyCode = () => {
    if (ad.couponCode) {
      Clipboard.setStringAsync(ad.couponCode).catch(() => {});
      applyCoupon(ad.couponCode);
      setCopied(true);
      showToast(`Coupon ${ad.couponCode} applied to your cart!`);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleBookNow = () => {
    if (ad.couponCode) applyCoupon(ad.couponCode);
    onClose();
    go(ad.salonId ? `/customer/salons/${ad.salonId}` : '/customer/salons');
  };

  return (
    <BottomSheet visible={isOpen} onClose={onClose} backdrop="rgba(0,0,0,0.65)">
      <LinearGradient colors={['#fdfbfd', '#f8f2fa', '#f3eaf7']} style={s.sheet}>
        <ScrollView contentContainerStyle={{ padding: 16 }} bounces={false}>
          <Press onPress={onClose} style={s.close} accessibilityLabel="Close">
            <X size={16} color={stone[500]} />
          </Press>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <View style={s.pill}>
              <Sparkles size={10} color={amber[600]} fill={amber[600]} />
              <Text style={{ fontSize: 9, fontWeight: '800', color: amber[900], textTransform: 'uppercase' }}>{ad.sponsorBadge || 'Sponsored Offer'}</Text>
            </View>
            <Text style={{ fontSize: 9.5, fontWeight: '700', color: stone[500] }}>Verified Brand Collaboration</Text>
          </View>

          <View style={s.hero}>
            <Img uri={ad.image} style={StyleSheet.absoluteFill} placeholderColor={stone[900]} />
            <LinearGradient colors={['transparent', 'rgba(28,25,23,0.3)', 'rgba(12,10,9,0.85)']} style={StyleSheet.absoluteFill} />
            <View style={{ position: 'absolute', bottom: 10, left: 12, right: 12 }}>
              <Text style={{ fontSize: 9, fontWeight: '800', color: amber[300], textTransform: 'uppercase', letterSpacing: 0.25 }}>{ad.brand}</Text>
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff', lineHeight: 18 }}>{ad.title?.replace('\n', ' ')}</Text>
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 12, color: stone[700], lineHeight: 19 }}>{ad.description}</Text>

            {ad.couponCode ? (
              <View style={s.coupon}>
                <View>
                  <Text style={{ fontSize: 9, fontWeight: '700', color: stone[400], textTransform: 'uppercase', letterSpacing: 0.45 }}>Promo Coupon Code</Text>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: brand.maroon, letterSpacing: 0.6 }}>{ad.couponCode}</Text>
                </View>
                <Press onPress={handleCopyCode} style={s.copyBtn}>
                  {copied ? <Check size={14} color={emerald[600]} strokeWidth={3} /> : <Copy size={14} color={brand.maroon} />}
                  <Text style={{ fontSize: 10.5, fontWeight: '700', color: brand.maroon }}>{copied ? 'Copied & Applied' : 'Apply & Copy'}</Text>
                </Press>
              </View>
            ) : null}

            <View style={s.terms}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={14} color={emerald[600]} />
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: emerald[900] }}>Offer Terms & Assurance</Text>
              </View>
              {[
                `Valid at all verified partner salons${currentLocation?.city ? ` in ${currentLocation.city}` : ' near you'}`,
                'Applied automatically at checkout upon booking',
                'Free cancellation up to 1 hour before appointment'
              ].map((t) => (
                <Text key={t} style={{ fontSize: 10, color: emerald[800] }}>{`•  ${t}`}</Text>
              ))}
            </View>
          </View>

          <View style={s.actions}>
            <Press onPress={onClose} style={s.cancel}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: stone[700] }}>Cancel</Text>
            </Press>
            <Press onPress={handleBookNow} style={s.book} scale={0.985}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#fff' }}>Explore & Book Partner Salon</Text>
              <ArrowRight size={14} color="#fff" />
            </Press>
          </View>
        </ScrollView>
      </LinearGradient>
    </BottomSheet>
  );
};

const s = StyleSheet.create({
  sheet: { width: '100%', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderColor: 'rgba(233,213,255,0.8)', overflow: 'hidden' },
  close: { position: 'absolute', top: 14, right: 14, zIndex: 2, padding: 6, borderRadius: 9999, backgroundColor: 'rgba(255,255,255,0.8)' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: amber[100], borderWidth: 1, borderColor: amber[300], paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999 },
  hero: { borderRadius: 16, overflow: 'hidden', height: 144, width: '100%', marginBottom: 12, backgroundColor: stone[900] },
  coupon: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: 'rgba(233,213,255,0.8)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: purple[50], paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: purple[200] },
  terms: { backgroundColor: 'rgba(236,253,245,0.7)', borderWidth: 1, borderColor: 'rgba(167,243,208,0.6)', borderRadius: 12, padding: 10, gap: 4 },
  actions: { marginTop: 16, paddingTop: 8, borderTopWidth: 1, borderTopColor: purple[100], flexDirection: 'row', gap: 8 },
  cancel: { paddingVertical: 10, paddingHorizontal: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: stone[300], borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  book: { flex: 1, paddingVertical: 10, backgroundColor: brand.maroon, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }
});

export default AdOfferModal;
