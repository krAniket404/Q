import React, { useRef, useState, useEffect } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { move } from '../../theme/motion';
import { useReduceMotion } from '../../hooks/useReduceMotion';

type Listener = (color: string) => void;
let listener: Listener | null = null;

/** Call just before the theme changes, with the colour of the room being left. The new room then appears from behind it. */
export function veil(color: string) { listener?.(color); }

/** Covers the screen in the old background colour for one frame, then fades away on the one curve. A theme change never flashes. */
export default function ThemeVeil() {
  const reduceMotion = useReduceMotion();
  const o = useRef(new Animated.Value(0)).current;
  const [color, setColor] = useState('#000');
  useEffect(() => {
    listener = c => {
      if (reduceMotion) return;
      setColor(c);
      o.setValue(1);
      move(o, 0).start();
    };
    return () => { listener = null; };
  }, [reduceMotion, o]);
  return <Animated.View testID="theme-veil" pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: o, zIndex: 50 }]} />;
}
