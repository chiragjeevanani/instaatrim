// Pressable with the web's `active:scale-95` feel, an Android ripple-free press
// state and a minimum 44dp hit area (hitSlop) for small controls.
import React from 'react';
import { Pressable } from 'react-native';

export const Press = ({ style, scale = 0.96, disabled, hitSlop = 6, children, ...rest }) => (
  <Pressable
    accessibilityRole={rest.accessibilityRole || 'button'}
    disabled={disabled}
    hitSlop={hitSlop}
    {...rest}
    style={({ pressed }) => [
      typeof style === 'function' ? style({ pressed }) : style,
      pressed && !disabled ? { transform: [{ scale }], opacity: 0.92 } : null
    ]}
  >
    {children}
  </Pressable>
);

export default Press;
