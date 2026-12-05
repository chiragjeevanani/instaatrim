// Port of web components/ChooseSalonModal.jsx — pick which salon's version of a service goes to the cart.
import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { X, Clock, MapPin, Star, Store } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { formatDuration } from '../shared/store/selectors';
import { BottomSheet } from './ui/Overlay';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { brand, stone, amber, emerald } from '../theme';

// Cards show the offer price (display only); the cart gets the plain service and applies the offer itself
 
const forCart = ({ offerDeal, options, groupKey, salonCount, ...service }) => service;

export const ChooseSalonModal = ({ group, onClose }) => {
  const { addToCart, cartItems } = useCustomer();
  if (!group) return null;

  const pick = (opt) => {
    addToCart(forCart(opt), { id: opt.salonId, name: opt.salonName });
    onClose();
  };

  return (
    <BottomSheet visible={!!group} onClose={onClose} backdrop="rgba(0,0,0,0.5)">
      <View style={s.sheet}>
        <View style={s.head}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: brand.maroon, textTransform: 'uppercase', letterSpacing: 0.5 }}>Choose a Salon</Text>
            <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '700', color: stone[900] }}>{group.name || group.title}</Text>
            <Text style={{ fontSize: 11, color: stone[500] }}>{group.salonCount > 1 ? `Available at ${group.salonCount} salons near you` : 'Available at 1 salon near you'}</Text>
          </View>
          <Press onPress={onClose} style={{ padding: 6 }} accessibilityLabel="Close">
            <X size={16} color={stone[400]} />
          </Press>
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
          {group.options.map((opt) => {
            const inCart = cartItems.some((i) => i.id === opt.id);
            const deal = opt.offerDeal;
            return (
              <View key={opt.id} style={s.row}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Store size={14} color={brand.maroon} />
                    <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '700', color: stone[900], flexShrink: 1 }}>{opt.salonName}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2, flexWrap: 'wrap' }}>
                    {opt.salonArea ? (
                      <View style={s.meta}>
                        <MapPin size={12} color={stone[500]} />
                        <Text style={s.metaText}>{opt.salonArea}</Text>
                      </View>
                    ) : null}
                    <View style={s.meta}>
                      <Star size={12} color={amber[400]} fill={amber[400]} />
                      <Text style={s.metaText}>{Number(opt.salonRating) > 0 ? Number(opt.salonRating).toFixed(1) : 'New'}</Text>
                    </View>
                    <View style={s.meta}>
                      <Clock size={12} color={stone[500]} />
                      <Text style={s.metaText}>{formatDuration(opt.duration)}</Text>
                    </View>
                  </View>
                  {deal ? (
                    <View style={{ marginTop: 4 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                        <Text style={{ fontWeight: '800', fontSize: 13, color: stone[900] }}>₹{deal.finalPrice}</Text>
                        <Text style={{ fontSize: 10, color: stone[400], textDecorationLine: 'line-through' }}>₹{deal.basePrice}</Text>
                        <Text style={{ fontSize: 9.5, fontWeight: '700', color: emerald[700] }}>{deal.label}</Text>
                      </View>
                      {deal.offerCashback > 0 && (
                        <Text style={{ fontSize: 9.5, fontWeight: '700', color: amber[700] }}>₹{deal.savings} off now + ₹{deal.offerCashback} in wallet</Text>
                      )}
                    </View>
                  ) : (
                    <Text style={{ marginTop: 4, fontWeight: '800', fontSize: 13, color: stone[900] }}>₹{opt.price}</Text>
                  )}
                </View>
                <Press onPress={() => pick(opt)} style={[s.btn, { backgroundColor: inCart ? emerald[600] : brand.maroon }]}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#fff' }}>{inCart ? 'Add 1 more' : 'Select'}</Text>
                </Press>
              </View>
            );
          })}
        </ScrollView>
        <Text style={{ paddingHorizontal: 20, paddingBottom: 16, paddingTop: 4, fontSize: 10, color: stone[400] }}>
          Prices are set by each salon. Adding from a different salon starts a new cart.
        </Text>
      </View>
    </BottomSheet>
  );
};

const s = StyleSheet.create({
  sheet: { width: '100%', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '100%' },
  head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: stone[100] },
  row: { borderWidth: 1, borderColor: stone[200], borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  metaText: { fontSize: 10.5, color: stone[500] },
  btn: { height: 32, paddingHorizontal: 14, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }
});

export default ChooseSalonModal;
