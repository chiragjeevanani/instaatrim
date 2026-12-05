// Modal shells replacing the web's fixed-inset overlays + framer-motion cards.
//   <CenterModal>  — centred card (Refer & Earn, Elite, Support, Rate & Review …)
//   <BottomSheet>  — sheet from the bottom (cart, slot picker, reschedule, booking flow …)
// Both close on backdrop tap and on the Android back button (onRequestClose).
import React, { useEffect, useState } from 'react';
import { Modal, View, Pressable, Animated, StyleSheet, KeyboardAvoidingView, Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const useEntrance = (visible) => {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (visible) {
      v.setValue(0);
      Animated.timing(v, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    }
  }, [visible, v]);
  return v;
};

export const CenterModal = ({ visible, onClose, children, backdrop = 'rgba(0,0,0,0.6)', maxWidth = 360, padding = 16, dismissable = true }) => {
  const anim = useEntrance(visible);
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => dismissable && onClose?.()}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: backdrop, opacity: anim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => dismissable && onClose?.()} accessibilityLabel="Close" />
        </Animated.View>
        <View style={[styles.center, { padding }]} pointerEvents="box-none">
          <Animated.View
            style={{
              width: '100%',
              maxWidth,
              opacity: anim,
              transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) }]
            }}
          >
            {children}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export const BottomSheet = ({ visible, onClose, children, backdrop = 'rgba(0,0,0,0.6)', maxHeightPct = 0.85, style }) => {
  const anim = useEntrance(visible);
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => onClose?.()}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: backdrop, opacity: anim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => onClose?.()} accessibilityLabel="Close" />
        </Animated.View>
        <View style={styles.bottom} pointerEvents="box-none">
          <Animated.View
            style={[
              {
                width: '100%',
                maxHeight: height * maxHeightPct,
                paddingBottom: insets.bottom,
                transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }],
                opacity: anim
              },
              style
            ]}
          >
            {children}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bottom: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' }
});
