// Port of web pages/TrendsPage.jsx
import React from 'react';
import { View, FlatList } from 'react-native';
import { Flame } from 'lucide-react-native';
import { useCustomer } from '../src/context/CustomerContext';
import { BottomNav, BOTTOM_NAV_HEIGHT } from '../src/components/BottomNav';
import { PageHeader } from '../src/components/PageHeader';
import { Screen } from '../src/components/ui/Screen';
import { Text } from '../src/components/ui/Text';
import { Press } from '../src/components/ui/Press';
import { Img } from '../src/components/ui/Img';
import { go } from '../src/lib/nav';
import { brand, stone, pink } from '../src/theme';

export default function TrendsScreen() {
  const { trendsItems = [] } = useCustomer();
  const trends = trendsItems.filter((t) => t.isActive !== false);

  return (
    <Screen>
      <PageHeader>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Flame size={12} color={pink[600]} fill={pink[600]} />
          <Text style={{ fontSize: 9, fontWeight: '700', color: pink[700], textTransform: 'uppercase', letterSpacing: 1.5 }}>HOT PICKS</Text>
        </View>
        <Text style={{ fontSize: 18, fontFamily: 'serif', fontWeight: '700', color: stone[900], marginTop: 2 }}>K-Beauty Trends</Text>
      </PageHeader>
      <FlatList
        data={trends}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: BOTTOM_NAV_HEIGHT + 24 }}
        renderItem={({ item: t }) => (
          <Press scale={0.99} onPress={() => go('/customer/salons')} style={{ backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: stone[200] }}>
            <View style={{ height: 160, width: '100%', backgroundColor: stone[100] }}>
              <Img uri={t.image} style={{ width: '100%', height: '100%' }} accessibilityLabel={t.title} />
              {t.tag ? (
                <Text style={{ position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(28,25,23,0.8)', color: '#fff', fontSize: 9.5, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, overflow: 'hidden' }}>{t.tag}</Text>
              ) : null}
              {t.reads ? (
                <Text style={{ position: 'absolute', bottom: 8, right: 8, backgroundColor: 'rgba(255,255,255,0.9)', color: stone[800], fontSize: 9, fontWeight: '700', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' }}>{t.reads}</Text>
              ) : null}
            </View>
            <View style={{ padding: 12 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: stone[900], fontFamily: 'serif', lineHeight: 21 }}>{t.title}</Text>
              <Text style={{ fontSize: 12, color: stone[500], marginTop: 4, lineHeight: 19 }}>{t.desc}</Text>
              <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: stone[100], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ color: brand.maroon, fontWeight: '700', fontSize: 11 }}>Explore Salons</Text>
                <Text style={{ color: brand.maroon, fontWeight: '700', fontSize: 12 }}>→</Text>
              </View>
            </View>
          </Press>
        )}
      />
      <BottomNav />
    </Screen>
  );
}
