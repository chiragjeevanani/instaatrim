// The sticky light header with a back arrow shared by Skincare / Trends (web: bg-[#f8f4fb]/95 border-b border-purple-100).
import React from 'react';
import { View } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { Press } from './ui/Press';
import { back } from '../lib/nav';
import { stone, purple, headerBg } from '../theme';

export const PageHeader = ({ children, right }) => (
  <View style={{ backgroundColor: headerBg, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: purple[100], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
      <Press onPress={back} accessibilityLabel="Go back" style={{ width: 36, height: 36, marginLeft: -6, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}>
        <ArrowLeft size={16} color={stone[700]} strokeWidth={2} />
      </Press>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
    {right}
  </View>
);

export default PageHeader;
