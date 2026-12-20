import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

// Uses experimental_backgroundImage (radial gradients, New Architecture), so no gradient or SVG library is needed.
export const GLOW = {
  sage: { edge: '#5f7a73', core: '#04040f' },
  orchid: { edge: '#bd709f', core: '#66133f' },
  cobalt: { edge: '#28427f', core: '#02020c' },
  ember: { edge: '#a04b39', core: '#521407' },
};
export type GlowName = keyof typeof GLOW;

type CardProps = {
  glow: GlowName;
  /** Centre of the dark pool. Move it towards where the graphic sits. */
  at?: string;
  size?: string;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

export function GlowCard({ glow, at = '50% 50%', size = '56% 56%', style, children }: CardProps) {
  const { edge, core } = GLOW[glow];
  const pool = `radial-gradient(ellipse ${size} at ${at}, ${core} 28%, ${core}d1 50%, ${core}80 70%, ${core}3d 85%, ${core}00 100%)`;
  return (
    <View style={[styles.card, { backgroundColor: edge, experimental_backgroundImage: pool }, style]}>{children}</View>
  );
}

const SEGMENTS = 11;

/** Semicircle of capsules. value is 0..1. Children sit in the mouth of the arc. */
export function FanGauge({ value, radius = 130, label, children }: { value: number; radius?: number; label: string; children?: React.ReactNode }) {
  const lit = Math.round(Math.min(1, Math.max(0, value)) * SEGMENTS);
  const w = radius * 0.16;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: radius * 2 + w, height: radius + w / 2 }}>
      {Array.from({ length: SEGMENTS }, (_, i) => (
        // Each arm is a full-diameter box centred on the arc's centre, so plain rotation works without transformOrigin.
        <View
          key={i}
          style={[styles.arm, { left: radius, width: w, height: radius * 2, transform: [{ rotate: `${-90 + (180 * i) / (SEGMENTS - 1)}deg` }] }]}>
          <View style={{ width: w, height: radius * 0.36, borderRadius: w / 2, backgroundColor: i < lit ? '#05b095' : '#a3b8b2' }} />
        </View>
      ))}
      <View style={styles.mouth}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 28, borderCurve: 'continuous', padding: 18, overflow: 'hidden' },
  arm: { position: 'absolute', top: 0 },
  mouth: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
});
