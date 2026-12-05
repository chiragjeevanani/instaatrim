// Native replacement for the web <select>: a field that opens a bottom-sheet option list.
import React, { useState } from 'react';
import { View, ScrollView } from 'react-native';
import { ChevronDown, Check } from 'lucide-react-native';
import { Text } from './Text';
import { Press } from './Press';
import { BottomSheet } from './Overlay';
import { brand, stone } from '../../theme';

export const Select = ({ value, options, onChange, placeholder = 'Select', title, style, textStyle }) => {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => String(o.value) === String(value ?? ''));
  return (
    <>
      <Press
        scale={0.99}
        onPress={() => setOpen(true)}
        style={[
          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: stone[200], backgroundColor: '#fff' },
          style
        ]}
        accessibilityLabel={title || placeholder}
      >
        <Text numberOfLines={1} style={[{ fontSize: 12, fontWeight: '700', color: current ? stone[900] : stone[400], flex: 1 }, textStyle]}>
          {current ? current.label : placeholder}
        </Text>
        <ChevronDown size={16} color={stone[500]} />
      </Press>
      <BottomSheet visible={open} onClose={() => setOpen(false)} maxHeightPct={0.6}>
        <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden' }}>
          {title ? (
            <Text style={{ fontSize: 13, fontWeight: '700', color: stone[900], paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 }}>{title}</Text>
          ) : null}
          <ScrollView>
            {options.map((o) => {
              const active = String(o.value) === String(value ?? '');
              return (
                <Press
                  key={String(o.value)}
                  scale={1}
                  onPress={() => {
                    setOpen(false);
                    onChange(o.value);
                  }}
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: stone[100] }}
                >
                  <Text style={{ fontSize: 13, fontWeight: active ? '700' : '500', color: active ? brand.maroon : stone[800], flex: 1 }}>{o.label}</Text>
                  {active ? <Check size={16} color={brand.maroon} /> : null}
                </Press>
              );
            })}
          </ScrollView>
        </View>
      </BottomSheet>
    </>
  );
};

export default Select;
