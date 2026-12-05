// Native stand-in for canvas-confetti's single burst (particleCount 60, spread 50, origin y 0.55).
import React, { useEffect, useState } from 'react';
import { Animated, View, StyleSheet, useWindowDimensions, Easing } from 'react-native';

const COLORS = ['#26ccff', '#a25afd', '#ff5e7e', '#88ff5a', '#fcff42', '#ffa62d', '#ff36ff'];

const makePieces = (count, spread) =>
  Array.from({ length: count }).map((_, i) => {
    const angle = ((-90 + (Math.random() - 0.5) * spread) * Math.PI) / 180;
    const velocity = 260 + Math.random() * 220;
    return {
      key: i,
      color: COLORS[i % COLORS.length],
      dx: Math.cos(angle) * velocity,
      dy: Math.sin(angle) * velocity,
      rot: (Math.random() - 0.5) * 720,
      size: 6 + Math.random() * 4
    };
  });

export const Confetti = ({ count = 60, spread = 50, originY = 0.55 }) => {
  const { width, height } = useWindowDimensions();
  const progress = useState(() => new Animated.Value(0))[0];
  // Random burst generated once per mount.
  const [pieces] = useState(() => makePieces(count, spread));

  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [progress]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p) => (
        <Animated.View
          key={p.key}
          style={{
            position: 'absolute',
            left: width / 2,
            top: height * originY,
            width: p.size,
            height: p.size * 0.6,
            backgroundColor: p.color,
            opacity: progress.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
              // up first, then gravity pulls it down past the start point
              { translateY: progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, p.dy * 0.8, p.dy * 0.8 + 380] }) },
              { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.rot}deg`] }) }
            ]
          }}
        />
      ))}
    </View>
  );
};

export default Confetti;
