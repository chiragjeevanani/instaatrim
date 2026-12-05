// Port of web components/HeroCarousel.jsx — curated package banners (5.5 s rotation).
import React, { useEffect, useMemo, useState } from 'react';
import { View, Animated, StyleSheet, Linking } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppData } from '../shared/store/AppDataProvider';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { Img } from './ui/Img';
import { go } from '../lib/nav';
import { stone } from '../theme';

export const openCampaignLink = (link) => {
  if (!link) return go('/customer/salons');
  if (/^https?:\/\//i.test(link)) return Linking.openURL(link).catch(() => {});
  return go(link);
};

export const HeroCarousel = ({ initialIndex = 0 }) => {
  const { state } = useAppData();
  const activeBanners = useMemo(
    () =>
      (state.advertisements || [])
        .filter((ad) => ad.isActive !== false && ad.campaignType !== 'hero_banner')
        .map((ad) => ({ ...ad, desc: ad.description })),
    [state.advertisements]
  );
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const fade = useState(() => new Animated.Value(1))[0];

  // Banner list shrank → restart from the first one.
  if (activeBanners.length > 0 && currentIndex >= activeBanners.length) setCurrentIndex(0);

  useEffect(() => {
    if (activeBanners.length <= 1) return undefined;
    const timer = setInterval(() => setCurrentIndex((prev) => (prev + 1) % activeBanners.length), 5500);
    return () => clearInterval(timer);
  }, [activeBanners.length]);

  useEffect(() => {
    fade.setValue(0.85);
    Animated.timing(fade, { toValue: 1, duration: 250, useNativeDriver: true }).start();
  }, [currentIndex, fade]);

  if (state.adsLoading || activeBanners.length === 0) return null;
  const banner = activeBanners[currentIndex] || activeBanners[0];

  // Web: card tap opened /salons/<salonId> even without a salonId; here it uses the CTA's fallbacks.
  const handleBookNow = () => {
    if (banner.salonId) go(`/customer/salons/${banner.salonId}`);
    else openCampaignLink(banner.link);
  };

  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 }}>
      <View style={s.card}>
        <Animated.View style={{ opacity: fade, minHeight: 178 }}>
          <Press scale={0.99} onPress={handleBookNow} style={{ minHeight: 178, justifyContent: 'center' }} accessibilityLabel={banner.title}>
            <Img uri={banner.image} style={StyleSheet.absoluteFill} contentPosition="right" placeholderColor="#cb9b87" />
            <LinearGradient
              colors={['#d9b09a', 'rgba(226,190,173,0.92)', 'transparent']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[StyleSheet.absoluteFill, { width: '72%' }]}
            />
            <View style={{ padding: 14, maxWidth: '62%' }}>
              {banner.subtitle ? <Text style={{ fontSize: 9.5, fontWeight: '600', color: stone[800], letterSpacing: 0.25 }}>{banner.subtitle}</Text> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginVertical: 4 }}>
                <View style={s.rule} />
                <Text style={{ fontSize: 8, color: stone[600] }}>✻</Text>
                <View style={s.rule} />
              </View>
              <Text style={{ fontFamily: 'serif', fontWeight: '700', fontSize: 20, color: stone[900], lineHeight: 24, marginTop: 2 }}>{banner.title}</Text>
              {banner.desc ? (
                <Text style={{ fontSize: 10.5, color: stone[700], fontStyle: 'italic', marginTop: 2, fontWeight: '500', lineHeight: 14 }}>{banner.desc}</Text>
              ) : null}
              <View style={{ marginTop: 8, flexDirection: 'row' }}>
                <Press onPress={handleBookNow} scale={0.94} style={s.cta}>
                  <Text style={{ color: '#fff', fontSize: 10.5, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' }}>{banner.ctaText}</Text>
                </Press>
              </View>
            </View>
          </Press>
        </Animated.View>
        {activeBanners.length > 1 && (
          <View style={s.dots}>
            {activeBanners.map((_, idx) => (
              <Press key={idx} hitSlop={8} onPress={() => setCurrentIndex(idx)} accessibilityLabel={`Show banner ${idx + 1}`}>
                <View style={idx === currentIndex ? s.dotActive : s.dot} />
              </Press>
            ))}
          </View>
        )}
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  card: { borderRadius: 16, overflow: 'hidden', backgroundColor: '#cb9b87', minHeight: 178 },
  rule: { width: 16, height: 1, backgroundColor: 'rgba(120,113,108,0.6)' },
  cta: { backgroundColor: '#78233f', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 9999 },
  dots: { position: 'absolute', bottom: 6, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.6)' },
  dotActive: { width: 12, height: 4, borderRadius: 2, backgroundColor: '#fff' }
});

export default HeroCarousel;
