// Port of web pages/SkincarePage.jsx
import React from 'react';
import { View, FlatList } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Star, ShoppingBag } from 'lucide-react-native';
import { useCustomer } from '../src/context/CustomerContext';
import { BottomNav, BOTTOM_NAV_HEIGHT } from '../src/components/BottomNav';
import { PageHeader } from '../src/components/PageHeader';
import { Screen } from '../src/components/ui/Screen';
import { Text } from '../src/components/ui/Text';
import { Press } from '../src/components/ui/Press';
import { Img } from '../src/components/ui/Img';
import { go } from '../src/lib/nav';
import { brand, stone, purple, amber, pillBg } from '../src/theme';

export default function SkincareScreen() {
  const { skincareItems = [] } = useCustomer();
  const rituals = skincareItems.filter((i) => i.isActive !== false);

  const header = (
    <View style={{ gap: 10, marginBottom: 2 }}>
      <LinearGradient colors={[purple[100], purple[50], '#ede1f5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(233,213,255,0.8)' }}>
        <Text style={{ fontSize: 9, fontWeight: '700', color: brand.maroon, textTransform: 'uppercase', letterSpacing: 0.5 }}>Signature Ritual</Text>
        <Text style={{ fontSize: 20, fontFamily: 'serif', fontWeight: '700', color: stone[900], marginTop: 4, lineHeight: 27 }}>Glass Skin Botanical Facial Rituals</Text>
        <Text style={{ fontSize: 12, color: stone[600], marginTop: 4, lineHeight: 19 }}>Crafted with clean active botanicals to revitalize dull complexion and protect the natural skin barrier.</Text>
        <Press onPress={() => go('/customer/salons')} style={{ marginTop: 12, alignSelf: 'flex-start', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: brand.maroon, borderRadius: 12 }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Explore Treatments</Text>
        </Press>
      </LinearGradient>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 }}>
        <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[500], textTransform: 'uppercase', letterSpacing: 0.5 }}>Curated Formulations</Text>
        <Text style={{ fontSize: 10, color: stone[400] }}>Korean Rituals</Text>
      </View>
    </View>
  );

  return (
    <Screen>
      <PageHeader
        right={
          <Text style={{ fontSize: 9.5, backgroundColor: pillBg, color: purple[950], fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(233,213,255,0.6)' }}>Derm-Approved</Text>
        }
      >
        <Text style={{ fontSize: 8.5, fontWeight: '700', letterSpacing: 1.5, color: stone[500], textTransform: 'uppercase' }}>SOKORA</Text>
        <Text style={{ fontSize: 18, fontFamily: 'serif', fontWeight: '700', color: stone[900], marginTop: 2 }}>Skincare Studio</Text>
      </PageHeader>
      <FlatList
        data={rituals}
        keyExtractor={(r) => String(r.id)}
        ListHeaderComponent={header}
        contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: BOTTOM_NAV_HEIGHT + 24 }}
        renderItem={({ item: r }) => (
          <View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: stone[200], flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Img uri={r.image} style={{ width: 64, height: 64, borderRadius: 8 }} accessibilityLabel={r.title} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Star size={12} color={amber[500]} fill={amber[400]} />
                <Text style={{ fontSize: 10, fontWeight: '700', color: amber[500] }}>{r.rating}</Text>
              </View>
              <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '700', color: stone[900], marginTop: 2 }}>{r.title}</Text>
              <Text numberOfLines={1} style={{ fontSize: 10, color: stone[500], marginTop: 2 }}>{r.subtitle}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 }}>
                <Text style={{ fontSize: 12, fontWeight: '900', color: stone[900] }}>₹{r.price}</Text>
                <Text style={{ fontSize: 9.5, color: stone[400], textDecorationLine: 'line-through' }}>₹{r.originalPrice}</Text>
              </View>
            </View>
            <Press onPress={() => go('/customer/salons')} scale={0.9} accessibilityLabel="Find salons" style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: pillBg, alignItems: 'center', justifyContent: 'center' }}>
              <ShoppingBag size={14} color={brand.maroon} />
            </Press>
          </View>
        )}
      />
      <BottomNav />
    </Screen>
  );
}
