// Port of web components/CustomerNotificationsSheet.jsx — right-side panel with alerts.
import React, { useEffect, useState } from 'react';
import { Modal, View, ScrollView, Pressable, Animated, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, X } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { brand, stone, purple, amber, shadow } from '../theme';

const dateLabel = (n) =>
  n.createdAt && !isNaN(new Date(n.createdAt))
    ? new Date(n.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    : n.time || 'Recent';

export const CustomerNotificationsSheet = ({ isOpen, onClose }) => {
  const { notifications = [], markNotificationRead } = useCustomer();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const panelW = Math.min(width, 384);
  const x = useState(() => new Animated.Value(panelW))[0];

  useEffect(() => {
    if (isOpen) {
      x.setValue(panelW);
      Animated.spring(x, { toValue: 0, damping: 25, stiffness: 250, useNativeDriver: true }).start();
    }
  }, [isOpen, panelW, x]);

  if (!isOpen) return null;
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close notifications" />
        <Animated.View style={[s.panel, { width: panelW, transform: [{ translateX: x }] }]}>
          <View style={[s.header, { paddingTop: 16 + insets.top }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Bell size={16} color={amber[400]} />
              <Text style={{ fontWeight: '700', fontSize: 14, color: '#fff' }}>Notifications & Alerts</Text>
            </View>
            <Press onPress={onClose} accessibilityLabel="Close">
              <X size={16} color={stone[400]} />
            </Press>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 12 }}>
            {notifications.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 80 }}>
                <Bell size={32} color={stone[400]} style={{ opacity: 0.3, marginBottom: 8 }} />
                <Text style={{ fontSize: 12, color: stone[400] }}>You have no new alerts right now.</Text>
              </View>
            ) : (
              notifications.map((n) => (
                <Press
                  key={n.id}
                  scale={0.99}
                  onPress={() => markNotificationRead(n.id)}
                  style={[s.item, n.isRead ? { backgroundColor: '#fff', borderColor: 'rgba(231,229,228,0.8)' } : { backgroundColor: 'rgba(243,232,255,0.6)', borderColor: purple[200] }]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <Text numberOfLines={1} style={{ fontWeight: '700', fontSize: 12, color: stone[900], flex: 1 }}>{n.title}</Text>
                    <Text style={{ fontSize: 10, color: stone[400], fontFamily: 'monospace' }}>{dateLabel(n)}</Text>
                  </View>
                  <Text style={{ fontSize: 11, lineHeight: 18, color: stone[700] }}>{n.message}</Text>
                </Press>
              ))
            )}
          </ScrollView>

          <View style={[s.footer, { paddingBottom: 12 + insets.bottom }]}>
            <Press onPress={onClose} style={s.closeBtn}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>Close</Text>
            </Press>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const s = StyleSheet.create({
  panel: { backgroundColor: '#fbf9fc', height: '100%', ...shadow['2xl'] },
  header: { padding: 16, borderBottomWidth: 1, borderBottomColor: purple[100], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: stone[900] },
  item: { padding: 14, borderRadius: 16, borderWidth: 1, gap: 6 },
  footer: { padding: 12, borderTopWidth: 1, borderTopColor: purple[100], backgroundColor: '#fff' },
  closeBtn: { width: '100%', paddingVertical: 8, backgroundColor: brand.maroon, borderRadius: 12, alignItems: 'center' }
});

export default CustomerNotificationsSheet;
