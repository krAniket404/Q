import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Card from '../ui/Card';
import Text from '../ui/Text';
import { spindles } from '../../lib/spindles';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';

export interface MapDay { date: Date; amount: number; late?: number; isImpulsive: boolean }

const HEIGHT = 120;
const short = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const rupees = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`;

/** The last 30 days as mirrored bars: daytime spending above the middle, spending after 9 PM below it. The accent colour marks a day with an impulse purchase. */
export default function MonthMapCard({ days, theme }: { days: MapDay[]; theme: Theme }) {
  const [sel, setSel] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const bars = useMemo(() => {
    const most = Math.max(...days.map(d => Math.max(d.amount - (d.late || 0), d.late || 0)), 1);
    return spindles(days.map(d => ({ up: (d.amount - (d.late || 0)) / most, down: (d.late || 0) / most, hot: d.isImpulsive })), width, HEIGHT);
  }, [days, width]);
  if (days.length === 0) { return null; }

  const at = (n: number) => setSel(Math.min(days.length - 1, Math.max(0, n)));
  const picked = sel === null ? null : days[sel];
  const read = picked && `${short(picked.date)}: ${picked.amount > 0 ? rupees(picked.amount) : 'nothing spent'}${picked.late ? `, ${rupees(picked.late)} after 9 PM` : ''}${picked.isImpulsive ? ' · impulse' : ''}`;
  const red = days.filter(d => d.isImpulsive).length;
  const color = { hot: theme.accent, dim: theme.dim, dot: theme.dim };
  return (
    <Card title="Last 30 days" glow="ember" at="52% 60%" size="62% 66%" theme={theme}>
      <Text accessibilityLiveRegion="polite" style={[styles.cap, styles.read, { color: theme.textPrimary }]}>{read || 'Daytime above, after 9 PM below. Tap a day.'}</Text>
      <Pressable accessible accessibilityRole="adjustable" accessibilityLabel={`Spending for the last 30 days. ${read || `${red} days with an impulse purchase`}`}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => at((sel ?? days.length - 1) + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
        onLayout={e => setWidth(e.nativeEvent.layout.width)} onPress={e => at(Math.round((e.nativeEvent.locationX / Math.max(width, 1)) * (days.length - 1)))} style={styles.plot}>
        {width > 0 ? bars.map((b, i) => (
          <View key={i} pointerEvents="none" style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: b.w / 2, backgroundColor: b.i === sel ? theme.textPrimary : color[b.tone] }} />
        )) : null}
      </Pressable>
      <View style={styles.axis}>
        {[0, 0.33, 0.67, 1].map(p => <Text key={p} style={[styles.cap, { color: theme.textPrimary }]}>{p === 1 ? 'Today' : short(days[Math.round(p * (days.length - 1))].date)}</Text>)}
      </View>
      <Text style={[styles.cap, styles.key, { color: theme.textPrimary }]}>{red > 0 ? `Highlighted: ${red} ${red === 1 ? 'day' : 'days'} with an impulse purchase.` : 'No impulse purchases.'}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  read: { marginTop: -10, minHeight: 19 },
  plot: { height: HEIGHT, marginTop: 14 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  key: { marginTop: 10 },
  cap: { fontSize: TypeScale.micro, lineHeight: 19 },
});
