// Port of web components/FeaturedServicesShowcase.jsx — "Featured Service Packages".
import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Clock, Plus, ArrowRight } from 'lucide-react-native';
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
import { go } from '../lib/nav';
import { brand, stone, amber } from '../theme';

 
const forCart = ({ offerDeal, options, groupKey, salonCount, ...service }) => service;

export const FeaturedServicesShowcase = ({ genderFilter = 'all' }) => {
  const { cartItems, addToCart, removeFromCart, openServiceDetail, currentLocation } = useCustomer();
  const { state } = useAppData();
  const [chooseGroup, setChooseGroup] = useState(null);
  const featuredCategories = categoriesForHomeSection(state.categories, 'featured');

  const featuredServices = groupBySalonChoice(
    (state.services || [])
      .filter((s) => {
        if (!s.isActive) return false;
        if (!serviceInHomeSection(s, featuredCategories)) return false;
        const salon = state.salons.find((sal) => sal.id === s.salonId);
        if (!salon?.isVerified || salon?.verificationStatus !== 'Live') return false;
        if (currentLocation?.city) {
          const targetCity = currentLocation.city.toLowerCase().trim();
          const targetArea = currentLocation.area?.toLowerCase()?.trim();
          const sCity = (salon.locationCity || salon.city || '').toLowerCase();
          const sArea = (salon.area || '').toLowerCase();
          const sAddr = (salon.address || '').toLowerCase();
          const inCity =
            (sCity && sCity.includes(targetCity)) ||
            (targetCity && (sArea.includes(targetCity) || sAddr.includes(targetCity))) ||
            (targetArea && (sArea.includes(targetArea) || sAddr.includes(targetArea)));
          if (!inCity) return false;
        }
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
          salonName: salon?.name || 'Partner Salon',
          salonArea: salon?.area || salon?.locationCity || salon?.city || '',
          salonRating: salon?.rating || 0,
          discount: discountPct > 0 ? `${discountPct}% OFF` : null,
          offerDeal: getBestOfferForService(s, s.salonId, state.offers || [])
        };
      })
  ).slice(0, 6);

  if (featuredServices.length === 0) return null;

  return (
    <View style={{ marginTop: 16, paddingHorizontal: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '700', color: stone[900], letterSpacing: -0.4, flexShrink: 1 }}>Featured Service Packages</Text>
        <Press onPress={() => go('/customer/salons')} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: brand.maroon }}>All Services</Text>
          <ArrowRight size={10} color={brand.maroon} />
        </Press>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={174} decelerationRate="fast" contentContainerStyle={{ gap: 10, paddingBottom: 4 }} style={{ marginHorizontal: -16 }}>
        <View style={{ width: 6 }} />
        {featuredServices.map((service) => {
          const cartOpt = service.options.find((o) => cartItems.some((item) => item.id === o.id));
          const cartItem = cartOpt ? cartItems.find((item) => item.id === cartOpt.id) : null;
          const quantity = cartItem?.quantity || 0;
          const tag = service.offerDeal?.label || service.discount;
          return (
            <Press key={service.groupKey} scale={0.98} onPress={() => openServiceDetail && openServiceDetail(service)} style={s.card}>
              <View>
                <View style={s.imgWrap}>
                  <Img uri={service.image} style={StyleSheet.absoluteFill} />
                  {tag ? <Text style={s.tag}>{tag}</Text> : null}
                  <Text style={s.cat}>{service.category}</Text>
                </View>
                <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '700', color: stone[900], marginTop: 8, lineHeight: 16 }}>{service.name}</Text>
                <Text numberOfLines={1} style={{ fontSize: 10.5, color: stone[500], marginTop: 2 }}>
                  {service.salonCount > 1 ? `Available at ${service.salonCount} salons` : service.salonName}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                  <Clock size={12} color={stone[500]} strokeWidth={2} />
                  <Text style={{ fontSize: 10.5, color: stone[500], fontWeight: '500' }}>{formatDuration(service.duration)}</Text>
                </View>
              </View>

              <View style={s.footer}>
                {service.offerDeal ? (
                  <View style={{ flexShrink: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                      {service.salonCount > 1 && <Text style={{ fontSize: 9, color: stone[500] }}>from</Text>}
                      <Text style={{ fontWeight: '800', fontSize: 13, color: stone[900] }}>₹{service.offerDeal.finalPrice}</Text>
                      <Text style={{ fontSize: 9, color: stone[400], textDecorationLine: 'line-through' }}>₹{service.offerDeal.basePrice}</Text>
                    </View>
                    {service.offerDeal.offerCashback > 0 && (
                      <Text style={{ fontSize: 9, fontWeight: '700', color: amber[700] }}>
                        ₹{service.offerDeal.savings} off now + ₹{service.offerDeal.offerCashback} in wallet
                      </Text>
                    )}
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, flexShrink: 1 }}>
                    {service.salonCount > 1 && <Text style={{ fontSize: 9, color: stone[500] }}>from</Text>}
                    <Text style={{ fontWeight: '800', fontSize: 13, color: stone[900] }}>₹{service.price}</Text>
                    {Number(service.originalPrice) > Number(service.price) && (
                      <Text style={{ fontSize: 9, color: stone[400], textDecorationLine: 'line-through' }}>₹{service.originalPrice}</Text>
                    )}
                  </View>
                )}

                {quantity > 0 ? (
                  <View style={s.stepper}>
                    <Press onPress={() => removeFromCart(cartOpt.id)} style={s.stepBtn} accessibilityLabel="Remove one">
                      <Text style={{ fontSize: 14, fontWeight: '700', color: brand.maroon }}>-</Text>
                    </Press>
                    <Text style={{ width: 14, textAlign: 'center', fontSize: 10.5, fontWeight: '800', color: brand.maroon }}>{quantity}</Text>
                    <Press onPress={() => addToCart(forCart(cartOpt), { id: cartOpt.salonId, name: cartOpt.salonName })} style={s.stepBtn} accessibilityLabel="Add one">
                      <Text style={{ fontSize: 14, fontWeight: '700', color: brand.maroon }}>+</Text>
                    </Press>
                  </View>
                ) : (
                  <Press onPress={() => setChooseGroup(service)} style={s.book}>
                    <Plus size={10} color="#fff" strokeWidth={3} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#fff' }}>Book</Text>
                  </Press>
                )}
              </View>
            </Press>
          );
        })}
        <View style={{ width: 6 }} />
      </ScrollView>

      <ChooseSalonModal group={chooseGroup} onClose={() => setChooseGroup(null)} />
    </View>
  );
};

const s = StyleSheet.create({
  card: { width: 164, backgroundColor: '#fff', borderRadius: 16, padding: 10, borderWidth: 1, borderColor: 'rgba(231,229,228,0.9)', justifyContent: 'space-between' },
  imgWrap: { height: 100, width: '100%', borderRadius: 12, overflow: 'hidden', backgroundColor: stone[100] },
  tag: { position: 'absolute', top: 6, left: 6, backgroundColor: brand.maroon, color: '#fff', fontSize: 8.5, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  cat: { position: 'absolute', bottom: 6, right: 6, backgroundColor: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 8, fontWeight: '700', paddingHorizontal: 6, borderRadius: 4, overflow: 'hidden' },
  footer: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: stone[100], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  stepper: { height: 32, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: brand.maroon, backgroundColor: 'rgba(136,19,55,0.05)', borderRadius: 8, overflow: 'hidden' },
  stepBtn: { width: 28, height: '100%', alignItems: 'center', justifyContent: 'center' },
  book: { height: 32, paddingHorizontal: 12, backgroundColor: brand.maroon, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }
});

export default FeaturedServicesShowcase;
