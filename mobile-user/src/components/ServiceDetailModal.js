// Port of web components/ServiceDetailModal.jsx — boxed card that expands to full screen.
import React, { useMemo, useEffect } from 'react';
import { Modal, View, ScrollView, Pressable, StyleSheet, Share, LayoutAnimation, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Clock, Star, CheckCircle2, Sparkles, ChevronUp, ArrowLeft, Share2, MapPin, Zap, ShoppingBag, Check, Maximize2, Award, Layers } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { useAppData } from '../shared/store/AppDataProvider';
import { SOCKET_URL } from '../config';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { Img } from './ui/Img';
import { go } from '../lib/nav';
import { brand, stone, amber, emerald, shadow } from '../theme';

const STEPS = [
  { step: '01', title: 'Consultation & Analysis', time: '10 mins', desc: 'Stylist assesses texture and sensitivities to select tailored formulations.' },
  { step: '02', title: 'Deep Cleansing & Steam Prep', time: '15 mins', desc: 'Warm towel treatment and pH-balanced detox cleanse to unclog pores.' },
  { step: '03', title: 'Signature Active Treatment', time: '25 mins', desc: 'Precision active treatment applied with specialized certified techniques.' },
  { step: '04', title: 'Soothing Massage & Shield', time: '10 mins', desc: 'Pressure point relaxation massage followed by antioxidant hydration barrier.' }
];
const STANDARDS = [
  { title: 'Single-Use Sealed Kits', desc: 'Freshly opened in front of you' },
  { title: 'Certified Master Stylists', desc: 'Background & trade verified' },
  { title: 'Dermatologically Tested', desc: 'Zero toxic parabens or sulfates' },
  { title: 'Satisfaction Guaranteed', desc: 'Free fix if not 100% delighted' }
];
const REVIEWS = [
  { name: 'Aarav M.', text: '"Extremely professional service. The salon was immaculate and the therapist explained every step beforehand. Highly recommended!"' },
  { name: 'Sneha K.', text: '"My skin feels so refreshed and glowing! The massage at the end was an absolute bliss. Booking again next month."' }
];

