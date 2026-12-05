// Port of web pages/SalonProfilePage.jsx — cover, instant banner, info, offers, menu, team, reviews.
import React, { useState, useMemo, useEffect } from 'react';
import { View, ScrollView, ActivityIndicator, Linking, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Star, MapPin, Clock, Phone, CheckCircle2, Heart, Zap, ShoppingBag, Plus, Check, Shield, MessageSquareText } from 'lucide-react-native';
import { useAppData } from '../../src/shared/store/AppDataProvider';
import { useCustomer } from '../../src/context/CustomerContext';
import { api } from '../../src/shared/services/api';
import { getBestOfferForService, liveOffersForSalon, offerScopeText, offerPercentOn, dayWiseText } from '../../src/shared/lib/offers';
import { reviewSummary, salonHoursLabel, salonPhone, formatDuration } from '../../src/shared/store/selectors';
import { parseHoursRange, nowMinutesOfDay } from '../../src/shared/lib/time';
import { SlotPickerModal } from '../../src/components/SlotPickerModal';
import { BookingFlowModal } from '../../src/components/BookingFlowModal';
import { SalonTeamSection } from '../../src/components/SalonTeamSection';
import { Text } from '../../src/components/ui/Text';
import { Press } from '../../src/components/ui/Press';
import { Img } from '../../src/components/ui/Img';
import { back } from '../../src/lib/nav';
import { brand, stone, purple, amber, emerald, rose, pageGradient, pillBg, shadow } from '../../src/theme';

