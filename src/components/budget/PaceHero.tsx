import React from 'react';
import { StyleSheet, View } from 'react-native';
import AnimatedNumber from '../AnimatedNumber';
import Card from '../ui/Card';
import FanGauge from '../ui/FanGauge';
import Money from '../ui/Money';
import Text from '../ui/Text';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';

interface Props { totalBudget: number; totalSpent: number; daysLeft: number; daysInMonth: number; elapsed: number; monthName: string; theme: Theme; }

export type PaceState = 'over' | 'ahead' | 'on' | 'under';
/** Compares how much of the budget is gone with how much of the month is gone. */
export function paceState(totalBudget: number, totalSpent: number, elapsed: number): PaceState {
  if (totalBudget <= 0) { return 'on'; }
  const spentFrac = totalSpent / totalBudget;
  if (spentFrac >= 1) { return 'over'; }
  if (spentFrac > elapsed + 0.05) { return 'ahead'; }
  if (spentFrac < elapsed - 0.15) { return 'under'; }
  return 'on';
}
const LABEL: Record<PaceState, string> = { over: 'Over budget', ahead: 'Ahead of pace', on: 'On pace', under: 'Under pace' };

/** The one number that matters: what you can spend per day. The fan fills up as the budget is used. */
export default function PaceHero({ totalBudget, totalSpent, daysLeft, daysInMonth, elapsed, monthName, theme }: Props) {
  const remaining = totalBudget - totalSpent;
  const state = paceState(totalBudget, totalSpent, elapsed);
  const over = state === 'over';
  const frac = totalBudget > 0 ? Math.min(totalSpent / totalBudget, 1) : 0;
  const perDay = remaining > 0 ? Math.round(remaining / Math.max(daysLeft, 1)) : 0;
  const cap = [styles.small, { color: theme.textPrimary }];

  return (
    <Card title={over ? 'This month' : 'You can spend'} sub={`₹${Math.max(Math.round(remaining), 0).toLocaleString('en-IN')} left of ₹${totalBudget.toLocaleString('en-IN')} for ${monthName}`} glow="cobalt" at="50% 64%" size="64% 70%" theme={theme}>
      <FanGauge value={frac} color={over ? theme.accent : undefined} theme={theme}
        label={`${Math.round(frac * 100)} percent of the budget used, ${Math.round(elapsed * 100)} percent of the month gone. ${LABEL[state]}`}>
        <Money size={36} theme={theme}>
          {over ? Math.abs(Math.round(remaining)).toLocaleString('en-IN') : <AnimatedNumber value={perDay} duration={700} />}
        </Money>
        <Text style={cap}>{over ? 'over' : 'a day'}</Text>
      </FanGauge>
      <View style={styles.foot}>
        <Text style={cap}>{LABEL[state]}</Text>
        <Text style={cap}>{Math.round(frac * 100)}% used</Text>
        <Text style={cap}>Day {Math.max(daysInMonth - daysLeft, 1)} of {daysInMonth}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  small: { fontSize: TypeScale.micro, lineHeight: 19 },
  foot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 22 },
});
