// Port of web components/HoldCountdown.jsx — visible slot-hold timer.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Timer } from 'lucide-react-native';
import { formatCountdown, msUntil } from '../shared/lib/time';
import { Text } from './ui/Text';
import { amber, red } from '../theme';

export const HoldCountdown = ({ expiresAt, onExpire }) => {
  const [remaining, setRemaining] = useState(msUntil(expiresAt));

  useEffect(() => {
    const tick = () => {
      const left = msUntil(expiresAt);
      setRemaining(left);
      if (left <= 0) onExpire?.();
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, onExpire]);

  const isLow = remaining < 60000;
  const fg = isLow ? red[700] : amber[900];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999, backgroundColor: isLow ? red[100] : amber[100], alignSelf: 'flex-start' }}>
      <Timer size={12} color={fg} />
      <Text style={{ fontSize: 10.5, fontWeight: '700', color: fg }}>Slot held — {formatCountdown(remaining)}</Text>
    </View>
  );
};

export default HoldCountdown;
