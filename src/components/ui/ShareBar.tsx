import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Theme } from '../../theme/themes';
import { UNLIT } from '../../theme/tokens';

/** A thin capsule filled to `share` (0..1). Any share above zero shows at least a dot. */
export default function ShareBar({ share, color, theme }: { share: number; color?: string; theme: Theme }) {
  const pct = share > 0 ? Math.max(2, Math.min(share, 1) * 100) : 0;
  return (
    <View pointerEvents="none" style={styles.track}>
      {pct > 0 ? <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color || theme.on }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: 3, backgroundColor: UNLIT, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
