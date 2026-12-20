import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Dot, litCount } from '../../lib/dotkit';
import { Theme } from '../../theme/themes';
import { UNLIT } from '../../theme/tokens';

/** Draws dots as plain Views, so no SVG module is needed. Keep a graphic to roughly 100 dots. */
export const Dots = React.memo(function Dots({ dots, width, height, theme }: { dots: Dot[]; width: number; height: number; theme: Theme }) {
  const color = { hi: theme.textPrimary, mid: theme.textSecondary, lo: UNLIT, accent: theme.accent };
  return (
    <View pointerEvents="none" style={{ width, height }}>
      {dots.map((d, i) => (
        <View key={i} style={{ position: 'absolute', left: d.x - d.r, top: d.y - d.r, width: d.r * 2, height: d.r * 2, borderRadius: d.r, backgroundColor: d.c || color[d.t] }} />
      ))}
    </View>
  );
});

const COUNT = 31;
/** Progress as a row of dots. `color` is one colour, or a function of the position (0..1) along the line. `marker` (0..1) lights one dot in the accent colour, for example "today". */
export function DotLine({ share, marker, color, theme }: { share: number; marker?: number; color?: string | ((t: number) => string); theme: Theme }) {
  const on = litCount(share, COUNT);
  const mark = marker === undefined ? -1 : Math.min(COUNT - 1, Math.max(0, Math.round(marker * (COUNT - 1))));
  const lit = (i: number) => (typeof color === 'function' ? color(i / (COUNT - 1)) : color || theme.textPrimary);
  return (
    <View pointerEvents="none" style={styles.line}>
      {Array.from({ length: COUNT }, (_, i) => (
        <View key={i} style={[styles.dot, { backgroundColor: i === mark ? theme.accent : i < on ? lit(i) : UNLIT }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 6 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
});
