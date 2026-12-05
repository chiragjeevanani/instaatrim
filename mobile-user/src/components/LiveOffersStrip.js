// Port of web components/LiveOffersStrip.jsx — "Exclusive Offers & Deals" + salon picker for global deals.
import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Sparkles, Flame, ChevronRight, Store, MapPin, Star, X, Zap } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { useAppData } from '../shared/store/AppDataProvider';
import { api } from '../shared/services/api';
import { isOfferLiveNow, offerMatchesService, offerScopeText, offerPercentOn } from '../shared/lib/offers';
import { BottomSheet } from './ui/Overlay';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { go } from '../lib/nav';
import { brand, stone, purple, amber, emerald, pink, shadow } from '../theme';

export const LiveOffersStrip = () => {
  const { offers = [], currentLocation } = useCustomer();
  const { state } = useAppData();
  const [selectedDealForModal, setSelectedDealForModal] = useState(null);
  const [loadingDealSalons, setLoadingDealSalons] = useState(false);
  const targetCity = (currentLocation?.city || '').toLowerCase().trim();

  const isMatchingCity = (salon) => {
    if (!targetCity) return true;
    const sCity = (salon.locationCity || salon.city || '').toLowerCase();
    const sArea = (salon.area || '').toLowerCase();
    const sAddr = (salon.address || '').toLowerCase();
    return sCity.includes(targetCity) || sArea.includes(targetCity) || sAddr.includes(targetCity);
  };

  const liveDeals = (offers || []).filter((offer) => {
    if (!isOfferLiveNow(offer)) return false;
    if (offer.salonId && offer.salonId !== 'all') {
      const salon = (state.salons || []).find((s) => s.id === offer.salonId || s._id === offer.salonId);
      if (salon && !isMatchingCity(salon)) return false;
    } else {
      const hasAnySalonInCity = (state.salons || []).some((s) => s.isVerified && isMatchingCity(s));
      if (!hasAnySalonInCity) return false;
    }
    return true;
  });

  if (liveDeals.length === 0) return null;

  const getSalonsForDeal = (deal, servicesOverride) => {
    if (!deal) return [];
    if (deal.salonId && deal.salonId !== 'all') {
      const found = (state.salons || []).find((s) => s.id === deal.salonId || s._id === deal.salonId);
      return found ? [found] : [];
    }
    const citySalons = (state.salons || []).filter((s) => s.isVerified && isMatchingCity(s));
    const svcs = servicesOverride || state.services || [];
    return citySalons.filter((s) =>
      svcs.some((svc) => String(svc.salonId) === String(s.id || s._id) && svc.isActive !== false && offerMatchesService(deal, svc))
    );
  };

  const openSalonForDeal = (salon) => {
    setSelectedDealForModal(null);
    go(`/customer/salons/${salon.id || salon._id}`);
  };

  const handleBookDealClick = async (deal) => {
    if (deal.salonId && deal.salonId !== 'all') {
      const salons = getSalonsForDeal(deal);
      if (salons.length === 1) return openSalonForDeal(salons[0]);
      return setSelectedDealForModal(deal);
    }
    setSelectedDealForModal(deal);
    setLoadingDealSalons(true);
    try {
      const fresh = await api.services.listAll();
      const salons = getSalonsForDeal(deal, fresh);
      if (salons.length === 1) openSalonForDeal(salons[0]);
    } finally {
      setLoadingDealSalons(false);
    }
    return undefined;
  };

  const modalSalons = selectedDealForModal && !loadingDealSalons ? getSalonsForDeal(selectedDealForModal) : [];

  return (
    <>
      <View style={{ paddingHorizontal: 16, marginTop: 12 }}>
        <View style={s.head}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={s.flame}>
              <Flame size={14} color={pink[500]} fill={pink[500]} />
            </View>
            <View>
              <Text style={s.h2}>Exclusive Offers & Deals</Text>
              <Text style={{ fontSize: 10, color: stone[500] }}>Platform discounts on popular services</Text>
            </View>
          </View>
          <Press onPress={() => go('/customer/salons')} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: brand.maroon }}>View All</Text>
            <ChevronRight size={14} color={brand.maroon} />
          </Press>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 8, paddingTop: 2 }}>
          {liveDeals.map((deal) => {
            const pct = offerPercentOn(deal);
            const discountLabel = pct > 0 ? `${pct}% OFF` : deal.discount || 'SPECIAL OFFER';
            const isGlobal = deal.salonId === 'all' || !deal.salonId;
            return (
              <Press key={deal.id || deal._id} scale={0.98} onPress={() => handleBookDealClick(deal)}>
                <LinearGradient colors={[purple[900], '#1e1b4b', stone[950]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.card}>
                  <View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                      <LinearGradient colors={[amber[400], pink[500]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.discountChip}>
                        <Sparkles size={10} color={stone[950]} fill={stone[950]} />
                        <Text style={{ fontSize: 10, fontWeight: '800', textTransform: 'uppercase', color: stone[950] }}>{discountLabel}</Text>
                      </LinearGradient>
                      <View style={s.scopeChip}>
                        <Store size={10} color={amber[300]} />
                        <Text numberOfLines={1} style={{ fontSize: 9, fontWeight: '600', color: 'rgba(233,213,255,0.8)', flexShrink: 1 }}>
                          {isGlobal ? 'All Partner Salons' : deal.salonName || 'Specific Salon'}
                        </Text>
                      </View>
                    </View>
                    <Text numberOfLines={1} style={{ fontWeight: '700', fontSize: 14, color: '#fff', letterSpacing: -0.35 }}>{deal.title}</Text>
                    <Text numberOfLines={1} style={{ fontSize: 10.5, color: 'rgba(233,213,255,0.9)', fontWeight: '500', marginTop: 2 }}>{deal.subcategory || deal.category}</Text>
                    <Text style={{ fontSize: 9.5, fontWeight: '700', color: amber[300], marginTop: 2 }}>Half off now + half in wallet after the service</Text>
                    {deal.description ? (
                      <Text numberOfLines={2} style={{ fontSize: 10, color: 'rgba(214,211,209,0.8)', marginTop: 6, lineHeight: 16 }}>{deal.description}</Text>
                    ) : null}
                  </View>
                  <View style={s.footer}>
                    <View style={{ minWidth: 0, flex: 1 }}>
                      <Text style={{ fontSize: 9, color: stone[400], textTransform: 'uppercase', fontWeight: '700', letterSpacing: 0.45 }}>Save on</Text>
                      <Text numberOfLines={1} style={{ color: emerald[400], fontWeight: '700', fontSize: 11 }}>{offerScopeText(deal)}</Text>
                      {deal.validTill ? <Text style={{ fontSize: 9, color: stone[400] }}>Valid till {deal.validTill}</Text> : null}
                    </View>
                    <Press onPress={() => handleBookDealClick(deal)} style={s.viewDeal}>
                      <Zap size={12} color={amber[500]} fill={amber[500]} />
                      <Text style={{ fontSize: 11, fontWeight: '700', color: stone[950] }}>View Deal</Text>
                      <ChevronRight size={12} color={stone[950]} strokeWidth={2.5} />
                    </Press>
                  </View>
                </LinearGradient>
              </Press>
            );
          })}
        </ScrollView>
      </View>

      <BottomSheet visible={!!selectedDealForModal} onClose={() => setSelectedDealForModal(null)} backdrop="rgba(0,0,0,0.7)">
        {selectedDealForModal ? (
          <View style={s.sheet}>
            <View style={s.sheetHead}>
              <View style={{ flex: 1 }}>
                <Text style={s.appliedChip}>
                  {offerPercentOn(selectedDealForModal) > 0 ? `${offerPercentOn(selectedDealForModal)}% OFF` : selectedDealForModal.discount || 'Special Discount'} Applied
                </Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: stone[900], marginTop: 4 }}>Select Salon for {selectedDealForModal.title}</Text>
                <Text style={{ fontSize: 12, color: stone[500] }}>
                  {offerPercentOn(selectedDealForModal)}% OFF today on <Text style={{ fontSize: 12, fontWeight: '600', color: stone[700] }}>{offerScopeText(selectedDealForModal)}</Text> — applied automatically at the salon: half off the price now, half in your wallet after the service
                </Text>
              </View>
              <Press onPress={() => setSelectedDealForModal(null)} style={s.x} accessibilityLabel="Close">
                <X size={16} color={stone[600]} />
              </Press>
            </View>
            <ScrollView contentContainerStyle={{ paddingVertical: 12, gap: 10 }}>
              {modalSalons.map((salon) => (
                <Press key={salon.id || salon._id} scale={0.99} onPress={() => openSalonForDeal(salon)} style={s.salonRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
                    <View style={s.initial}>
                      <Text style={{ fontSize: 16, fontWeight: '800', color: purple[700] }}>{salon.name?.charAt(0) || 'S'}</Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>{salon.name}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                        <MapPin size={12} color={stone[400]} />
                        <Text numberOfLines={1} style={{ fontSize: 10.5, color: stone[500], flexShrink: 1 }}>{salon.area || salon.locationCity || salon.city || 'Local Area'}</Text>
                        <Text style={{ fontSize: 10.5, color: stone[500] }}>•</Text>
                        <Star size={10} color={amber[400]} fill={amber[400]} />
                        <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[800] }}>{Number(salon.rating) > 0 ? Number(salon.rating).toFixed(1) : 'New'}</Text>
                      </View>
                    </View>
                  </View>
                  <View style={s.viewSalon}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#fff' }}>View Salon</Text>
                  </View>
                </Press>
              ))}
              {loadingDealSalons && <Text style={s.empty}>Finding salons with this offer…</Text>}
              {!loadingDealSalons && modalSalons.length === 0 && (
                <Text style={s.empty}>
                  No salon {currentLocation?.city ? `in ${currentLocation.city} ` : ''}offers <Text style={{ fontSize: 12, fontWeight: '700', color: stone[500] }}>{offerScopeText(selectedDealForModal)}</Text> yet.
                  {'\n'}The offer applies automatically as soon as a salon adds this service.
                </Text>
              )}
            </ScrollView>
          </View>
        ) : null}
      </BottomSheet>
    </>
  );
};

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  flame: { width: 24, height: 24, borderRadius: 8, backgroundColor: pink[100], alignItems: 'center', justifyContent: 'center' },
  h2: { fontSize: 14, fontWeight: '700', color: stone[900], letterSpacing: -0.35, lineHeight: 18 },
  card: { width: 270, borderRadius: 16, padding: 14, justifyContent: 'space-between', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(107,33,168,0.4)', minHeight: 200, ...shadow.md },
  discountChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999 },
  scopeChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, maxWidth: 120 },
  footer: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  viewDeal: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#fff', borderRadius: 12 },
  sheet: { width: '100%', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '100%' },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: stone[100], gap: 8 },
  appliedChip: { alignSelf: 'flex-start', fontSize: 10, fontWeight: '800', textTransform: 'uppercase', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, backgroundColor: pink[100], color: pink[700], letterSpacing: 0.5, overflow: 'hidden' },
  x: { width: 32, height: 32, borderRadius: 16, backgroundColor: stone[100], alignItems: 'center', justifyContent: 'center' },
  salonRow: { padding: 14, borderRadius: 16, borderWidth: 1, borderColor: stone[200], backgroundColor: 'rgba(250,250,249,0.6)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  initial: { width: 48, height: 48, borderRadius: 12, backgroundColor: purple[100], alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: purple[200] },
  viewSalon: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: brand.maroon },
  empty: { textAlign: 'center', paddingVertical: 32, color: stone[500], fontSize: 12, lineHeight: 19 }
});

export default LiveOffersStrip;
