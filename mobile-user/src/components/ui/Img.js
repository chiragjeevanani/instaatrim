// Remote image with the web SafeImage behaviour: empty/broken src → a plain stone placeholder
// (never a broken-image icon). Uses expo-image for caching.
import React, { useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { stone } from '../../theme';

export const Img = ({ uri, style, contentFit = 'cover', placeholderColor = stone[100], ...rest }) => {
  const [failed, setFailed] = useState(false);
  const src = typeof uri === 'string' ? uri.trim() : uri;
  if (!src || failed) return <View style={[style, { backgroundColor: placeholderColor }]} />;
  return (
    <Image
      source={typeof src === 'string' ? { uri: src } : src}
      style={[{ backgroundColor: placeholderColor }, style]}
      contentFit={contentFit}
      transition={150}
      onError={() => setFailed(true)}
      {...rest}
    />
  );
};

export default Img;
