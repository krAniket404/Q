import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Theme } from '../../theme/themes';

const SEGMENTS = 11;
export const fanLit = (value: number) => (value > 0 ? Math.max(1, Math.round(Math.min(1, value) * SEGMENTS)) : 0);

/** A half circle of capsules for a score or a share (0..1). It moves in steps of 1/11, so always print the exact number inside it. */
export default function FanGauge({ value, radius = 128, label, color, theme, children }: { value: number; radius?: number; label: string; color?: string; theme: Theme; children?: React.ReactNode }) {
  const lit = fanLit(value);
  const w = radius * 0.16;
  return (
    <View accessible accessibilityLabel={label} style={[styles.wrap, { width: radius * 2 + w, height: radius + w / 2 }]}>
      {Array.from({ length: SEGMENTS }, (_, i) => (
        // Each arm is a full-diameter box centred on the middle of the arc, so plain rotation is enough.
        <View key={i} pointerEvents="none" style={[styles.arm, { left: radius, width: w, height: radius * 2, transform: [{ rotate: `${-90 + (180 * i) / (SEGMENTS - 1)}deg` }] }]}>
          <View style={{ width: w, height: radius * 0.36, borderRadius: w / 2, backgroundColor: i < lit ? color || theme.on : 'rgba(255,255,255,0.30)' }} />
        </View>
      ))}
      <View style={[styles.mouth, { left: radius * 0.42, right: radius * 0.42 }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'center' },
  arm: { position: 'absolute', top: 0 },
  mouth: { position: 'absolute', bottom: 0, alignItems: 'center' },
});
