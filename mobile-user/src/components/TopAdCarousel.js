// Port of web components/TopAdCarousel.jsx — "Sponsored Spotlight" rotating ad card (4.8 s).
import React, { useEffect, useState } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Sparkles, ChevronRight, ShieldCheck } from 'lucide-react-native';
import { useAppData } from '../shared/store/AppDataProvider';
import { useCustomer } from '../context/CustomerContext';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { Img } from './ui/Img';
import { go } from '../lib/nav';
import { brand, stone, amber, emerald, shadow } from '../theme';

export const TopAdCarousel = ({ onSelectAd }) => {
  const { state } = useAppData();
  const ads = (state.advertisements || []).filter((a) => a.isActive !== false && a.campaignType !== 'hero_banner');
  const [currentIndex, setCurrentIndex] = useState(0);
  const { applyCoupon } = useCustomer();
  const fade = useState(() => new Animated.Value(1))[0];

  useEffect(() => {
    if (ads.length <= 1) return undefined;
    const timer = setInterval(() => setCurrentIndex((prev) => (prev + 1) % ads.length), 4800);
    return () => clearInterval(timer);
  }, [ads.length]);

  useEffect(() => {
    fade.setValue(0.82);
    Animated.timing(fade, { toValue: 1, duration: 280, useNativeDriver: true }).start();
  }, [currentIndex, fade]);

  if (state.adsLoading || !ads || ads.length === 0) return null;
  const validIndex = currentIndex >= ads.length ? 0 : currentIndex;
  const ad = ads[validIndex];

  const handleAction = () => {
    if (onSelectAd) onSelectAd(ad);
    else {
      if (ad.couponCode) applyCoupon(ad.couponCode);
      go(ad.salonId ? `/customer/salons/${ad.salonId}` : '/customer/salons');
    }
  };

  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 8 }}>
      <View style={s.microHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={s.sponsoredPill}>
            <Sparkles size={10} color={amber[600]} fill={amber[600]} />
            <Text style={s.sponsoredText}>Sponsored Spotlight</Text>
          </View>
          <Text style={{ fontSize: 10, color: stone[500], fontWeight: '500' }}>Brand Collaborations</Text>
        </View>
        <Text style={{ fontSize: 9, fontWeight: '700', color: stone[400] }}>Ad • Verified</Text>
      </View>

      <View style={s.card}>
        <Animated.View style={{ opacity: fade, minHeight: 172 }}>
          <Press scale={0.99} onPress={handleAction} style={{ minHeight: 172, flexDirection: 'row' }} accessibilityLabel={ad.title}>
            <Img uri={ad.image} style={StyleSheet.absoluteFill} placeholderColor={stone[900]} />
            <LinearGradient
              colors={['rgba(12,10,9,0.95)', 'rgba(28,25,23,0.8)', 'transparent']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[StyleSheet.absoluteFill, { width: '78%' }]}
            />
            <View style={s.content}>
              <View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <Text style={s.brandTag}>{ad.brand}</Text>
                  <Text numberOfLines={1} style={{ fontSize: 8.5, color: stone[300], fontWeight: '500', flexShrink: 1 }}>{ad.sponsorBadge}</Text>
                </View>
                <Text style={s.title}>{ad.title}</Text>
                <Text numberOfLines={2} style={s.desc}>{ad.description}</Text>
              </View>
              <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Press onPress={handleAction}>
                  <LinearGradient colors={[brand.maroon, brand.darkMaroon]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.cta}>
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.3 }}>{ad.ctaText}</Text>
                    <ChevronRight size={12} color="#fff" strokeWidth={2.5} />
                  </LinearGradient>
                </Press>
                {ad.discountBadge ? <Text style={s.discount}>{ad.discountBadge}</Text> : null}
              </View>
            </View>
            <View style={s.partnerPill}>
              <ShieldCheck size={10} color={emerald[400]} />
              <Text style={{ fontSize: 8.5, fontWeight: '700', color: 'rgba(255,255,255,0.9)' }}>Partner Ad</Text>
            </View>
          </Press>
        </Animated.View>

        <View style={s.dots}>
          {ads.map((_, idx) => (
            <Press key={idx} hitSlop={8} onPress={() => setCurrentIndex(idx)} accessibilityLabel={`Show ad ${idx + 1}`}>
              <View style={idx === validIndex ? s.dotActive : s.dot} />
            </Press>
          ))}
        </View>
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  microHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, paddingHorizontal: 2 },
  sponsoredPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(254,243,199,0.9)', borderWidth: 1, borderColor: 'rgba(252,211,77,0.7)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999 },
  sponsoredText: { fontSize: 9, fontWeight: '800', color: amber[900], textTransform: 'uppercase', letterSpacing: 0.45 },
  card: { borderRadius: 16, overflow: 'hidden', backgroundColor: stone[900], minHeight: 172, borderWidth: 1, borderColor: 'rgba(233,213,255,0.5)', ...shadow.md },
  content: { padding: 14, maxWidth: '68%', justifyContent: 'space-between' },
  brandTag: { fontSize: 9, fontWeight: '800', color: amber[400], textTransform: 'uppercase', letterSpacing: 0.45, backgroundColor: 'rgba(0,0,0,0.4)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  title: { fontSize: 18, fontWeight: '700', color: '#fff', lineHeight: 22, letterSpacing: -0.45 },
  desc: { fontSize: 11, color: stone[300], marginTop: 4, lineHeight: 14 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 },
  discount: { fontSize: 9, fontWeight: '800', color: emerald[300], backgroundColor: 'rgba(2,44,34,0.7)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.4)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' },
  partnerPill: { position: 'absolute', top: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  dots: { position: 'absolute', bottom: 8, right: 12, flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotActive: { width: 16, height: 4, borderRadius: 2, backgroundColor: amber[400] }
});

export default TopAdCarousel;
