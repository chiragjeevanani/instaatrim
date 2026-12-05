// Port of web pages/AccountPage.jsx
import React, { useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { User, Crown, MapPin, Heart, Gift, HelpCircle, Shield, FileText, LogOut, ChevronRight, Sparkles, Phone, Mail, MessageCircle, LifeBuoy, Edit3, Wallet } from 'lucide-react-native';
import { COMPANY_CREDIT } from '../src/shared/data/company';
import { useCustomer } from '../src/context/CustomerContext';
import { BottomNav, BOTTOM_NAV_HEIGHT } from '../src/components/BottomNav';
import { InfoSheet, infoText } from '../src/components/InfoSheet';
import { CustomerSupportModal } from '../src/components/CustomerSupportModal';
import { Screen } from '../src/components/ui/Screen';
import { Text } from '../src/components/ui/Text';
import { Press } from '../src/components/ui/Press';
import { go } from '../src/lib/nav';
import { useLightStatusBar } from '../src/lib/useLightStatusBar';
import { brand, stone, purple, amber, emerald, pink, indigo } from '../src/theme';

const Row = ({ icon: Icon, iconBg, iconFg, title, sub, onPress, last }) => (
  <Press scale={0.99} onPress={onPress} style={[s.row, !last && s.rowDivider]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
      <View style={[s.rowIcon, { backgroundColor: iconBg }]}>
        <Icon size={14} color={iconFg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700', color: stone[900], fontSize: 12 }}>{title}</Text>
        <Text style={{ fontSize: 10, color: stone[500] }}>{sub}</Text>
      </View>
    </View>
    <ChevronRight size={14} color={stone[400]} />
  </Press>
);

const Tile = ({ icon: Icon, bg, fg, label, onPress }) => (
  <Press onPress={onPress} style={s.tile}>
    <View style={[s.tileIcon, { backgroundColor: bg }]}>
      <Icon size={14} color={fg} />
    </View>
    <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[800] }}>{label}</Text>
  </Press>
);

const InfoRow = ({ icon: Icon, children }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.7)', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: purple[100] }}>
    <Icon size={14} color={brand.maroon} />
    <Text style={[infoText, { flex: 1 }]}>{children}</Text>
  </View>
);

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  useLightStatusBar();
  const { user, logout, currentLocation, favoriteSalonIds, setIsReferModalOpen, setIsEliteModalOpen, fetchMyProfile } = useCustomer();
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);

  useEffect(() => {
    if (fetchMyProfile) fetchMyProfile();
  }, [fetchMyProfile]);

  const handleLogoutOrLogin = async () => {
    if (user?.isLoggedIn) await logout();
    go('/customer/auth');
  };

  return (
    <Screen topInset={false}>
      <ScrollView contentContainerStyle={{ paddingBottom: BOTTOM_NAV_HEIGHT + 24 }}>
        <View style={[s.header, { paddingTop: insets.top + 16 }]}>
          <View style={s.glow} pointerEvents="none" />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
              <LinearGradient colors={[amber[400], amber[200]]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={s.avatar}>
                <Text style={{ fontWeight: '700', fontSize: 18, color: stone[950] }}>{user?.name ? user.name.charAt(0) : 'U'}</Text>
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '700', color: '#fff', flexShrink: 1 }}>{user?.name || 'DrimStyle Guest'}</Text>
                  {user?.isElite && (
                    <View style={s.elitePill}>
                      <Crown size={10} color={stone[950]} fill={stone[950]} />
                      <Text style={{ fontWeight: '900', fontSize: 8.5, color: stone[950], textTransform: 'uppercase', letterSpacing: 0.6 }}>Elite</Text>
                    </View>
                  )}
                </View>
                <Text style={{ fontSize: 11, color: stone[400], marginTop: 2 }}>{user?.phone ? `+91 ${user.phone}` : 'Sign in to access perks'}</Text>
                <Text numberOfLines={1} style={{ fontSize: 10, color: stone[400] }}>{user?.email || 'guest@drimstyle.com'}</Text>
              </View>
            </View>
            <Press onPress={() => go('/customer/profile')} style={s.editBtn}>
              <Edit3 size={14} color={amber[300]} />
              <Text style={{ color: stone[200], fontSize: 11, fontWeight: '600' }}>Edit</Text>
            </Press>
          </View>

          <Press scale={0.99} onPress={() => setIsEliteModalOpen(true)} style={s.eliteBanner}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <View style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: 'rgba(251,191,36,0.2)', alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={14} color={amber[300]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: amber[300] }}>DrimStyle Elite Club</Text>
                <Text style={{ fontSize: 9.5, color: stone[300] }}>Enjoy 10% Extra OFF on salon services</Text>
              </View>
            </View>
            <ChevronRight size={14} color={stone[400]} />
          </Press>
        </View>

        <LinearGradient colors={[amber[500], amber[600]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.walletCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
              <Wallet size={20} color="#fff" />
            </View>
            <View>
              <Text style={{ fontSize: 10, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase', color: amber[100] }}>Wallet Cashback Balance</Text>
              <Text style={{ fontSize: 20, fontWeight: '900', color: '#fff', marginTop: 2 }}>₹{user?.wallet_balance || 0}</Text>
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 9.5, backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, overflow: 'hidden', fontWeight: '500', color: '#fff' }}>Auto-redeemable 50%</Text>
            <Text style={{ fontSize: 9, color: amber[100], marginTop: 4 }}>Valid on next booking</Text>
          </View>
        </LinearGradient>

        <View style={{ padding: 14, gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Tile icon={FileText} bg={purple[100]} fg={brand.maroon} label="Bookings" onPress={() => go('/customer/bookings')} />
            <Tile icon={Heart} bg={amber[50]} fg={amber[700]} label={`Saved (${favoriteSalonIds.length})`} onPress={() => go('/customer/salons')} />
            <Tile icon={Gift} bg={emerald[50]} fg={emerald[700]} label="Refer & Earn" onPress={() => setIsReferModalOpen(true)} />
          </View>

          <View style={s.group}>
            <View style={[s.row, s.rowDivider, { backgroundColor: 'rgba(255,251,235,0.4)' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={[s.rowIcon, { backgroundColor: amber[100] }]}>
                  <Wallet size={14} color={amber[800]} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: stone[900], fontSize: 12 }}>DrimStyle Wallet</Text>
                  <Text style={{ fontSize: 10, color: amber[700], fontWeight: '500' }}>Promotional credits • Max 50% redemption per transaction</Text>
                </View>
              </View>
              <Text style={{ fontSize: 12, fontWeight: '900', color: amber[700], backgroundColor: 'rgba(254,243,199,0.8)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' }}>₹{user?.wallet_balance || 0}</Text>
            </View>
            <Row icon={User} iconBg={purple[50]} iconFg={brand.maroon} title="Edit Personal Profile" sub="Name, mobile, email, gender & birthday" onPress={() => go('/customer/profile')} />
            <Row icon={MapPin} iconBg={pink[50]} iconFg={brand.maroon} title="Salon Visit Location" sub={currentLocation?.area || currentLocation?.city || 'Location not set'} onPress={() => go('/customer/location')} />
            <Row icon={LifeBuoy} iconBg={indigo[50]} iconFg={indigo[700]} title="Raise Support Ticket" sub="Fast dispute resolution & refund assistance" onPress={() => setIsTicketModalOpen(true)} />
            <Row icon={HelpCircle} iconBg={amber[50]} iconFg={amber[700]} title="Customer Helpline & FAQs" sub="Contact details & operating hours" onPress={() => setIsSupportOpen(true)} />
            <Row icon={Shield} iconBg={emerald[50]} iconFg={emerald[700]} title="Privacy Policy" sub="How we collect, use & protect your data" onPress={() => go('/customer/privacy-policy')} />
            <Row icon={FileText} iconBg={purple[50]} iconFg={purple[700]} title="Terms & Conditions" sub="Rules for using DrimStyle" onPress={() => go('/customer/terms')} last />
          </View>

          <Press onPress={handleLogoutOrLogin} scale={0.98} style={s.logout}>
            <LogOut size={14} color={stone[500]} />
            <Text style={{ fontWeight: '700', fontSize: 12, color: stone[700] }}>{user?.isLoggedIn ? 'Log Out of DrimStyle' : 'Log In / Register'}</Text>
          </Press>
          <Text style={{ paddingTop: 4, textAlign: 'center', fontSize: 10, color: stone[400], lineHeight: 14 }}>
            © {new Date().getFullYear()} DrimStyle. All rights reserved.{'\n'}
            {COMPANY_CREDIT}.
          </Text>
        </View>
      </ScrollView>

      <BottomNav />
      <CustomerSupportModal isOpen={isTicketModalOpen} onClose={() => setIsTicketModalOpen(false)} />
      <InfoSheet isOpen={isSupportOpen} onClose={() => setIsSupportOpen(false)} icon={<HelpCircle size={16} color={brand.maroon} />} title="Customer Support & FAQs">
        <InfoRow icon={Phone}>
          Toll-Free: <Text style={[infoText, { fontWeight: '700' }]}>1800-200-8899</Text> (9 AM – 9 PM, all days)
        </InfoRow>
        <InfoRow icon={Mail}>support@drimstyle.com</InfoRow>
        <InfoRow icon={MessageCircle}>Live chat is available inside any active booking.</InfoRow>
        <View style={{ paddingTop: 4, gap: 6 }}>
          <Text style={[infoText, { fontWeight: '700', color: stone[800] }]}>Frequently asked</Text>
          {[
            ['Can I cancel for free?', 'Yes, up to 1 hour before your slot.'],
            ['How does Instant Booking work?', 'The salon confirms a chair the moment you book — no waiting for approval.'],
            ['Is payment refunded on cancellation?', 'Full refund within the free window; see the cancellation policy at checkout.']
          ].map(([q, a]) => (
            <Text key={q} style={[infoText, { color: stone[600] }]}>
              <Text style={[infoText, { fontWeight: '700', color: stone[800] }]}>{q}</Text> {a}
            </Text>
          ))}
        </View>
      </InfoSheet>
    </Screen>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: stone[900], paddingHorizontal: 16, paddingBottom: 14, borderBottomLeftRadius: 16, borderBottomRightRadius: 16, overflow: 'hidden' },
  glow: { position: 'absolute', top: -20, right: -20, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(107,33,168,0.25)' },
  avatar: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  elitePill: { backgroundColor: amber[400], paddingHorizontal: 6, paddingVertical: 2, borderRadius: 9999, flexDirection: 'row', alignItems: 'center', gap: 2 },
  editBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', flexDirection: 'row', alignItems: 'center', gap: 6 },
  eliteBanner: { marginTop: 12, backgroundColor: 'rgba(41,37,36,0.9)', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: 'rgba(251,191,36,0.25)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  walletCard: { marginHorizontal: 14, marginTop: 12, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tile: { flex: 1, backgroundColor: '#fff', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(231,229,228,0.8)', alignItems: 'center' },
  tileIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  group: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(231,229,228,0.8)', overflow: 'hidden' },
  row: { padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: stone[100] },
  rowIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  logout: { width: '100%', paddingVertical: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: stone[300], borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }
});
