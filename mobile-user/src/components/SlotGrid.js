// Day grid + time-slot grid shared by the Reschedule modal (same look as the web's grids).
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { CheckCircle2, AlertCircle } from 'lucide-react-native';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { brand, stone, rose } from '../theme';

const CHOICE = ['', '1st choice', '2nd choice', '3rd choice'];

export const DayGrid = ({ days, selectedKey, onSelect, activeBg = rose[50] }) => (
  <View style={s.grid}>
    {days.map((d) => {
      const active = selectedKey === d.key;
      return (
        <Press key={d.key} onPress={() => onSelect(d.key)} style={[s.day, active && { borderColor: brand.maroon, backgroundColor: activeBg }]}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: active ? brand.maroon : stone[700] }}>{d.label}</Text>
          <Text style={{ fontSize: 9.5, color: stone[400] }}>{d.sub}</Text>
        </Press>
      );
    })}
  </View>
);

export const SlotGrid = ({ slots, reason, choiceNo, onToggle }) =>
  slots.length === 0 ? (
    <View style={s.empty}>
      <AlertCircle size={14} color={stone[500]} style={{ marginTop: 2 }} />
      <Text style={{ fontSize: 10.5, color: stone[600], flex: 1 }}>{reason}</Text>
    </View>
  ) : (
    <View style={s.grid}>
      {slots.map((slot) => {
        const n = choiceNo(slot);
        const first = n === 1;
        const fg = !slot.available ? stone[400] : first ? '#fff' : n > 1 ? brand.maroon : stone[700];
        return (
          <Press
            key={slot.time}
            disabled={!slot.available}
            onPress={() => onToggle(slot)}
            style={[
              s.slot,
              !slot.available
                ? { borderColor: stone[100], backgroundColor: stone[50], opacity: 0.6 }
                : first
                ? { borderColor: brand.maroon, backgroundColor: brand.maroon }
                : n > 1
                ? { borderColor: brand.maroon, backgroundColor: rose[50] }
                : null
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {first && <CheckCircle2 size={12} color="#fff" />}
              <Text style={{ fontSize: 11, fontWeight: n ? '700' : '500', color: fg }}>{slot.time}</Text>
            </View>
            {n > 0 && <Text style={{ fontSize: 8, textTransform: 'uppercase', letterSpacing: 0.4, fontWeight: '800', color: fg }}>{CHOICE[n]}</Text>}
            {!slot.available && <Text style={{ fontSize: 8.5, fontWeight: '700', color: rose[500], textTransform: 'uppercase' }}>Booked</Text>}
          </Press>
        );
      })}
    </View>
  );

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: { width: '23.4%', paddingVertical: 6, paddingHorizontal: 4, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: stone[200], backgroundColor: '#fff' },
  slot: { width: '31.7%', paddingVertical: 6, paddingHorizontal: 4, borderRadius: 8, alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1, borderColor: stone[200], backgroundColor: '#fff' },
  empty: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: stone[100], borderWidth: 1, borderColor: stone[200], borderRadius: 8, padding: 10 }
});
