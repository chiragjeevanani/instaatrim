// Port of web components/TopBar.jsx (mobile header: location, Elite, Refer, bell, cart, search).
import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { ShoppingBag, Search, MapPin, ChevronDown, Bell, Crown, Gift } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useCustomer } from '../context/CustomerContext';
import { Text, TextInput } from './ui/Text';
import { Press } from './ui/Press';
import { CustomerNotificationsSheet } from './CustomerNotificationsSheet';
import { go } from '../lib/nav';
import { brand, stone, rose, purple, amber, headerBg } from '../theme';

export const TopBar = () => {
  const { currentLocation, setIsReferModalOpen, setIsEliteModalOpen, cartItems, setIsCartOpen, notifications = [], user } = useCustomer();
  const [query, setQuery] = useState('');
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const runSearch = () => {
    const trimmed = query.trim();
    go(trimmed ? `/customer/salons?q=${encodeURIComponent(trimmed)}` : '/customer/salons');
  };

  const eliteInner = (
    <>
      <Crown size={14} color={user?.is_elite ? stone[900] : '#e1b670'} />
      <Text style={{ fontFamily: 'serif', fontSize: 11, color: user?.is_elite ? stone[900] : '#e1b670' }}>{user?.is_elite ? 'Elite' : 'Get Elite'}</Text>
    </>
  );

  return (
    <>
      <View style={s.header}>
        <View style={s.row}>
          <Press style={s.locBtn} scale={1} onPress={() => go('/customer/location')} accessibilityLabel="Choose location">
            <View style={s.locIcon}>
              <MapPin size={16} color={brand.maroon} strokeWidth={2} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                <Text numberOfLines={1} style={s.locArea}>
                  {currentLocation?.area || 'Set your location'}
                </Text>
                <ChevronDown size={14} color={stone[500]} strokeWidth={2.2} />
              </View>
              <Text numberOfLines={1} style={s.locSub}>
                {currentLocation?.address || currentLocation?.landmark || currentLocation?.city || 'Tap to choose an address'}
              </Text>
            </View>
          </Press>

          <View style={s.actions}>
            <Press onPress={() => setIsEliteModalOpen(true)} accessibilityLabel={user?.is_elite ? 'Elite membership' : 'Buy Elite membership'}>
              {user?.is_elite ? (
                <LinearGradient colors={[amber[400], amber[300]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.elitePill}>
                  {eliteInner}
                </LinearGradient>
              ) : (
                <View style={[s.elitePill, { backgroundColor: '#1e1035' }]}>{eliteInner}</View>
              )}
            </Press>

            <Press onPress={() => setIsReferModalOpen(true)} style={[s.circle, { backgroundColor: '#2e1065' }]} accessibilityLabel="Refer and earn">
              <Gift size={16} color={amber[300]} />
            </Press>

            <Press onPress={() => setIsNotifOpen(true)} style={[s.circle, s.bell]} accessibilityLabel="Notifications">
              <Bell size={16} color={stone[700]} />
              {unreadCount > 0 && (
                <View style={[s.badge, { backgroundColor: brand.maroon }]}>
                  <Text style={[s.badgeText, { color: '#fff', fontWeight: '700' }]}>{unreadCount}</Text>
                </View>
              )}
            </Press>

            {cartItems.length > 0 && (
              <Press onPress={() => setIsCartOpen(true)} style={[s.circle, { backgroundColor: brand.maroon }]} accessibilityLabel="View cart">
                <ShoppingBag size={16} color="#fff" />
                <View style={[s.badge, { backgroundColor: amber[400] }]}>
                  <Text style={[s.badgeText, { color: stone[900], fontWeight: '800' }]}>{cartItems.length}</Text>
                </View>
              </Press>
            )}
          </View>
        </View>

        <View style={s.search}>
          <Search size={16} color={purple[600]} strokeWidth={2} style={{ marginRight: 8 }} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={runSearch}
            returnKeyType="search"
            placeholder="Search salons, haircut, facial…"
            accessibilityLabel="Search salons and services"
            style={s.searchInput}
          />
        </View>
      </View>
      <CustomerNotificationsSheet isOpen={isNotifOpen} onClose={() => setIsNotifOpen(false)} />
    </>
  );
};

const s = StyleSheet.create({
  header: { backgroundColor: headerBg, paddingTop: 10, paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: purple[100], zIndex: 40 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  locBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  locIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: rose[50], borderWidth: 1, borderColor: rose[100], alignItems: 'center', justifyContent: 'center' },
  locArea: { fontWeight: '700', fontSize: 14, color: stone[900], letterSpacing: -0.35, flexShrink: 1 },
  locSub: { fontSize: 11, color: stone[500] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  elitePill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 10, borderRadius: 9999 },
  circle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  bell: { backgroundColor: '#fff', borderWidth: 1, borderColor: purple[100] },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 16, height: 16, paddingHorizontal: 4, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#fff' },
  badgeText: { fontSize: 9 },
  search: { flexDirection: 'row', alignItems: 'center', height: 40, paddingHorizontal: 12, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(233,213,255,0.7)' },
  searchInput: { flex: 1, minWidth: 0, fontSize: 13.5, color: stone[800], paddingVertical: 0 }
});

export default TopBar;
