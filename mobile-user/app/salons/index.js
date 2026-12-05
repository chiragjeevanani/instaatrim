// Port of web pages/SalonListingPage.jsx — search, filters, sort, salon cards.
import React, { useState, useMemo, useCallback } from 'react';
import { View, FlatList, ScrollView, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, router } from 'expo-router';
import { Search, ArrowLeft, Star, Heart, Zap, CheckCircle2, MapPin, X, Sparkles } from 'lucide-react-native';
import { useAppData } from '../../src/shared/store/AppDataProvider';
import { salonStartingPrice } from '../../src/shared/store/selectors';
import { findCategoryBySlug } from '../../src/shared/data/seed';
import { BRAND_PARTNERS } from '../../src/shared/data/advertisements';
import { distanceFromSalon } from '../../src/shared/lib/geo';
import { useCustomer } from '../../src/context/CustomerContext';
import { BottomNav, BOTTOM_NAV_HEIGHT } from '../../src/components/BottomNav';
import { Screen } from '../../src/components/ui/Screen';
import { Text, TextInput } from '../../src/components/ui/Text';
import { Press } from '../../src/components/ui/Press';
import { Img } from '../../src/components/ui/Img';
import { Select } from '../../src/components/ui/Select';
import { back, go } from '../../src/lib/nav';
import { brand, stone, purple, amber, emerald, rose, pillBg, headerBg, shadow } from '../../src/theme';

const SORTS = [
  { value: 'Recommended', label: 'Recommended' },
  { value: 'Nearest', label: 'Nearest' },
  { value: 'Highest Rated', label: 'Top Rated' },
  { value: 'Price Low to High', label: 'Price: Low to High' },
  { value: 'Price High to Low', label: 'Price: High to Low' },
  { value: 'Best Offers', label: 'Best Offers' }
];
const lc = (v) => String(v || '').trim().toLowerCase();

