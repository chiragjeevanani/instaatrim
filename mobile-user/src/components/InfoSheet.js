// Port of web shared/components/InfoSheet.jsx — small in-brand bottom sheet.
import React from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { X } from 'lucide-react-native';
import { BottomSheet } from './ui/Overlay';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { brand, stone, pageGradient, purple } from '../theme';

export const InfoSheet = ({ isOpen, onClose, icon, title, children }) => (
  <BottomSheet visible={!!isOpen} onClose={onClose}>
    <LinearGradient colors={pageGradient} style={{ borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16, gap: 12, borderTopWidth: 1, borderColor: 'rgba(233,213,255,0.8)' }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(233,213,255,0.6)', paddingBottom: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
          {icon ? (
            <View style={{ width: 32, height: 32, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: purple[100] }}>{icon}</View>
          ) : null}
          <Text style={{ fontWeight: '700', color: stone[900], fontSize: 14, flex: 1 }}>{title}</Text>
        </View>
        <Press onPress={onClose} style={{ padding: 4 }} accessibilityLabel="Close">
          <X size={16} color={stone[500]} />
        </Press>
      </View>
      <View style={{ gap: 8 }}>{typeof children === 'string' ? <Text style={{ fontSize: 12, color: stone[700], lineHeight: 19 }}>{children}</Text> : children}</View>
    </LinearGradient>
  </BottomSheet>
);

export const infoText = { fontSize: 12, color: stone[700], lineHeight: 19 };
export const infoIconColor = brand.maroon;

export default InfoSheet;