export default function SalonProfileScreen() {
  const { salonId } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const { state } = useAppData();
  const { favoriteSalonIds, toggleFavorite, cartItems, addToCart, cartSummary, setIsCartOpen, setIsSlotPickerOpen, bookingSlot, openServiceDetail } = useCustomer();

  const salon = state.salons.find((x) => x.id === salonId) || state.salons[0];
  const services = useMemo(
    () => state.services.filter((x) => (String(x.salonId) === String(salon?.id) || (salon?._id && String(x.salonId) === String(salon._id))) && x.isActive !== false),
    [state.services, salon]
  );
  const reviews = useMemo(() => state.reviews.filter((r) => r.salonId === salon?.id), [state.reviews, salon?.id]);
  const summary = useMemo(() => reviewSummary(reviews), [reviews]);

  useEffect(() => {
    if (salon?.id) {
      api.services.listBySalon(salon.id).catch(() => {});
      api.reviews.listBySalon(salon.id).catch(() => {});
      api.offers.listLive().catch(() => {});
    }
  }, [salon?.id]);

  const [activeCategory, setActiveCategory] = useState('All');
  const [activeSubcategory, setActiveSubcategory] = useState('All');
  const categories = ['All', ...new Set(services.map((x) => x.category).filter(Boolean))];
  const categoryServices = activeCategory === 'All' ? services : services.filter((x) => x.category === activeCategory);
  const subcategories = activeCategory === 'All' ? [] : [...new Set(categoryServices.map((x) => String(x.subcategory || '').trim()).filter(Boolean))];
  const filteredServices = activeSubcategory === 'All' ? categoryServices : categoryServices.filter((x) => String(x.subcategory || '').trim() === activeSubcategory);

  const isOpenNow = useMemo(() => {
    if (!salon?.isStoreOpen) return false;
    const { openMin, closeMin, closed } = parseHoursRange(salonHoursLabel(salon));
    if (closed) return false;
    const nowMin = nowMinutesOfDay();
    return nowMin >= openMin && nowMin <= closeMin;
  }, [salon]);

  if (!salon) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: pageGradient[0] }}>
        <ActivityIndicator color={brand.maroon} size="large" />
      </View>
    );
  }

  const isFav = favoriteSalonIds.includes(salon.id);
  const instantReady = salon.hasInstantBooking && salon.isInstantBookingEnabled && salon.isStoreOpen;
  const offers = liveOffersForSalon(salon._id || salon.id, state.offers || []);
  const hours = salonHoursLabel(salon);
  const phone = salonPhone(salon);

  return (
    <View style={{ flex: 1 }}>
      <LinearGradient colors={pageGradient} style={StyleSheet.absoluteFill} />
      <ScrollView contentContainerStyle={{ paddingBottom: cartItems.length > 0 ? 110 + insets.bottom : 32 + insets.bottom }}>
        {/* Hero */}
        <View style={{ height: 240 + insets.top, backgroundColor: stone[900] }}>
          <Img uri={salon.coverImage} style={[StyleSheet.absoluteFill, { opacity: 0.85 }]} placeholderColor={stone[900]} />
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.25)', 'rgba(0,0,0,0.8)']} style={StyleSheet.absoluteFill} />
          <View style={{ position: 'absolute', top: insets.top + 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
            <Press onPress={back} style={s.heroBtn} accessibilityLabel="Go back">
              <ArrowLeft size={16} color={stone[900]} />
            </Press>
            <Press onPress={() => toggleFavorite(salon.id)} style={s.heroBtn} accessibilityLabel={isFav ? 'Remove from saved' : 'Save salon'}>
              <Heart size={16} color={isFav ? rose[600] : stone[700]} fill={isFav ? rose[600] : 'transparent'} />
            </Press>
          </View>
          <View style={{ position: 'absolute', bottom: 12, left: 14, right: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontSize: 20, fontWeight: '700', color: '#fff', letterSpacing: -0.4, lineHeight: 24, flexShrink: 1 }}>{salon.name}</Text>
              {salon.isVerified && <CheckCircle2 size={16} color={emerald[400]} fill="#fff" />}
            </View>
            {salon.tagline ? <Text style={{ fontSize: 12, color: stone[300], marginTop: 2 }}>{salon.tagline}</Text> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: amber[400], paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                <Star size={12} color={stone[950]} fill={stone[950]} />
                <Text style={{ fontSize: 10, fontWeight: '800', color: stone[950] }}>{Number(salon.rating) > 0 ? Number(salon.rating).toFixed(1) : 'New'}</Text>
                {salon.reviewsCount > 0 && <Text style={{ fontSize: 10, color: stone[950] }}>({salon.reviewsCount})</Text>}
              </View>
              {salon.distanceKm != null ? <Text style={{ fontSize: 11, color: stone[300] }}>{Number(salon.distanceKm).toFixed(1)} km</Text> : null}
              <Text style={{ fontSize: 11, color: stone[300] }}>•</Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: isOpenNow ? emerald[300] : stone[400] }}>{isOpenNow ? 'Open Now' : 'Closed'}</Text>
            </View>
          </View>
        </View>

        {salon.hasInstantBooking && (
          <View style={[s.instant, instantReady ? { backgroundColor: 'rgba(255,251,235,0.9)', borderBottomColor: 'rgba(253,230,138,0.8)' } : { backgroundColor: stone[100], borderBottomColor: stone[200] }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: instantReady ? amber[400] : stone[300] }}>
                <Zap size={12} color={instantReady ? stone[900] : stone[600]} fill={instantReady ? stone[900] : stone[600]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: instantReady ? amber[950] : stone[600] }}>{instantReady ? 'Instant Booking Ready' : 'Instant Booking Unavailable'}</Text>
                <Text style={{ fontSize: 9.5, color: instantReady ? amber[800] : stone[500] }}>
                  {instantReady ? `Seat ready in ${salon.instantWaitMinutes} mins` : !salon.isStoreOpen ? 'Salon is currently closed' : 'Partner has paused instant bookings'}
                </Text>
              </View>
            </View>
            {instantReady && (
              <Press onPress={() => setIsSlotPickerOpen(true)} style={{ backgroundColor: amber[400], paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                <Text style={{ fontSize: 10, fontWeight: '700', color: stone[950] }}>{bookingSlot.type === 'Instant' ? 'Instant Active' : 'Book Instant'}</Text>
              </Press>
            )}
          </View>
        )}

        <View style={s.info}>
          {salon.address ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
              <MapPin size={14} color={brand.maroon} style={{ marginTop: 2 }} />
              <Text style={s.infoText}>{salon.address}</Text>
            </View>
          ) : null}
          {hours ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Clock size={14} color={stone[500]} />
              <Text style={s.infoText}>{hours}</Text>
            </View>
          ) : null}
          {phone ? (
            <Press scale={1} onPress={() => Linking.openURL(`tel:${phone.replace(/\s/g, '')}`).catch(() => {})} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessibilityLabel={`Call ${phone}`}>
              <Phone size={14} color={stone[500]} />
              <Text style={s.infoText}>{phone}</Text>
            </Press>
          ) : null}
          <View style={{ paddingTop: 8, borderTopWidth: 1, borderTopColor: stone[100] }}>
            <Text style={s.upper}>Amenities & Hygiene</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
              {(salon.amenities || []).map((am, i) => (
                <View key={i} style={s.amenity}>
                  <Shield size={10} color={brand.maroon} />
                  <Text style={{ fontSize: 11, color: stone[700], fontWeight: '500' }}>{am}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {salon.images?.length > 1 && (
          <View style={{ backgroundColor: '#fff', paddingTop: 10, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(231,229,228,0.7)' }}>
            <Text style={[s.sectionTitle, { paddingHorizontal: 14, marginBottom: 8 }]}>Gallery</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
              {salon.images.map((img, i) => (
                <Img key={i} uri={img} style={{ height: 96, width: 128, borderRadius: 12, borderWidth: 1, borderColor: stone[200] }} accessibilityLabel={`${salon.name} ${i + 1}`} />
              ))}
            </ScrollView>
          </View>
        )}

        {offers.length > 0 && (
          <LinearGradient colors={[emerald[50], '#fff']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.offers}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: emerald[800], textTransform: 'uppercase', letterSpacing: 0.5 }}>🏷️ Offers at this salon</Text>
            {offers.map((o) => {
              const dw = dayWiseText(o);
              const days = !dw && Array.isArray(o.applicableDays) && o.applicableDays.length > 0 && o.applicableDays.length < 7 ? o.applicableDays.join(', ') : null;
              return (
                <View key={o.id || o._id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#fff', backgroundColor: emerald[600], paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' }}>{offerPercentOn(o)}% OFF</Text>
                  <Text style={{ fontSize: 11.5, color: stone[700], lineHeight: 15, flex: 1 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: stone[900] }}>{o.title}</Text> — on {offerScopeText(o)}
                    {o.validTill ? <Text style={{ fontSize: 11.5, color: stone[400] }}> • till {o.validTill}</Text> : null}
                    {dw ? <Text style={{ fontSize: 11.5, color: stone[400] }}> • {dw}</Text> : days ? <Text style={{ fontSize: 11.5, color: stone[400] }}> • {days}</Text> : null}
                  </Text>
                </View>
              );
            })}
            <Text style={{ fontSize: 10, color: stone[500] }}>Discount is applied automatically when you add the service.</Text>
          </LinearGradient>
        )}

        <View style={{ marginTop: 8, backgroundColor: '#fff', paddingTop: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(231,229,228,0.7)' }}>
          <View style={{ paddingHorizontal: 14, marginBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[s.sectionTitle, { fontSize: 13 }]}>Services Catalog</Text>
            <Text style={{ fontSize: 10.5, fontWeight: '600', color: brand.maroon }}>{filteredServices.length} items</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 14, paddingBottom: 10 }} style={{ borderBottomWidth: 1, borderBottomColor: stone[100] }}>
            {categories.map((cat) => (
              <Press
                key={cat}
                onPress={() => {
                  setActiveCategory(cat);
                  setActiveSubcategory('All');
                }}
                style={[s.tab, activeCategory === cat && { backgroundColor: brand.maroon }]}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: activeCategory === cat ? '#fff' : purple[950] }}>{cat}</Text>
              </Press>
            ))}
          </ScrollView>
          {subcategories.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 14, paddingVertical: 8 }} style={{ borderBottomWidth: 1, borderBottomColor: stone[100], backgroundColor: 'rgba(250,250,249,0.6)' }}>
              {['All', ...subcategories].map((sub) => (
                <Press key={sub} onPress={() => setActiveSubcategory(sub)} style={[s.subTab, activeSubcategory === sub && { borderColor: brand.maroon }]}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: activeSubcategory === sub ? brand.maroon : stone[600] }}>{sub === 'All' ? `All ${activeCategory}` : sub}</Text>
                </Press>
              ))}
            </ScrollView>
          )}
          {filteredServices.length === 0 && <Text style={{ padding: 14, fontSize: 11, color: stone[500] }}>No active services in this category right now.</Text>}
          {filteredServices.map((service, i) => {
            const isInCart = cartItems.some((item) => item.id === service.id);
            const deal = getBestOfferForService(service, salon._id || salon.id, state.offers || []);
            return (
              <Press
                key={service.id}
                scale={1}
                onPress={() => openServiceDetail && openServiceDetail({ ...service, salonId: salon.id, salonName: salon.name })}
                style={({ pressed }) => [s.svc, i > 0 && { borderTopWidth: 1, borderTopColor: stone[100] }, pressed && { backgroundColor: 'rgba(250,250,249,0.8)' }]}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontSize: 13.5, fontWeight: '700', color: stone[900], lineHeight: 18 }}>{service.name}</Text>
                  {service.description ? (
                    <Text numberOfLines={2} style={{ fontSize: 11.5, color: stone[500], marginTop: 2, lineHeight: 15 }}>{service.description}</Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Clock size={12} color={stone[500]} />
                      <Text style={{ fontSize: 11, color: stone[500], fontWeight: '500' }}>{formatDuration(service.duration)}</Text>
                    </View>
                    <Text style={{ fontSize: 12, color: stone[300] }}>•</Text>
                    {deal ? (
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, flexWrap: 'wrap' }}>
                        <Text style={{ fontWeight: '800', fontSize: 12, color: emerald[700] }}>₹{deal.finalPrice}</Text>
                        <Text style={{ fontSize: 10, color: stone[400], textDecorationLine: 'line-through' }}>₹{deal.basePrice}</Text>
                        <Text style={{ fontSize: 9, fontWeight: '800', color: '#fff', backgroundColor: emerald[600], paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, overflow: 'hidden' }}>{deal.label}</Text>
                      </View>
                    ) : (
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                        <Text style={{ fontWeight: '800', fontSize: 12, color: stone[900] }}>₹{service.price}</Text>
                        {Number(service.originalPrice) > Number(service.price) && <Text style={{ fontSize: 10, color: stone[400], textDecorationLine: 'line-through' }}>₹{service.originalPrice}</Text>}
                      </View>
                    )}
                  </View>
                </View>
                {isInCart ? (
                  <Press onPress={() => setIsCartOpen(true)} style={[s.addBtn, { borderColor: emerald[600], backgroundColor: emerald[50] }]}>
                    <Check size={12} color={emerald[700]} strokeWidth={2.5} />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: emerald[700] }}>Added</Text>
                  </Press>
                ) : (
                  <Press onPress={() => addToCart(service, salon)} style={[s.addBtn, { borderColor: brand.maroon, backgroundColor: 'rgba(255,241,242,0.6)', paddingHorizontal: 14 }]}>
                    <Plus size={12} color={brand.maroon} strokeWidth={2.5} />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: brand.maroon }}>Add</Text>
                  </Press>
                )}
              </Press>
            );
          })}
        </View>

        <SalonTeamSection salonId={salon._id || salon.id} />

        <View style={{ marginTop: 8, backgroundColor: '#fff', paddingTop: 12, paddingBottom: 16, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(231,229,228,0.7)' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <Text style={s.sectionTitle}>Reviews ({summary.total})</Text>
            {summary.total > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Star size={12} color={amber[400]} fill={amber[400]} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: stone[800] }}>{summary.average}</Text>
              </View>
            )}
          </View>
          {reviews.length === 0 ? (
            <Text style={{ fontSize: 11, color: stone[500] }}>No reviews yet — be the first to book and rate this salon.</Text>
          ) : (
            <View style={{ gap: 10 }}>
              {reviews.map((rev) => (
                <View key={rev.id} style={s.review}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>{rev.customerName}</Text>
                      {rev.verifiedBooking && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: emerald[100], paddingHorizontal: 6, borderRadius: 9999 }}>
                          <CheckCircle2 size={10} color={emerald[800]} />
                          <Text style={{ fontSize: 8.5, color: emerald[800], fontWeight: '700' }}>Verified Booking</Text>
                        </View>
                      )}
                    </View>
                    <View style={{ flexDirection: 'row' }}>
                      {[...Array(Math.max(0, Math.round(Number(rev.rating) || 0)))].map((_, idx) => (
                        <Star key={idx} size={12} color={amber[500]} fill={amber[400]} strokeWidth={1.8} />
                      ))}
                    </View>
                  </View>
                  <Text style={{ fontSize: 10.5, color: stone[600], lineHeight: 14 }}>{`"${rev.comment}"`}</Text>
                  {rev.reply ? (
                    <View style={s.reply}>
                      <MessageSquareText size={12} color={brand.maroon} style={{ marginTop: 2 }} />
                      <Text style={{ fontSize: 9.5, color: purple[950], flex: 1 }}>
                        <Text style={{ fontSize: 9.5, fontWeight: '600', color: brand.maroon }}>Salon Owner Response: </Text>
                        {rev.reply}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {cartItems.length > 0 && (
        <View style={[s.cartBar, { paddingBottom: Math.max(10, insets.bottom) }]}>
          <View>
            <Text style={{ fontSize: 10, color: stone[500], fontWeight: '500' }}>
              {cartItems.length} {cartItems.length === 1 ? 'service' : 'services'} added
            </Text>
            <Text style={{ fontSize: 14, fontWeight: '800', color: stone[900] }}>₹{cartSummary.finalAmount}</Text>
          </View>
          <Press onPress={() => setIsCartOpen(true)} scale={0.985} style={{ paddingVertical: 10, paddingHorizontal: 20, backgroundColor: brand.maroon, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <ShoppingBag size={14} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>View Cart & Book</Text>
          </Press>
        </View>
      )}

      <BookingFlowModal salonId={salon.id} />
      <SlotPickerModal salonId={salon.id} />
    </View>
  );
}

const s = StyleSheet.create({
  heroBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center', ...shadow.sm },
  instant: { paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, gap: 8 },
  info: { padding: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: 'rgba(231,229,228,0.7)', gap: 8 },
  infoText: { fontSize: 12, color: stone[600], flex: 1 },
  upper: { fontSize: 10, fontWeight: '700', color: stone[400], marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  amenity: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: stone[100], paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999, borderWidth: 1, borderColor: stone[200] },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: stone[900], textTransform: 'uppercase', letterSpacing: 0.5 },
  offers: { marginTop: 8, marginBottom: 8, borderWidth: 1, borderColor: emerald[200], paddingHorizontal: 14, paddingVertical: 12, gap: 6 },
  tab: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 9999, backgroundColor: pillBg },
  subTab: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 9999, borderWidth: 1, borderColor: stone[200], backgroundColor: '#fff' },
  svc: { padding: 14, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  addBtn: { height: 32, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  review: { padding: 10, backgroundColor: 'rgba(250,250,249,0.8)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(231,229,228,0.7)', gap: 6 },
  reply: { padding: 8, backgroundColor: 'rgba(250,245,255,0.7)', borderRadius: 8, borderWidth: 1, borderColor: 'rgba(233,213,255,0.5)', flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  cartBar: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 12, paddingTop: 10, backgroundColor: 'rgba(255,255,255,0.95)', borderTopWidth: 1, borderTopColor: stone[200], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, ...shadow.nav }
});
