import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Text from '../ui/Text';
import { Theme } from '../../theme/themes';
import { DIM, TypeScale } from '../../theme/tokens';
import { categoryLook } from '../../theme/categoryColors';

const PLOT = 120;
export const compact = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1).replace('.0', '')}k` : `${Math.round(v)}`);
const short = (c: string) => c.split(/[ &]/)[0];

interface Props {
  categories: string[]; spent: { [k: string]: number }; budgets: { [k: string]: number }; theme: Theme; onSelect: (c: string) => void;
}

function Tower({ cat, value, limit, scale, theme, onPress }: { cat: string; value: number; limit: number; scale: number; theme: Theme; onPress: () => void }) {
  const over = limit > 0 && value >= limit;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${cat}: ₹${Math.round(value)} spent, limit ₹${Math.round(limit)}${over ? ', over limit' : ''}. View transactions`}
      onPress={onPress} style={({ pressed }) => [styles.col, { opacity: pressed ? 0.6 : 1 }]}>
      <View style={styles.plot}>
        {limit > 0 ? <View style={[styles.bar, styles.track, { height: Math.max(10, (limit / scale) * PLOT) }]} /> : null}
        <View style={[styles.bar, { height: Math.max(10, (value / scale) * PLOT), backgroundColor: over ? theme.accent : categoryLook(cat, theme).tint }]} />
      </View>
      <Text style={[styles.value, { color: theme.textPrimary }]}>₹{compact(value)}</Text>
      <Text style={[styles.name, { color: theme.textPrimary }]} numberOfLines={1}>{short(cat)}</Text>
    </Pressable>
  );
}

/** Spending by category as capsules. The faint capsule is your limit, the bright one what you spent, in the category's colour; red is over. Tap one for its transactions. */
export default function CategoryTowers({ categories, spent, budgets, theme, onSelect }: Props) {
  const active = categories.filter(c => (spent[c] || 0) > 0);
  if (active.length === 0) {
    return <Text style={[styles.empty, { color: theme.textPrimary }]}>No spending yet this month.</Text>;
  }
  const scale = Math.max(...active.map(c => Math.max(spent[c] || 0, budgets[c] || 0)), 1);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {active.map(c => <Tower key={c} cat={c} value={spent[c] || 0} limit={budgets[c] || 0} scale={scale} theme={theme} onPress={() => onSelect(c)} />)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexGrow: 1, justifyContent: 'space-between' },
  col: { width: 86, alignItems: 'center' },
  plot: { height: PLOT, width: 12, justifyContent: 'flex-end' },
  bar: { position: 'absolute', bottom: 0, left: 0, width: 12, borderRadius: 6 },
  track: { backgroundColor: DIM },
  value: { fontSize: TypeScale.label, marginTop: 12 },
  name: { fontSize: TypeScale.micro, lineHeight: 18 },
  empty: { fontSize: TypeScale.label, lineHeight: 24 },
});