export const ServiceDetailModal = () => {
  const { activeDetailService, serviceModalStage, setServiceModalStage, closeServiceDetail, cartItems, addToCart, setIsCartOpen, setIsSlotPickerOpen } = useCustomer();
  const { state } = useAppData();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const isFullscreen = serviceModalStage === 'fullscreen';
  const isOpen = serviceModalStage === 'modal' || serviceModalStage === 'fullscreen';

  useEffect(() => {
    LayoutAnimation.configureNext(LayoutAnimation.create(300, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.scaleXY));
  }, [isFullscreen]);

  const salon = useMemo(() => {
    if (!activeDetailService) return null;
    return (
      state.salons.find((s) => s.id === activeDetailService.salonId) || {
        id: activeDetailService.salonId || 'sal-1',
        name: activeDetailService.salonName || 'DrimStyle Partner Salon',
        area: activeDetailService.salonArea || activeDetailService.area || '',
        rating: 4.8,
        reviewsCount: 168,
        distanceKm: null,
        hasInstantBooking: true,
        instantWaitMinutes: 15
      }
    );
  }, [activeDetailService, state.salons]);

  const isInCart = useMemo(() => !!activeDetailService && cartItems.some((item) => item.id === activeDetailService.id), [cartItems, activeDetailService]);
  const discountPct = useMemo(() => {
    if (!activeDetailService?.originalPrice || !activeDetailService?.price) return null;
    const pct = Math.round((1 - activeDetailService.price / activeDetailService.originalPrice) * 100);
    return pct > 0 ? pct : null;
  }, [activeDetailService]);
  const eliteSavings = useMemo(() => (activeDetailService?.price ? Math.round(activeDetailService.price * 0.1) : 100), [activeDetailService]);

  if (!isOpen || !activeDetailService) return null;
  const svc = activeDetailService;
  const title = svc.title || svc.name;

  const onBack = () => (isFullscreen ? setServiceModalStage('modal') : closeServiceDetail());
  const handleShare = () => {
    Share.share({ title, message: `Check out ${title} on DrimStyle! ${SOCKET_URL}/customer/salons/${salon.id}` }).catch(() => {});
  };
  const handleBookNowDirect = () => {
    if (!isInCart) addToCart(svc, { id: salon.id, name: salon.name });
    closeServiceDetail();
    setIsSlotPickerOpen(true);
  };
  const onScroll = (e) => {
    if (!isFullscreen && e.nativeEvent.contentOffset.y > 18) setServiceModalStage('fullscreen');
  };

  const cardStyle = isFullscreen
    ? { width, height, borderRadius: 0, paddingTop: insets.top }
    : { width: Math.min(width - 32, 430), height: Math.min(580, height * 0.8), borderRadius: 24 };
  const hasStrike = Number(svc.originalPrice) > Number(svc.price);

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onBack}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,10,9,0.65)' }]} onPress={onBack} accessibilityLabel="Close" />
        <View style={[s.card, cardStyle, shadow['2xl']]}>
          {/* Top bar */}
          <View style={[s.topBar, isFullscreen ? { height: 56, backgroundColor: 'rgba(255,255,255,0.95)' } : { height: 48 }]}>
            {isFullscreen ? (
              <>
                <Press onPress={() => setServiceModalStage('modal')} style={s.circle} accessibilityLabel="Collapse">
                  <ArrowLeft size={16} color={stone[800]} strokeWidth={2.5} />
                </Press>
                <View style={{ flex: 1, minWidth: 0, paddingHorizontal: 10, alignItems: 'center' }}>
                  <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>{title}</Text>
                  <Text numberOfLines={1} style={{ fontSize: 10, color: stone[500], fontWeight: '500' }}>
                    {salon.name}
                    {salon.area ? ` • ${salon.area}` : ''}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Press onPress={handleShare} style={s.circle} accessibilityLabel="Share Service">
                    <Share2 size={14} color={stone[700]} />
                  </Press>
                  <Press onPress={closeServiceDetail} style={s.circle} accessibilityLabel="Close">
                    <X size={16} color={stone[700]} />
                  </Press>
                </View>
              </>
            ) : (
              <>
                <View style={s.catPill}>
                  <Sparkles size={10} color={amber[600]} fill={amber[600]} />
                  <Text style={{ fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5, color: amber[900] }}>{svc.category || 'Service'}</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Press onPress={() => setServiceModalStage('fullscreen')} style={s.expand} accessibilityLabel="Expand to Full Page">
                    <Maximize2 size={12} color={stone[700]} strokeWidth={2.2} />
                    <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[700] }}>Expand</Text>
                  </Press>
                  <Press onPress={closeServiceDetail} style={[s.circle, { width: 28, height: 28 }]} accessibilityLabel="Close">
                    <X size={14} color={stone[600]} />
                  </Press>
                </View>
              </>
            )}
          </View>

          <ScrollView onScroll={onScroll} scrollEventThrottle={32} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, gap: 14 }}>
            <View style={s.hero}>
              <Img uri={svc.image} style={StyleSheet.absoluteFill} />
              <LinearGradient colors={['transparent', 'rgba(12,10,9,0.15)', 'rgba(12,10,9,0.75)']} style={StyleSheet.absoluteFill} />
              {salon.hasInstantBooking && (
                <View style={s.instant}>
                  <Zap size={10} color={stone[950]} fill={stone[950]} />
                  <Text style={{ fontSize: 9, fontWeight: '800', color: stone[950] }}>Instant Ready</Text>
                </View>
              )}
              <View style={{ position: 'absolute', bottom: 10, left: 10, right: 10, flexDirection: 'row', justifyContent: 'space-between' }}>
                <View style={s.stat}>
                  <Star size={12} color={amber[400]} fill={amber[400]} />
                  <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#fff' }}>4.9</Text>
                  <Text style={{ fontSize: 10.5, color: stone[300] }}>(140+ reviews)</Text>
                </View>
                <View style={s.stat}>
                  <Clock size={12} color={stone[300]} />
                  <Text style={{ fontSize: 10.5, color: stone[200] }}>{svc.duration || '60 mins'}</Text>
                </View>
              </View>
            </View>

            <View style={s.box}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: stone[900], lineHeight: 20 }}>{title}</Text>
              <Text style={{ fontSize: 11, color: stone[500], marginTop: 4, lineHeight: 15 }}>
                {svc.description || 'Signature luxury aesthetic treatment performed by certified therapists with medical-grade sterile tools.'}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: stone[100] }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: stone[900] }}>₹{svc.price}</Text>
                {hasStrike && <Text style={{ fontSize: 12, color: stone[400], textDecorationLine: 'line-through', fontWeight: '500' }}>₹{svc.originalPrice}</Text>}
                {discountPct ? (
                  <Text style={{ fontSize: 9.5, fontWeight: '700', color: emerald[800], backgroundColor: emerald[100], paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' }}>{discountPct}% OFF</Text>
                ) : null}
              </View>
              <View style={s.elite}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <Text style={{ fontFamily: 'serif', fontWeight: '700', color: amber[400], fontSize: 12 }}>Elite</Text>
                  <Text style={{ fontSize: 10, color: stone[200], fontWeight: '500', flex: 1 }}>
                    Save extra <Text style={{ fontSize: 10, color: amber[400], fontWeight: '700' }}>₹{eliteSavings}</Text> on this booking
                  </Text>
                </View>
                <Text style={{ fontSize: 9, fontWeight: '700', color: amber[300], textDecorationLine: 'underline' }}>Perk</Text>
              </View>
            </View>

            {!isFullscreen && (
              <Press scale={0.98} onPress={() => setServiceModalStage('fullscreen')} style={s.prompt}>
                <ChevronUp size={14} color={stone[600]} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: stone[800], flexShrink: 1, textAlign: 'center' }}>Scroll down or tap to view full treatment steps & details</Text>
              </Press>
            )}

            <View style={s.box}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View>
                  <Text style={{ fontSize: 9, fontWeight: '800', textTransform: 'uppercase', color: stone[400], letterSpacing: 0.5 }}>Performed At</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>{salon.name}</Text>
                    <CheckCircle2 size={14} color={emerald[600]} fill={emerald[100]} />
                  </View>
                </View>
                <Press
                  onPress={() => {
                    closeServiceDetail();
                    go(`/customer/salons/${salon.id}`);
                  }}
                  style={{ backgroundColor: stone[100], paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '700', color: stone[800] }}>View Salon</Text>
                </Press>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <MapPin size={12} color={stone[400]} />
                  <Text style={s.meta}>{salon.area}</Text>
                </View>
                <Text style={s.meta}>•</Text>
                <Text style={s.meta}>{salon.distanceKm != null ? `${Number(salon.distanceKm).toFixed(1)} km away` : 'Near you'}</Text>
              </View>
            </View>

            <View style={s.box}>
              <View style={s.boxHead}>
                <Layers size={14} color={stone[700]} />
                <Text style={s.boxTitle}>Treatment Steps ({svc.duration || '60 mins'})</Text>
              </View>
              <View style={{ gap: 10 }}>
                {STEPS.map((st, idx) => (
                  <View key={st.step} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingBottom: idx === STEPS.length - 1 ? 0 : 8, borderBottomWidth: idx === STEPS.length - 1 ? 0 : 1, borderBottomColor: stone[100] }}>
                    <Text style={s.stepNo}>{st.step}</Text>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: stone[900] }}>{st.title}</Text>
                        <Text style={{ fontSize: 9, color: stone[400], fontWeight: '500' }}>{st.time}</Text>
                      </View>
                      <Text style={{ fontSize: 10, color: stone[500], marginTop: 2, lineHeight: 13 }}>{st.desc}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            <View style={s.box}>
              <View style={s.boxHead}>
                <Award size={14} color={amber[600]} />
                <Text style={s.boxTitle}>Quality & Hygiene Standards</Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {STANDARDS.map((item) => (
                  <View key={item.title} style={s.std}>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: stone[900], lineHeight: 12 }}>{item.title}</Text>
                    <Text style={{ fontSize: 8.5, color: stone[500], marginTop: 2 }}>{item.desc}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={s.box}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={s.boxTitle}>Verified Customer Reviews</Text>
                <Text style={{ fontSize: 10, fontWeight: '700', color: stone[500] }}>4.9 ★ Rating</Text>
              </View>
              <View style={{ gap: 8 }}>
                {REVIEWS.map((r) => (
                  <View key={r.name} style={[s.std, { width: '100%', padding: 10 }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[900] }}>{r.name}</Text>
                      <Text style={{ fontSize: 10, color: amber[500] }}>★★★★★</Text>
                    </View>
                    <Text style={{ fontSize: 10, color: stone[600], marginTop: 4, lineHeight: 13 }}>{r.text}</Text>
                  </View>
                ))}
              </View>
            </View>
          </ScrollView>

          <View style={[s.bar, isFullscreen && { paddingBottom: Math.max(12, insets.bottom) }]}>
            <View>
              <Text style={{ fontSize: 9, fontWeight: '700', color: stone[400], textTransform: 'uppercase', letterSpacing: 0.5 }}>Total Price</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: stone[900] }}>₹{svc.price}</Text>
                {hasStrike && <Text style={{ fontSize: 10, color: stone[400], textDecorationLine: 'line-through' }}>₹{svc.originalPrice}</Text>}
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {isInCart ? (
                <Press onPress={() => setIsCartOpen(true)} style={[s.btn, { borderWidth: 1, borderColor: emerald[600], backgroundColor: emerald[50] }]}>
                  <Check size={14} color={emerald[800]} strokeWidth={3} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: emerald[800] }}>In Cart</Text>
                </Press>
              ) : (
                <Press onPress={() => addToCart(svc, { id: salon.id, name: salon.name })} style={[s.btn, { backgroundColor: stone[100], borderWidth: 1, borderColor: 'rgba(214,211,209,0.8)' }]}>
                  <ShoppingBag size={14} color={stone[900]} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>Add To Cart</Text>
                </Press>
              )}
              <Press onPress={handleBookNowDirect} style={[s.btn, { backgroundColor: brand.maroon, paddingHorizontal: 14 }, shadow.md]}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#fff' }}>Book Now</Text>
              </Press>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const s = StyleSheet.create({
  card: { backgroundColor: '#faf9f6', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(231,229,228,0.9)' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, backgroundColor: 'rgba(255,255,255,0.85)', borderBottomWidth: 1, borderBottomColor: 'rgba(231,229,228,0.7)' },
  circle: { width: 32, height: 32, borderRadius: 16, backgroundColor: stone[100], alignItems: 'center', justifyContent: 'center' },
  catPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(254,243,199,0.9)', borderWidth: 1, borderColor: 'rgba(252,211,77,0.8)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999 },
  expand: { height: 28, paddingHorizontal: 10, borderRadius: 14, backgroundColor: stone[100], flexDirection: 'row', alignItems: 'center', gap: 4 },
  hero: { width: '100%', aspectRatio: 16 / 10, borderRadius: 16, overflow: 'hidden', backgroundColor: stone[100], borderWidth: 1, borderColor: 'rgba(231,229,228,0.8)' },
  instant: { position: 'absolute', top: 10, left: 10, backgroundColor: amber[400], paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, flexDirection: 'row', alignItems: 'center', gap: 4 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  box: { backgroundColor: '#fff', padding: 14, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(231,229,228,0.8)' },
  boxHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  boxTitle: { fontSize: 12, fontWeight: '700', color: stone[900], textTransform: 'uppercase', letterSpacing: 0.5 },
  elite: { marginTop: 10, backgroundColor: stone[900], borderRadius: 12, padding: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  prompt: { backgroundColor: 'rgba(231,229,228,0.7)', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(214,211,209,0.7)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  meta: { fontSize: 10, color: stone[500], fontWeight: '500' },
  stepNo: { fontSize: 10, fontWeight: '800', color: amber[600], backgroundColor: amber[50], paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(253,230,138,0.6)', overflow: 'hidden' },
  std: { width: '48.5%', backgroundColor: stone[50], padding: 8, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(231,229,228,0.7)' },
  bar: { backgroundColor: 'rgba(255,255,255,0.95)', padding: 12, borderTopWidth: 1, borderTopColor: 'rgba(231,229,228,0.8)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  btn: { height: 36, paddingHorizontal: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }
});

export default ServiceDetailModal;
