// Port of web components/PromotedSalonsStrip.jsx — top 2 promoted salons in the customer's city.
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Sparkles, Star, MapPin, Zap, ChevronRight, CheckCircle2 } from 'lucide-react-native';
import { useAppData } from '../shared/store/AppDataProvider';
import { useCustomer } from '../context/CustomerContext';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { Img } from './ui/Img';
import { go } from '../lib/nav';
import { brand, stone, amber, emerald, shadow } from '../theme';

export const PromotedSalonsStrip = () => {
  const { state } = useAppData();
  const { currentLocation } = useCustomer();
  const targetCity = currentLocation?.city?.toLowerCase()?.trim();
  const targetArea = currentLocation?.area?.toLowerCase()?.trim();

  const isMatchingLocation = (salon) => {
    if (!targetCity) return true;
    const sCity = (salon.locationCity || salon.city || '').toLowerCase();
    const sArea = (salon.area || '').toLowerCase();
    const sAddr = (salon.address || '').toLowerCase();
    if (sCity && sCity.includes(targetCity)) return true;
    if (targetCity && (sArea.includes(targetCity) || sAddr.includes(targetCity))) return true;
    if (targetArea && (sArea.includes(targetArea) || sAddr.includes(targetArea))) return true;
    return false;
  };

  const promotedSalons = state.salons
    .filter((s) => s.isVerified && s.verificationStatus === 'Live' && isMatchingLocation(s))
    .sort((a, b) => {
      const aBoost = a.isBoosted || a.isSponsored ? a.boostRank || 1 : 999;
      const bBoost = b.isBoosted || b.isSponsored ? b.boostRank || 1 : 999;
      if (aBoost !== bBoost) return aBoost - bBoost;
      return (b.rating || 0) - (a.rating || 0);
    })
    .slice(0, 2);

  if (promotedSalons.length === 0) return null;

  return (
    <View style={{ marginTop: 20, paddingHorizontal: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: stone[900], letterSpacing: -0.4 }}>Promoted Salons</Text>
          <View style={s.topPicks}>
            <Sparkles size={10} color={amber[600]} fill={amber[600]} />
            <Text style={{ fontSize: 8.5, fontWeight: '800', color: amber[900] }}>Top Picks</Text>
          </View>
        </View>
        <Press onPress={() => go('/customer/salons')} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: brand.maroon }}>View All</Text>
          <ChevronRight size={12} color={brand.maroon} strokeWidth={2.5} />
        </Press>
      </View>

      <View style={{ gap: 12 }}>
        {promotedSalons.map((salon) => (
          <Press key={salon.id} scale={0.99} onPress={() => go(`/customer/salons/${salon.id}`)} style={s.card}>
            <View style={s.cover}>
              <Img uri={salon.coverImage} style={StyleSheet.absoluteFill} />
              <LinearGradient colors={['transparent', 'rgba(0,0,0,0.2)', 'rgba(0,0,0,0.8)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
              <View style={s.badges}>
                <View style={s.sponsored}>
                  <Sparkles size={12} color={stone[900]} fill={stone[900]} />
                  <Text style={{ fontSize: 10, fontWeight: '800', color: stone[900] }}>SPONSORED • TOP PICK #{salon.boostRank || 1}</Text>
                </View>
                <View style={s.rating}>
                  <Star size={12} color={amber[400]} fill={amber[400]} />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: amber[300] }}>{Number(salon.rating) > 0 ? Number(salon.rating).toFixed(1) : 'New'}</Text>
                </View>
              </View>
              {salon.hasInstantBooking && salon.isInstantBookingEnabled ? (
                <View style={s.instant}>
                  <Zap size={12} color="#fff" fill="#fff" />
                  <Text style={{ fontSize: 10, fontWeight: '700', color: '#fff' }}>Seat Ready in 15 mins • 20% OFF</Text>
                </View>
              ) : null}
            </View>
            <View style={{ padding: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text numberOfLines={1} style={{ fontWeight: '700', fontSize: 14, color: stone[900], letterSpacing: -0.35, flexShrink: 1 }}>{salon.name}</Text>
                    <CheckCircle2 size={14} color={emerald[600]} />
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 1 }}>
                      <MapPin size={12} color={stone[400]} />
                      <Text numberOfLines={1} style={{ fontSize: 11, color: stone[500], flexShrink: 1 }}>{salon.area || salon.locationCity || salon.city || 'Central Area'}</Text>
                    </View>
                    {salon.startingPrice ? (
                      <>
                        <Text style={{ fontSize: 11, color: stone[300] }}>•</Text>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: stone[700] }}>Starts at ₹{salon.startingPrice}</Text>
                      </>
                    ) : null}
                  </View>
                </View>
                <Text style={s.dist}>{salon.distanceKm != null ? `${salon.distanceKm} km` : '0.8 km'}</Text>
              </View>
            </View>
          </Press>
        ))}
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  topPicks: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: amber[100], borderWidth: 1, borderColor: 'rgba(252,211,77,0.8)', paddingHorizontal: 6, borderRadius: 9999 },
  card: { backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(251,191,36,0.9)', ...shadow.md },
  cover: { height: 144, width: '100%', backgroundColor: stone[100] },
  badges: { position: 'absolute', top: 10, left: 10, right: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sponsored: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: amber[400], paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: 'rgba(0,0,0,0.7)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(251,191,36,0.3)' },
  instant: { position: 'absolute', bottom: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(5,150,105,0.95)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  dist: { fontSize: 11, fontWeight: '700', color: stone[600], backgroundColor: stone[100], paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' }
});

export default PromotedSalonsStrip;
