// Port of web components/BottomNav.jsx: floating cart bar + 5-tab bottom navigation.
// Rendered inside each tab page (like the web), so it sits at the bottom of the screen.
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Store, Sparkles, Calendar, User, ShoppingBag, ChevronRight } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { brand, stone, amber, shadow } from '../theme';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', path: '/', icon: Home, exact: true },
  { id: 'salons', label: 'Salons', path: '/salons', icon: Store },
  { id: 'offers', label: 'Offers', path: '/trends', icon: Sparkles },
  { id: 'bookings', label: 'Bookings', path: '/bookings', icon: Calendar },
  { id: 'account', label: 'Account', path: '/account', icon: User }
];

// Height of the nav without the safe-area inset; pages pad their scroll content by this.
export const BOTTOM_NAV_HEIGHT = 64;

export const BottomNav = () => {
  const pathname = usePathname() || '/';
  const insets = useSafeAreaInsets();
  const { cartItems, cartSummary, setIsCartOpen } = useCustomer();
  const navBottomPad = Math.max(12, insets.bottom);

  return (
    <>
      {cartItems.length > 0 && (
        <View style={[s.cartWrap, { bottom: 56 + navBottomPad }]} pointerEvents="box-none">
          <Press scale={0.98} onPress={() => setIsCartOpen(true)} style={s.cartBar} accessibilityLabel="View cart">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={s.cartIcon}>
                <ShoppingBag size={20} color="#fff" />
                <View style={s.cartCount}>
                  <Text style={{ fontSize: 10, fontWeight: '800', color: stone[900] }}>{cartItems.reduce((acc, item) => acc + (item.quantity || 1), 0)}</Text>
                </View>
              </View>
              <View>
                <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.8)', fontWeight: '500' }}>Cart Subtotal</Text>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>₹{cartSummary.subtotal}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: '#fff' }}>View Cart</Text>
              <ChevronRight size={16} color="#fff" />
            </View>
          </Press>
        </View>
      )}

      <View style={[s.nav, { paddingBottom: navBottomPad }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.exact ? pathname === '/' : pathname.startsWith(item.path);
            const color = isActive ? brand.maroon : stone[500];
            return (
              <Press
                key={item.id}
                scale={1}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={item.label}
                onPress={() => {
                  if (!isActive) router.navigate(item.path);
                }}
                style={s.item}
              >
                <Icon size={20} color={color} strokeWidth={isActive ? 2.2 : 1.8} style={{ marginBottom: 4, transform: [{ scale: isActive ? 1.05 : 1 }] }} />
                <Text style={{ fontSize: 11, lineHeight: 12, letterSpacing: -0.25, color, fontWeight: isActive ? '600' : '500' }}>{item.label}</Text>
                <View style={{ height: 8, alignItems: 'center', justifyContent: 'center' }}>
                  {isActive && <View style={s.dot} />}
                </View>
              </Press>
            );
          })}
        </View>
      </View>
    </>
  );
};

const s = StyleSheet.create({
  cartWrap: { position: 'absolute', left: 0, right: 0, paddingHorizontal: 16, zIndex: 40, elevation: 9 },
  cartBar: { backgroundColor: brand.maroon, borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', ...shadow.lg },
  cartIcon: { width: 40, height: 40, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  cartCount: { position: 'absolute', top: -4, right: -4, backgroundColor: amber[400], width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  nav: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.97)', borderTopWidth: 1, borderTopColor: 'rgba(231,229,228,0.9)', paddingHorizontal: 12, paddingTop: 8, zIndex: 50, ...shadow.nav },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: brand.maroon }
});

export default BottomNav;
