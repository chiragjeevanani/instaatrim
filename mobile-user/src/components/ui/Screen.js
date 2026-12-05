// Page shell: the web's `bg-gradient-to-b from-[#f8f4fb] via-[#f3ebf8] to-[#ede1f5]`
// full-height column, with safe-area handling for the status bar.
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pageGradient } from '../../theme';

export const Screen = ({ children, style, topInset = true, background }) => {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, background ? { backgroundColor: background } : null]}>
      {!background && <LinearGradient colors={pageGradient} style={StyleSheet.absoluteFill} />}
      <View style={[{ flex: 1, paddingTop: topInset ? insets.top : 0 }, style]}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: pageGradient[0] } });

export default Screen;
