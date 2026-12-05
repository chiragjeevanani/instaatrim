// Port of web components/EliteStrip.jsx — black "Elite" membership strip.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { api } from '../shared/services/api';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { stone, amber } from '../theme';

const base = { fontSize: 11, fontWeight: '500', color: stone[200] };
const hl = { fontSize: 11, color: amber[400], fontWeight: '700' };

export const EliteStrip = () => {
  const { setIsEliteModalOpen, user } = useCustomer();
  const [config, setConfig] = useState(null);

  useEffect(() => {
    api.campaigns
      .elite()
      .then((data) => data && setConfig(data))
      .catch(() => {});
  }, []);

  const title = config?.title || 'Elite';
  let body;
  if (user?.is_elite) {
    body = (
      <Text style={base}>
        You are an Elite member! <Text style={hl}>10% OFF</Text> applied.
      </Text>
    );
  } else if (!config || !config.discountText) {
    body = (
      <Text style={base}>
        Get <Text style={hl}>10% OFF</Text> on all bookings
      </Text>
    );
  } else {
    const parts = String(config.discountText).split(/(10% OFF|\d+% OFF)/g);
    body = (
      <Text style={base}>
        {parts.map((part, i) =>
          part.includes('% OFF') ? (
            <Text key={i} style={hl}>
              {part}
            </Text>
          ) : (
            part
          )
        )}
      </Text>
    );
  }

  return (
    <View style={{ marginTop: 14, paddingHorizontal: 16 }}>
      <Press
        scale={0.985}
        onPress={() => setIsEliteModalOpen(true)}
        style={{ backgroundColor: '#000', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
          <Text style={{ fontFamily: 'serif', fontWeight: '700', color: amber[400], letterSpacing: 0.3, fontSize: 13 }}>{title}</Text>
          <View style={{ flex: 1 }}>{body}</View>
        </View>
        <ChevronRight size={14} color={stone[400]} strokeWidth={2.2} />
      </Press>
    </View>
  );
};

export default EliteStrip;
