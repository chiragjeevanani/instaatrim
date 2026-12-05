// Port of web components/AudienceToggle.jsx — All Services | Women | Men pill switcher.
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Sparkles, Scissors, Heart } from 'lucide-react-native';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { brand, purple, amber, pillBg } from '../theme';

const OPTIONS = [
  { id: 'all', label: 'All Services', icon: Sparkles },
  { id: 'women', label: 'Women', icon: Heart },
  { id: 'men', label: 'Men', icon: Scissors }
];

export const AudienceToggle = ({ selected = 'all', onChange }) => (
  <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }}>
    <View style={s.wrap}>
      {OPTIONS.map((opt) => {
        const isSelected = selected === opt.id;
        const Icon = opt.icon;
        return (
          <Press
            key={opt.id}
            scale={0.97}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onChange && onChange(opt.id)}
            style={[s.opt, isSelected && { backgroundColor: brand.maroon }]}
          >
            <Icon size={14} color={isSelected ? amber[300] : purple[700]} />
            <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '700', letterSpacing: -0.3, color: isSelected ? '#fff' : purple[950] }}>
              {opt.label}
            </Text>
          </Press>
        );
      })}
    </View>
  </View>
);

const s = StyleSheet.create({
  wrap: { backgroundColor: pillBg, padding: 4, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(233,213,255,0.6)', flexDirection: 'row', alignItems: 'center', gap: 4 },
  opt: { flex: 1, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }
});

export default AudienceToggle;