export default function SalonListingScreen() {
  const params = useLocalSearchParams();
  const { currentLocation, favoriteSalonIds, toggleFavorite } = useCustomer();
  const { state } = useAppData();

  const categorySlug = typeof params.category === 'string' ? params.category : '';
  const activeCategory = useMemo(() => {
    if (!categorySlug) return null;
    return (state.categories || []).find((c) => c.slug === categorySlug) || findCategoryBySlug(categorySlug);
  }, [categorySlug, state.categories]);

  const brandQuery = typeof params.brand === 'string' ? params.brand : '';
  const activeBrand = brandQuery
    ? BRAND_PARTNERS.find((b) => b.name.toLowerCase() === brandQuery.toLowerCase() || b.fullName?.toLowerCase().includes(brandQuery.toLowerCase())) || {
        name: brandQuery,
        offer: 'Special Offer',
        logo: '💎'
      }
    : null;

  const [searchTerm, setSearchTerm] = useState(typeof params.q === 'string' ? params.q : '');
  const [selectedGender, setSelectedGender] = useState('All');
  const [instantOnly, setInstantOnly] = useState(false);
  const [sortBy, setSortBy] = useState('Recommended');

  const salonsWithServices = useMemo(
    () =>
      state.salons.map((salon) => {
        const sLat = salon.lat ?? salon.location?.coordinates?.[1];
        const sLng = salon.lng ?? salon.location?.coordinates?.[0];
        let computedDist = salon.distanceKm;
        if (currentLocation?.lat && currentLocation?.lng && sLat && sLng) {
          computedDist = distanceFromSalon(currentLocation.lat, currentLocation.lng, { lat: sLat, lng: sLng });
          computedDist = Math.round(computedDist * 10) / 10;
        }
        return { ...salon, distanceKm: computedDist, services: state.services.filter((sv) => sv.salonId === salon.id && sv.isActive) };
      }),
    [state.salons, state.services, currentLocation]
  );

  const filteredSalons = useMemo(() => {
    const getCatName = (catId) => {
      const c = state.categories?.find((x) => x.id === catId || x.slug === catId || x.name === catId);
      return c ? c.name : String(catId || '');
    };
    return salonsWithServices
      .filter((salon) => {
        if (!(salon.isVerified && salon.verificationStatus === 'Live')) return false;
        const catKeys = activeCategory ? [activeCategory.name, activeCategory.shortName, activeCategory.slug].map(lc).filter(Boolean) : [];
        const catTags = (activeCategory?.serviceCategories || []).map(lc);
        const matchesCategory =
          !activeCategory ||
          salon.services.some(
            (sv) => catKeys.includes(lc(sv.category)) || catTags.includes(lc(sv.category)) || (sv.subcategory && catTags.includes(lc(sv.subcategory))) || catTags.includes(lc(sv.name || sv.title))
          );
        const term = searchTerm.trim().toLowerCase();
        const matchesSearch =
          !term ||
          (salon.name && salon.name.toLowerCase().includes(term)) ||
          (salon.tagline && salon.tagline.toLowerCase().includes(term)) ||
          (salon.area && salon.area.toLowerCase().includes(term)) ||
          (salon.category && getCatName(salon.category).toLowerCase().includes(term)) ||
          salon.services.some((sv) => (sv.name && sv.name.toLowerCase().includes(term)) || (sv.category && getCatName(sv.category).toLowerCase().includes(term)));
        const sCat = String(salon.category || '').toLowerCase();
        const matchesGender = selectedGender === 'All' || sCat === selectedGender.toLowerCase() || sCat === 'unisex';
        const matchesInstant = !instantOnly || (salon.hasInstantBooking && salon.isInstantBookingEnabled && salon.isStoreOpen);
        const targetCity = currentLocation?.city?.toLowerCase()?.trim();
        const targetArea = currentLocation?.area?.toLowerCase()?.trim();
        const matchesLocation =
          !targetCity ||
          (() => {
            const sCity = (salon.locationCity || salon.city || '').toLowerCase();
            const sArea = (salon.area || '').toLowerCase();
            const sAddr = (salon.address || '').toLowerCase();
            if (sCity && sCity.includes(targetCity)) return true;
            if (targetCity && (sArea.includes(targetCity) || sAddr.includes(targetCity))) return true;
            if (targetArea && (sArea.includes(targetArea) || sAddr.includes(targetArea))) return true;
            return false;
          })();
        return matchesCategory && matchesSearch && matchesGender && matchesInstant && matchesLocation;
      })
      .sort((a, b) => {
        const aBoosted = a.isBoosted || a.isSponsored;
        const bBoosted = b.isBoosted || b.isSponsored;
        if (aBoosted && !bBoosted) return -1;
        if (!aBoosted && bBoosted) return 1;
        if (aBoosted && bBoosted) {
          const aRank = a.boostRank || 999;
          const bRank = b.boostRank || 999;
          if (aRank !== bRank) return aRank - bRank;
        }
        if (currentLocation?.city) {
          const targetCity = currentLocation.city.toLowerCase().trim();
          const aInCity = (a.locationCity || a.city || a.address || a.area || '').toLowerCase().includes(targetCity);
          const bInCity = (b.locationCity || b.city || b.address || b.area || '').toLowerCase().includes(targetCity);
          if (aInCity && !bInCity) return -1;
          if (!aInCity && bInCity) return 1;
        }
        if (sortBy === 'Highest Rated') return b.rating - a.rating;
        if (sortBy === 'Nearest') return (a.distanceKm ?? 99) - (b.distanceKm ?? 99);
        if (sortBy === 'Price Low to High') return a.startingPrice - b.startingPrice;
        if (sortBy === 'Price High to Low') return b.startingPrice - a.startingPrice;
        if (sortBy === 'Best Offers') return (b.offer ? 1 : 0) - (a.offer ? 1 : 0);
        if (a.distanceKm != null && b.distanceKm != null && Math.abs(a.distanceKm - b.distanceKm) > 0.5) return a.distanceKm - b.distanceKm;
        const scoreOf = (x) => x.rating * 20 + Math.min(x.reviewsCount, 500) / 10 + (x.isInstantBookingEnabled ? 15 : 0);
        return scoreOf(b) - scoreOf(a);
      });
  }, [salonsWithServices, activeCategory, searchTerm, selectedGender, instantOnly, sortBy, currentLocation, state.categories]);

  const where = currentLocation?.area || currentLocation?.city;
  const title = activeBrand ? `${activeBrand.name} Certified Salons` : activeCategory ? `${activeCategory.name} in ${where || 'your area'}` : 'Discover Salons & Spas';

  const renderSalon = useCallback(
    ({ item: salon, index }) => {
      const isFav = favoriteSalonIds.includes(salon.id);
      const nextSlotLabel = salon.isInstantBookingEnabled && salon.isStoreOpen ? `Ready in ${salon.instantWaitMinutes} mins` : null;
      const isSponsored = Boolean(salon.isSponsored || salon.isBoosted || index < 2);
      const badgeText = salon.sponsorBadge || `SPONSORED • TOP PICK #${index + 1}`;
      const ratingText = Number(salon.rating) > 0 ? Number(salon.rating).toFixed(1) : 'New';
      const starting = salonStartingPrice(state, salon);
      return (
        <Press scale={0.99} onPress={() => go(`/customer/salons/${salon.id}`)} style={[s.card, isSponsored ? s.cardSponsored : null]}>
          <View style={s.cover}>
            <Img uri={salon.coverImage} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={['transparent', 'transparent', 'rgba(0,0,0,0.6)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
            {isSponsored ? (
              <View style={{ position: 'absolute', top: 8, left: 8, right: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={s.sponsorBadge}>
                  <Sparkles size={10} color={stone[950]} fill={stone[950]} />
                  <Text numberOfLines={1} style={{ fontSize: 8.5, fontWeight: '800', color: stone[950], textTransform: 'uppercase', letterSpacing: 0.4, flexShrink: 1 }}>{badgeText}</Text>
                </View>
                <View style={s.rating}>
                  <Star size={12} color={amber[400]} fill={amber[400]} />
                  <Text style={s.ratingText}>{ratingText}</Text>
                </View>
              </View>
            ) : (
              <View style={[s.rating, { position: 'absolute', top: 8, left: 8, paddingHorizontal: 8, borderRadius: 6 }]}>
                <Star size={12} color={amber[400]} fill={amber[400]} />
                <Text style={s.ratingText}>{ratingText}</Text>
                {salon.reviewsCount > 0 && <Text style={{ fontSize: 9.5, color: stone[300] }}>({salon.reviewsCount})</Text>}
              </View>
            )}
            <Press onPress={() => toggleFavorite(salon.id)} scale={0.9} style={s.fav} accessibilityLabel={isFav ? 'Remove from favorites' : 'Save to favorites'}>
              <Heart size={14} color={isFav ? rose[600] : stone[600]} fill={isFav ? rose[600] : 'transparent'} />
            </Press>
            {salon.offer ? <Text style={s.offer}>{salon.offer}</Text> : null}
            {isSponsored ? (
              <View style={s.perkTag}>
                <Zap size={10} color={emerald[400]} fill={emerald[400]} />
                <Text style={{ fontSize: 9, fontWeight: '800', color: emerald[300] }}>Seat Ready in 15 mins • 20% OFF</Text>
              </View>
            ) : nextSlotLabel ? (
              <View style={[s.perkTag, { backgroundColor: amber[400], borderWidth: 0 }]}>
                <Zap size={10} color={stone[950]} fill={stone[950]} />
                <Text style={{ fontSize: 9.5, fontWeight: '800', color: stone[950] }}>{nextSlotLabel}</Text>
              </View>
            ) : null}
          </View>
          <View style={{ padding: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={{ fontWeight: '700', color: stone[900], fontSize: 15, flexShrink: 1 }}>{salon.name}</Text>
                  {salon.isVerified && <CheckCircle2 size={14} color={emerald[500]} fill="#fff" />}
                </View>
                {salon.tagline ? <Text style={{ fontSize: 11.5, color: stone[500], marginTop: 2, lineHeight: 15 }}>{salon.tagline}</Text> : null}
              </View>
              {salon.distanceKm != null ? (
                <Text style={{ fontSize: 10, fontWeight: '700', color: stone[500], backgroundColor: stone[100], paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, overflow: 'hidden' }}>
                  {Number(salon.distanceKm).toFixed(1)} km
                </Text>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
                <MapPin size={12} color={brand.maroon} />
                <Text numberOfLines={1} style={{ fontSize: 11.5, color: stone[600], flexShrink: 1 }}>{salon.area}</Text>
              </View>
              {starting ? (
                <>
                  <Text style={{ fontSize: 11.5, color: stone[600] }}>•</Text>
                  <Text style={{ fontSize: 11.5, color: stone[600] }}>
                    Starts at <Text style={{ fontSize: 11.5, fontWeight: '700', color: stone[900] }}>₹{starting}</Text>
                  </Text>
                </>
              ) : null}
            </View>
          </View>
          {isSponsored && (
            <View style={s.perkBar}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
                <Sparkles size={14} color={amber[700]} />
                <Text numberOfLines={1} style={{ fontSize: 10, fontWeight: '800', color: amber[950], flexShrink: 1 }}>Sponsored Perk: Free Welcome Head Massage & Beverage</Text>
              </View>
              <Text style={{ fontSize: 8.5, backgroundColor: amber[200], color: amber[950], fontWeight: '800', paddingHorizontal: 6, borderRadius: 4, overflow: 'hidden' }}>Boost Active</Text>
            </View>
          )}
        </Press>
      );
    },
    [favoriteSalonIds, toggleFavorite, state]
  );

  const listHeader = (
    <View style={{ gap: 12 }}>
      {activeBrand && (
        <LinearGradient colors={[purple[950], stone[900], '#78233f']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.brandStrip}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={[s.sponsorBadge, { borderRadius: 9999 }]}>
              <Sparkles size={10} color={stone[950]} fill={stone[950]} />
              <Text style={{ fontSize: 8.5, fontWeight: '800', color: stone[950], textTransform: 'uppercase', letterSpacing: 0.4 }}>Official Brand Store Strip</Text>
            </View>
            <Press onPress={() => router.setParams({ brand: undefined })} style={{ padding: 4 }} accessibilityLabel="Clear brand">
              <X size={14} color={stone[400]} />
            </Press>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 8 }}>
            <Text style={{ fontSize: 30 }}>{activeBrand.logo}</Text>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#fff' }}>{activeBrand.fullName || activeBrand.name} Certified Salons</Text>
              {activeBrand.description ? <Text style={{ fontSize: 10, color: 'rgba(253,230,138,0.9)', marginTop: 2, lineHeight: 13 }}>{activeBrand.description}</Text> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <Text style={{ fontSize: 9, fontWeight: '800', backgroundColor: 'rgba(16,185,129,0.3)', color: emerald[300], paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' }}>
                  {activeBrand.offer} Applied (Code: {activeBrand.couponCode})
                </Text>
                <Text style={{ fontSize: 8.5, color: stone[300] }}>Certified Authentic Salon Services</Text>
              </View>
            </View>
          </View>
        </LinearGradient>
      )}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4, paddingTop: 4 }}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: stone[600] }}>
          {filteredSalons.length} {filteredSalons.length === 1 ? 'salon' : 'salons'} available
        </Text>
        <Text style={{ fontSize: 10, color: emerald[700], fontWeight: '600', backgroundColor: emerald[50], paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, borderWidth: 1, borderColor: emerald[200], overflow: 'hidden' }}>
          Real-Time Slots
        </Text>
      </View>
    </View>
  );

  const listEmpty = (
    <View style={{ gap: 16 }}>
      <View style={{ alignItems: 'center', paddingVertical: 40 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: stone[700] }}>No salons match these filters</Text>
        <Text style={{ fontSize: 11, color: stone[500], marginTop: 4 }}>Try clearing a filter or searching a different service.</Text>
      </View>
      <View style={s.emptyCard}>
        <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: purple[100], alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
          <MapPin size={24} color={brand.maroon} />
        </View>
        <Text style={{ fontWeight: '700', fontSize: 14, color: stone[900], marginBottom: 4, textAlign: 'center' }}>No salons available in {where || 'this location'} yet</Text>
        <Text style={{ fontSize: 11.5, color: stone[500], maxWidth: 320, marginBottom: 16, lineHeight: 18, textAlign: 'center' }}>
          {"We haven't onboarded salons in this specific area yet. Try searching another locality or change your city."}
        </Text>
        <Press onPress={() => go('/customer/location')} style={{ paddingHorizontal: 16, paddingVertical: 8, backgroundColor: brand.maroon, borderRadius: 12 }}>
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>Change Location</Text>
        </Press>
      </View>
    </View>
  );

  return (
    <Screen>
      <View style={s.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <Press onPress={back} style={{ width: 36, height: 36, marginLeft: -6, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Go back">
            <ArrowLeft size={16} color={stone[700]} />
          </Press>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '700', color: stone[900] }}>{title}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
              <MapPin size={12} color={brand.maroon} />
              <Text numberOfLines={1} style={{ fontSize: 11, color: stone[500], flexShrink: 1 }}>{where || 'Location not set'}</Text>
            </View>
          </View>
        </View>
        <View style={{ justifyContent: 'center' }}>
          <Search size={16} color={stone[500]} style={{ position: 'absolute', left: 12, zIndex: 1 }} />
          <TextInput placeholder="Search salon, haircut, beard, facial, spa..." placeholderTextColor={stone[500]} value={searchTerm} onChangeText={setSearchTerm} returnKeyType="search" style={s.search} />
        </View>
        {(activeCategory || activeBrand) && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }} contentContainerStyle={{ gap: 6 }}>
            {activeCategory && (
              <View style={[s.filterBadge, { backgroundColor: 'rgba(136,19,55,0.1)' }]}>
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: brand.maroon }}>{activeCategory.name}</Text>
                <Press onPress={() => router.setParams({ category: undefined })} accessibilityLabel="Clear category">
                  <X size={12} color={brand.maroon} />
                </Press>
              </View>
            )}
            {activeBrand && (
              <View style={[s.filterBadge, { backgroundColor: purple[100], borderWidth: 1, borderColor: purple[300] }]}>
                <Text style={{ fontSize: 10.5 }}>{activeBrand.logo}</Text>
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: purple[900] }}>{activeBrand.name} Partner Salons</Text>
                <Press onPress={() => router.setParams({ brand: undefined })} accessibilityLabel="Clear brand">
                  <X size={12} color={purple[900]} />
                </Press>
              </View>
            )}
          </ScrollView>
        )}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingTop: 8 }} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
          <Press onPress={() => setInstantOnly(!instantOnly)} style={[s.chip, instantOnly ? { backgroundColor: amber[100], borderWidth: 1, borderColor: amber[300] } : null]}>
            <Zap size={12} color={amber[500]} fill={amber[500]} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: instantOnly ? amber[900] : purple[950] }}>Instant Booking</Text>
          </Press>
          {['All', 'Men', 'Women', 'Unisex'].map((g) => (
            <Press key={g} onPress={() => setSelectedGender(g)} style={[s.chip, selectedGender === g ? { backgroundColor: brand.maroon } : null]}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: selectedGender === g ? '#fff' : purple[950] }}>{g}</Text>
            </Press>
          ))}
          <Select
            title="Sort by"
            value={sortBy}
            options={SORTS}
            onChange={setSortBy}
            style={{ backgroundColor: pillBg, borderColor: 'rgba(233,213,255,0.6)', borderRadius: 9999, paddingVertical: 6, gap: 4 }}
            textStyle={{ color: purple[950], flex: 0 }}
          />
        </ScrollView>
      </View>

      <FlatList
        data={filteredSalons}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderSalon}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: BOTTOM_NAV_HEIGHT + 24 }}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={6}
        windowSize={7}
      />
      <BottomNav />
    </Screen>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: headerBg, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: purple[100] },
  search: { paddingLeft: 36, paddingRight: 12, paddingVertical: 9, backgroundColor: '#fff', borderRadius: 12, fontSize: 13.5, color: stone[800], borderWidth: 1, borderColor: 'rgba(233,213,255,0.6)' },
  filterBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 9999 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 9999, backgroundColor: pillBg },
  card: { backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: stone[200] },
  cardSponsored: { borderWidth: 2, borderColor: 'rgba(251,191,36,0.9)', ...shadow.md },
  cover: { height: 144, width: '100%', backgroundColor: stone[100] },
  sponsorBadge: { backgroundColor: amber[400], paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  rating: { backgroundColor: 'rgba(0,0,0,0.75)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { fontSize: 10, fontWeight: '800', color: '#fff' },
  fav: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center', ...shadow.sm },
  offer: { position: 'absolute', bottom: 8, left: 8, backgroundColor: 'rgba(136,19,55,0.95)', color: '#fff', fontSize: 9.5, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  perkTag: { position: 'absolute', bottom: 8, right: 8, backgroundColor: 'rgba(2,44,34,0.8)', borderWidth: 1, borderColor: 'rgba(52,211,153,0.5)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, flexDirection: 'row', alignItems: 'center', gap: 4 },
  perkBar: { borderTopWidth: 1, borderTopColor: 'rgba(253,230,138,0.8)', backgroundColor: 'rgba(255,251,235,0.8)', padding: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  brandStrip: { padding: 14, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(252,211,77,0.8)' },
  emptyCard: { paddingVertical: 48, paddingHorizontal: 16, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.7)', borderRadius: 16, borderWidth: 1, borderColor: purple[100] }
});
