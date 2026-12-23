import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Card from '../ui/Card';
import Money from '../ui/Money';
import RoundButton from '../ui/RoundButton';
import Text from '../ui/Text';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';

export interface Week { weekNum: number; data: { day: string; amount: number }[] }
interface Props { weeks: Week[]; maxValue: number; theme: Theme }

const PLOT = 96;
const rupees = (v: number) => Math.round(v).toLocaleString('en-IN');

/** A week as seven thin bars. The bright one is the day being read: the biggest day, or the one you tap. Opens on the latest week. */
export default function WeekCard({ weeks, maxValue, theme }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const [day, setDay] = useState<number | null>(null);
  const i = Math.min(picked ?? weeks.length - 1, weeks.length - 1);
  const week = weeks[i];
  if (!week) {
    return <Card title="Week" glow="cobalt" theme={theme}><Text style={[styles.cap, { color: theme.textPrimary }]}>No spending yet this month.</Text></Card>;
  }
  const total = week.data.reduce((sum, d) => sum + d.amount, 0);
  const peak = week.data.reduce((best, d, n) => (d.amount > week.data[best].amount ? n : best), 0);
  const lit = day ?? (total > 0 ? peak : -1);
  const go = (to: number) => { setPicked(to); setDay(null); };
  return (
    <Card title={`Week ${week.weekNum}`} glow="cobalt" at="50% 66%" size="60% 66%" theme={theme} right={
      <View style={styles.arrows}>
        <RoundButton icon="chevron-left" label="Earlier week" onPress={() => go(i - 1)} disabled={i === 0} theme={theme} size={38} onGlow />
        <RoundButton icon="chevron-right" label="Later week" onPress={() => go(i + 1)} disabled={i === weeks.length - 1} theme={theme} size={38} onGlow />
      </View>}>
      <Money size={TypeScale.value} theme={theme}>{rupees(day === null ? total : week.data[day].amount)}</Money>
      <Text accessibilityLiveRegion="polite" style={[styles.cap, { color: theme.textPrimary }]}>
        {day !== null ? `spent on ${week.data[day].day}` : total > 0 ? `most on ${week.data[peak].day}, ₹${rupees(week.data[peak].amount)}` : 'nothing spent'}
      </Text>
      <View style={styles.plot}>
        {week.data.map((d, n) => (
          <Pressable key={d.day} accessibilityRole="button" accessibilityLabel={`${d.day}, ₹${rupees(d.amount)}`} accessibilityState={{ selected: day === n }} onPress={() => setDay(day === n ? null : n)} style={styles.col}>
            <View style={[styles.bar, { height: d.amount > 0 ? Math.max(10, Math.min(1, d.amount / maxValue) * PLOT) : 10, backgroundColor: n === lit ? theme.accent : theme.dim }]} />
            <Text style={[styles.day, { color: theme.textPrimary }]}>{d.day}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  arrows: { flexDirection: 'row', gap: 8, marginTop: -5, marginRight: -4 },
  cap: { fontSize: TypeScale.micro, lineHeight: 19 },
  plot: { flexDirection: 'row', marginTop: 18, marginHorizontal: -8 },
  col: { flex: 1, height: PLOT + 28, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: 10, borderRadius: 5 },
  day: { fontSize: TypeScale.micro, lineHeight: 18, marginTop: 10 },
});
