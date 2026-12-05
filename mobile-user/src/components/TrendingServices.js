// Port of web components/TrendingServices.jsx — "Trending Near You" horizontal cards.
import React, { useState, useMemo } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Clock, Plus, Minus } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { useAppData } from '../shared/store/AppDataProvider';
import { formatDuration } from '../shared/store/selectors';
import { categoriesForHomeSection, serviceInHomeSection } from '../shared/lib/homeSections';
import { getBestOfferForService } from '../shared/lib/offers';
import { groupBySalonChoice } from '../shared/lib/serviceGroups';
import { ChooseSalonModal } from './ChooseSalonModal';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { Img } from './ui/Img';
import { brand, stone, purple, emerald, amber, pillBg } from '../theme';

 
const forCart = ({ offerDeal, options, groupKey, salonCount, ...service }) => service;

const inCustomerCity = (salon, currentLocation) => {
  if (!currentLocation?.city) return true;
  const targetCity = currentLocation.city.toLowerCase().trim();
  const targetArea = currentLocation.area?.toLowerCase()?.trim();
  const sCity = (salon.locationCity || salon.city || '').toLowerCase();
  const sArea = (salon.area || '').toLowerCase();
  const sAddr = (salon.address || '').toLowerCase();
  return (
    (sCity && sCity.includes(targetCity)) ||
    (targetCity && (sArea.includes(targetCity) || sAddr.includes(targetCity))) ||
    (targetArea && (sArea.includes(targetArea) || sAddr.includes(targetArea)))
  );
};

export const PriceRow = ({ service, big = false }) =>
  service.offerDeal ? (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 4 }}>
        {service.salonCount > 1 && <Text style={{ fontSize: 9.5, color: stone[500] }}>from</Text>}
        <Text style={{ fontWeight: '700', fontSize: big ? 14 : 13, color: stone[900] }}>₹{service.offerDeal.finalPrice}</Text>
        <Text style={{ fontSize: 9.5, color: stone[400], textDecorationLine: 'line-through' }}>₹{service.offerDeal.basePrice}</Text>
        <Text style={{ fontSize: 10, fontWeight: '600', color: emerald[700], marginLeft: 'auto' }}>{service.offerDeal.label}</Text>
      </View>
      {service.offerDeal.offerCashback > 0 && (
        <Text style={{ fontSize: 9.5, fontWeight: '700', color: amber[700] }}>
          ₹{service.offerDeal.savings} off now + ₹{service.offerDeal.offerCashback} in wallet
        </Text>
      )}
    </>
  ) : (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 4 }}>
      {service.salonCount > 1 && <Text style={{ fontSize: 9.5, color: stone[500] }}>from</Text>}
      <Text style={{ fontWeight: '700', fontSize: big ? 14 : 13, color: stone[900] }}>₹{service.price}</Text>
      {Number(service.originalPrice) > Number(service.price) && (
        <Text style={{ fontSize: 9.5, color: stone[400], textDecorationLine: 'line-through' }}>₹{service.originalPrice}</Text>
      )}
      {service.discount ? <Text style={{ fontSize: 10, fontWeight: '600', color: emerald[700], marginLeft: 'auto' }}>{service.discount}</Text> : null}
    </View>
  );

export const CartStepper = ({ quantity, onMinus, onPlus, style }) => (
  <View style={[cs.stepper, style]}>
    <Press onPress={onMinus} style={cs.stepBtn} accessibilityLabel="Remove one">
      <Minus size={14} color={brand.maroon} />
    </Press>
    <Text style={{ fontWeight: '600', fontSize: 12, color: brand.maroon }}>{quantity}</Text>
    <Press onPress={onPlus} style={cs.stepBtn} accessibilityLabel="Add one">
      <Plus size={14} color={brand.maroon} />
    </Press>
  </View>
);

