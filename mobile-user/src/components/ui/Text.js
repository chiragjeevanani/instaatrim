// Text that renders in the web's fonts. Pass plain fontWeight / fontStyle (and
// fontFamily: 'serif' for Playfair Display) in style, exactly like the CSS — this
// maps them onto the loaded font files (Android needs one family per weight).
import React from 'react';
import { Text as RNText, TextInput as RNTextInput, StyleSheet } from 'react-native';
import { fonts, stone } from '../../theme';

const weightKey = (w) => {
  const n = Number(w === 'bold' ? 700 : w === 'normal' || w == null ? 400 : w);
  if (n >= 800) return 800;
  if (n >= 700) return 700;
  if (n >= 600) return 600;
  if (n >= 500) return 500;
  return 400;
};

export const resolveFont = (flat) => {
  const w = weightKey(flat.fontWeight);
  if (flat.fontFamily === 'serif') {
    const italic = flat.fontStyle === 'italic';
    const fam = italic ? fonts.serif['600italic'] : w >= 700 ? fonts.serif[700] : fonts.serif[600];
    return { fontFamily: fam, fontWeight: undefined, fontStyle: undefined };
  }
  if (flat.fontFamily && flat.fontFamily !== 'sans') return {};
  return { fontFamily: fonts.sans[w], fontWeight: undefined };
};

const base = StyleSheet.create({ t: { color: stone[900], fontSize: 14 } });

export const Text = React.forwardRef(({ style, maxFontSizeMultiplier = 1.25, ...rest }, ref) => {
  const flat = StyleSheet.flatten([base.t, style]) || {};
  return <RNText ref={ref} maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest} style={[flat, resolveFont(flat)]} />;
});
Text.displayName = 'Text';

export const TextInput = React.forwardRef(({ style, maxFontSizeMultiplier = 1.25, placeholderTextColor = stone[400], ...rest }, ref) => {
  const flat = StyleSheet.flatten([base.t, style]) || {};
  return (
    <RNTextInput
      ref={ref}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      placeholderTextColor={placeholderTextColor}
      underlineColorAndroid="transparent"
      {...rest}
      style={[flat, resolveFont(flat)]}
    />
  );
});
TextInput.displayName = 'TextInput';

export default Text;
