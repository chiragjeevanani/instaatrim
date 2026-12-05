// Port of web components/SponsoredDealBanner.jsx — mid-page campaign carousel (6 s).
import React, { useEffect, useMemo, useState } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import { Sparkles, Copy, Check, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useAppData } from '../shared/store/AppDataProvider';
import { useCustomer } from '../context/CustomerContext';
import { api } from '../shared/services/api';
import { MID_PAGE_CAMPAIGNS, MID_PAGE_CAMPAIGN } from '../shared/data/advertisements';
import { openCampaignLink } from './HeroCarousel';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { Img } from './ui/Img';
import { brand, stone, amber, emerald, shadow } from '../theme';

export const SponsoredDealBanner = () => {
  const [copiedId, setCopiedId] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dbCampaigns, setDbCampaigns] = useState([]);
  const { state } = useAppData();
  const { applyCoupon, showToast } = useCustomer();
  const fade = useState(() => new Animated.Value(1))[0];

  useEffect(() => {
    api.campaigns
      .midpage()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setDbCampaigns(data);
      })
      .catch(() => {});
  }, []);

  const campaigns = useMemo(() => {
    if (dbCampaigns.length > 0) return dbCampaigns;
    if (Array.isArray(state.midPageCampaigns) && state.midPageCampaigns.length > 0) return state.midPageCampaigns.filter((c) => c.isActive !== false);
    if (state.midPageCampaign && state.midPageCampaign.isActive !== false) return [state.midPageCampaign];
    if (MID_PAGE_CAMPAIGNS && MID_PAGE_CAMPAIGNS.length > 0) return MID_PAGE_CAMPAIGNS.filter((c) => c.isActive !== false);
    if (MID_PAGE_CAMPAIGN) return [MID_PAGE_CAMPAIGN];
    return [];
  }, [dbCampaigns, state.midPageCampaigns, state.midPageCampaign]);

  // Campaign list shrank → restart from the first one.
  if (currentIndex > 0 && currentIndex >= campaigns.length) setCurrentIndex(0);

  useEffect(() => {
    if (campaigns.length <= 1) return undefined;
    const interval = setInterval(() => setCurrentIndex((prev) => (prev + 1) % campaigns.length), 6000);
    return () => clearInterval(interval);
  }, [campaigns.length]);

  useEffect(() => {
    fade.setValue(0.8);
    Animated.timing(fade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  }, [currentIndex, fade]);

  if (!campaigns || campaigns.length === 0) return null;
  const campaign = campaigns[currentIndex] || campaigns[0];

  const handleCopy = (couponCode) => {
    if (!couponCode) return;
    Clipboard.setStringAsync(couponCode).catch(() => {});
    applyCoupon(couponCode);
    setCopiedId(campaign.id || couponCode);
    showToast(`Coupon ${couponCode} applied to your cart!`);
    setTimeout(() => setCopiedId(null), 3000);
  };

  return (
    <View style={{ marginTop: 20, paddingHorizontal: 16 }}>
      <View style={[s.wrap, shadow.md]}>
        <Animated.View style={{ opacity: fade }}>
          <Press scale={0.99} onPress={() => openCampaignLink(campaign.link)}>
            <LinearGradient colors={[stone[900], '#1f1b18', '#3b0764']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.card}>
              {campaign.bannerImage ? <Img uri={campaign.bannerImage} style={[StyleSheet.absoluteFill, { opacity: 0.25 }]} placeholderColor="transparent" /> : null}
              <LinearGradient colors={['rgba(0,0,0,0.2)', 'transparent', 'rgba(0,0,0,0.6)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={s.badge}>
                    <Sparkles size={10} color={stone[950]} fill={stone[950]} />
                    <Text style={{ fontSize: 8.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4, color: stone[950] }}>{campaign.badge || 'Sponsored Deal'}</Text>
                  </View>
                  <Text style={{ fontSize: 9, color: stone[300], fontWeight: '500' }}>Limited Seats</Text>
                </View>
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#fff', lineHeight: 20 }}>{campaign.title}</Text>
                {campaign.subtitle ? (
                  <Text numberOfLines={1} style={{ fontSize: 11.5, color: stone[300], lineHeight: 15 }}>{campaign.subtitle}</Text>
                ) : null}
                <View style={s.offer}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontSize: 9, color: amber[300], fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.25 }}>Special Offer</Text>
                    <Text numberOfLines={1} style={{ fontSize: 10, color: stone[100], fontWeight: '500' }}>{campaign.highlight}</Text>
                  </View>
                  {campaign.coupon ? (
                    <Press onPress={() => handleCopy(campaign.coupon)} style={s.code}>
                      {copiedId === (campaign.id || campaign.coupon) ? (
                        <>
                          <Check size={12} color={emerald[600]} strokeWidth={3} />
                          <Text style={s.codeText}>Applied</Text>
                        </>
                      ) : (
                        <>
                          <Copy size={12} color={brand.maroon} />
                          <Text style={s.codeText}>CODE: {campaign.coupon}</Text>
                        </>
                      )}
                    </Press>
                  ) : null}
                </View>
              </View>
            </LinearGradient>
          </Press>
        </Animated.View>

        {campaigns.length > 1 && (
          <>
            <Press
              onPress={() => setCurrentIndex((prev) => (prev === 0 ? campaigns.length - 1 : prev - 1))}
              style={[s.arrow, { left: 8 }]}
              accessibilityLabel="Previous Deal"
            >
              <ChevronLeft size={14} color="rgba(255,255,255,0.8)" />
            </Press>
            <Press onPress={() => setCurrentIndex((prev) => (prev + 1) % campaigns.length)} style={[s.arrow, { right: 8 }]} accessibilityLabel="Next Deal">
              <ChevronRight size={14} color="rgba(255,255,255,0.8)" />
            </Press>
            <View style={s.dots}>
              {campaigns.map((_, idx) => (
                <Press key={idx} hitSlop={8} onPress={() => setCurrentIndex(idx)} accessibilityLabel={`Go to slide ${idx + 1}`}>
                  <View style={idx === currentIndex ? s.dotActive : s.dot} />
                </Press>
              ))}
            </View>
          </>
        )}
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  wrap: { borderRadius: 16, overflow: 'hidden' },
  card: { padding: 16, minHeight: 148, justifyContent: 'space-between', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(233,213,255,0.4)', overflow: 'hidden' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: amber[400], paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999 },
  offer: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 10, marginTop: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  code: { backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  codeText: { fontSize: 10, fontWeight: '800', color: stone[900] },
  arrow: { position: 'absolute', top: '50%', marginTop: -11, padding: 4, borderRadius: 9999, backgroundColor: 'rgba(0,0,0,0.4)', zIndex: 20 },
  dots: { position: 'absolute', bottom: 6, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, zIndex: 20 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotActive: { width: 16, height: 4, borderRadius: 2, backgroundColor: amber[400] }
});

export default SponsoredDealBanner;