const cs = StyleSheet.create({
  stepper: { marginTop: 10, width: '100%', height: 32, borderWidth: 1, borderColor: 'rgba(136,19,55,0.5)', backgroundColor: 'rgba(255,241,242,0.3)', borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', overflow: 'hidden' },
  stepBtn: { height: '100%', paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' }
});

export const TrendingServices = ({ genderFilter = 'all' }) => {
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [chooseGroup, setChooseGroup] = useState(null);
  const { cartItems, addToCart, removeFromCart, openServiceDetail, currentLocation } = useCustomer();
  const { state } = useAppData();

  const trendingCategories = useMemo(() => categoriesForHomeSection(state.categories, 'trending'), [state.categories]);

  const trendingServices = useMemo(
    () =>
      state.services
        .filter((s) => {
          if (!s.isActive) return false;
          if (!serviceInHomeSection(s, trendingCategories)) return false;
          const salon = state.salons.find((sal) => sal.id === s.salonId);
          if (!salon?.isVerified || salon?.verificationStatus !== 'Live') return false;
          if (!inCustomerCity(salon, currentLocation)) return false;
          const isMenOnly = s.category === 'Beard' || s.category === 'Grooming';
          const isWomenOnly = s.category === 'Waxing' || s.category === 'Makeup' || s.category === 'Mehandi';
          if (genderFilter === 'men' && isWomenOnly) return false;
          if (genderFilter === 'women' && isMenOnly) return false;
          return true;
        })
        .map((s) => {
          const salon = state.salons.find((sal) => sal.id === s.salonId);
          const discountPct = s.originalPrice ? Math.round((1 - s.price / s.originalPrice) * 100) : 0;
          return {
            ...s,
            title: s.name,
            badge: s.sponsorBadge || s.category,
            isBoosted: Boolean(s.isBoosted || s.isSponsored),
            boostRank: s.boostRank || 999,
            salonName: salon?.name || 'Salon Partner',
            salonArea: salon?.area || salon?.locationCity || salon?.city || '',
            salonRating: salon?.rating || 0,
            discount: discountPct > 0 ? `${discountPct}% OFF` : null,
            offerDeal: getBestOfferForService(s, s.salonId, state.offers || [])
          };
        })
        .sort((a, b) => {
          if (a.isBoosted && !b.isBoosted) return -1;
          if (!a.isBoosted && b.isBoosted) return 1;
          if (a.isBoosted && b.isBoosted) return a.boostRank - b.boostRank;
          return 0;
        }),
    [state.services, state.salons, state.offers, genderFilter, currentLocation, trendingCategories]
  );

  const filterTabs = useMemo(() => ['All', ...new Set(trendingServices.map((s) => s.category).filter(Boolean))], [trendingServices]);
  const filteredServices = groupBySalonChoice(trendingServices).filter((srv) => {
    if (selectedFilter === 'All' || !filterTabs.includes(selectedFilter)) return true;
    return srv.category === selectedFilter;
  });

  return (
    <View style={{ marginTop: 20, paddingTop: 4 }}>
      <View style={{ paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: stone[900], letterSpacing: -0.4 }}>Trending Near You</Text>
        <Text style={{ fontSize: 11, fontWeight: '600', color: stone[500] }}>Top Rated</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, marginTop: 12, paddingBottom: 4 }}>
        {filterTabs.map((tab) => {
          const isActive = selectedFilter === tab;
          return (
            <Press key={tab} onPress={() => setSelectedFilter(tab)} style={[s.pill, { backgroundColor: isActive ? brand.maroon : pillBg }]}>
              <Text style={{ fontSize: 12, fontWeight: isActive ? '600' : '500', color: isActive ? '#fff' : purple[900] }}>{tab}</Text>
            </Press>
          );
        })}
      </ScrollView>

      {filteredServices.length === 0 ? (
        <Text style={{ paddingHorizontal: 16, marginTop: 16, fontSize: 11, color: stone[500] }}>No trending services in this category right now.</Text>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={172}
          decelerationRate="fast"
          contentContainerStyle={{ gap: 12, paddingHorizontal: 16, marginTop: 12, paddingBottom: 8 }}
        >
          {filteredServices.map((service) => {
            const cartOpt = service.options.find((o) => cartItems.some((item) => item.id === o.id));
            const isInCart = !!cartOpt;
            return (
              <Press key={service.groupKey} scale={0.98} onPress={() => openServiceDetail && openServiceDetail(service)} style={s.card}>
                <View>
                  <Img uri={service.image} style={s.img} />
                  <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '600', color: stone[900], marginTop: 8 }}>{service.title}</Text>
                  <Text numberOfLines={1} style={{ fontSize: 10.5, color: stone[500], marginTop: 2 }}>
                    {service.salonCount > 1 ? `Available at ${service.salonCount} salons` : `at ${service.salonName}`}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <Clock size={12} color={stone[500]} strokeWidth={2} />
                    <Text style={{ fontSize: 11, color: stone[500], fontWeight: '500' }}>{formatDuration(service.duration)}</Text>
                  </View>
                  <PriceRow service={service} />
                </View>
                {isInCart ? (
                  <CartStepper
                    quantity={cartItems.find((item) => item.id === cartOpt.id)?.quantity || 1}
                    onMinus={() => removeFromCart(cartOpt.id)}
                    onPlus={() => addToCart(forCart(cartOpt), { id: cartOpt.salonId, name: cartOpt.salonName })}
                  />
                ) : (
                  <Press onPress={() => setChooseGroup(service)} style={s.addBtn}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: brand.maroon }}>Add To Cart</Text>
                  </Press>
                )}
              </Press>
            );
          })}
        </ScrollView>
      )}

      <ChooseSalonModal group={chooseGroup} onClose={() => setChooseGroup(null)} />
    </View>
  );
};

const s = StyleSheet.create({
  pill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 9999 },
  card: { width: 160, backgroundColor: '#fff', borderRadius: 16, padding: 10, borderWidth: 1, borderColor: 'rgba(231,229,228,0.9)', justifyContent: 'space-between' },
  img: { height: 104, width: '100%', borderRadius: 12 },
  addBtn: { marginTop: 10, width: '100%', height: 32, borderWidth: 1, borderColor: 'rgba(136,19,55,0.5)', backgroundColor: '#fff', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }
});

export default TrendingServices;
