import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Card from '../ui/Card';
import Money from '../ui/Money';
import Text from '../ui/Text';
import { ParsedTransaction } from '../../lib/smsParser';
import { categoryLook } from '../../theme/categoryColors';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';

const TOP = 4;

/** This month's spending as one capsule split by category, each in its own colour. Tap a category to filter the list. */
export default function CategoryMix({ transactions, theme, onSelect }: { transactions: ParsedTransaction[]; theme: Theme; onSelect: (category: string) => void }) {
  const { total, parts } = useMemo(() => {
    const now = new Date();
    const by: { [k: string]: number } = {};
    transactions
      .filter(t => t.type === 'debit' && t.date.getMonth() === now.getMonth() && t.date.getFullYear() === now.getFullYear())
      .forEach(t => { const c = t.category || 'Other'; by[c] = (by[c] || 0) + t.amount; });
    const sorted = Object.entries(by).sort((a, b) => b[1] - a[1]);
    const sum = sorted.reduce((s, [, v]) => s + v, 0);
    const head = sorted.slice(0, TOP);
    const rest = sorted.slice(TOP).reduce((s, [, v]) => s + v, 0);
    return { total: sum, parts: rest > 0 ? [...head, ['More', rest] as [string, number]] : head };
  }, [transactions]);

  if (total <= 0) { return null; }
  return (
    <Card title="This month" glow="ember" at="50% 70%" size="70% 60%" theme={theme}
      right={<Money size={24} rupee theme={theme}>{Math.round(total).toLocaleString('en-IN')}</Money>}>
      <View style={styles.bar} accessibilityLabel={`Spending split: ${parts.map(([c, v]) => `${c} ${Math.round((v / total) * 100)}%`).join(', ')}`}>
        {parts.map(([c, v]) => <View key={c} style={{ flex: v, backgroundColor: categoryLook(c, theme).tint }} />)}
      </View>
      <View style={styles.legend}>
        {parts.map(([c, v]) => (
          <Pressable key={c} disabled={c === 'More'} accessibilityRole="button" accessibilityLabel={`${c}: ${Math.round((v / total) * 100)}%. Show these purchases`} onPress={() => onSelect(c)} hitSlop={6}
            style={({ pressed }) => [styles.key, { opacity: pressed ? 0.6 : 1 }]}>
            <View style={[styles.dot, { backgroundColor: categoryLook(c, theme).tint }]} />
            <Text style={[styles.small, { color: theme.textPrimary }]} numberOfLines={1}>{c} {Math.round((v / total) * 100)}%</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 8, marginTop: 14 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 28 },
  dot: { width: 9, height: 9, borderRadius: 4.5 },
  small: { fontSize: TypeScale.micro, lineHeight: 19 },
});
