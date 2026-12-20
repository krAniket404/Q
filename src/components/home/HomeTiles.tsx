import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Money from '../ui/Money';
import Text from '../ui/Text';
import { GlowName, glowStyle } from '../../theme/glows';
import { Theme } from '../../theme/themes';
import { RADIUS, TypeScale } from '../../theme/tokens';

export interface TileData { id: string; label: string; glow: GlowName; value: string; rupee?: boolean; unit?: string; words?: boolean }

/** Small glowing tiles, two to a row: a name and one value. Tapping one opens everything behind it. */
export default function HomeTiles({ tiles, onOpen, theme }: { tiles: TileData[]; onOpen: (id: string) => void; theme: Theme }) {
  return (
    <View style={styles.grid}>
      {tiles.map((t, i) => (
        <Pressable key={t.id} accessibilityRole="button" accessibilityLabel={`${t.label}: ${t.rupee ? '₹' : ''}${t.value}${t.unit ? ` ${t.unit}` : ''}. Open details`} onPress={() => onOpen(t.id)}
          style={({ pressed }) => [styles.tile, glowStyle(t.glow, theme, i % 4 === 3 ? '74% 50%' : undefined), { opacity: pressed ? 0.75 : 1 }]}>
          <Text numberOfLines={1} style={[styles.label, { color: theme.textPrimary }]}>{t.label}</Text>
          {t.words
            ? <Text numberOfLines={2} style={[styles.words, { color: theme.textPrimary }]}>{t.value.replace(/^The /, '')}</Text>
            : <Money size={TypeScale.value} rupee={!!t.rupee} unit={t.unit} theme={theme}>{t.value}</Money>}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  tile: { flexBasis: '46%', flexGrow: 1, minHeight: 132, borderRadius: RADIUS, borderCurve: 'continuous', padding: 18, justifyContent: 'space-between', overflow: 'hidden' },
  label: { fontSize: TypeScale.label },
  words: { fontSize: TypeScale.lead, lineHeight: 25 },
});
