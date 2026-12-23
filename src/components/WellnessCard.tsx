import React from 'react';
import { StyleSheet, View } from 'react-native';
import AnimatedNumber from './AnimatedNumber';
import QStatus from './QStatus';
import Text from './ui/Text';
import Card, { Readout } from './ui/Card';
import FanGauge from './ui/FanGauge';
import Money from './ui/Money';
import { Theme } from '../theme/themes';
import { QCoreState, TypeScale } from '../theme/tokens';

interface Props {
  scores: { discipline: number; impulse: number; volatility: number; wellness: number; savingsRate: number };
  theme: Theme;
}

type Scores = Props['scores'];

/** Maps the current numbers to a QCore state and the one-line status Q shows with them. */
export function coreStateFor(s: Scores): { state: QCoreState; text: string; tone: 'ok' | 'warn' | 'alert' | 'ai' } {
  if (s.wellness === 0 && s.discipline === 0 && s.impulse === 0) return { state: 'analyzing', text: 'is reading your transactions', tone: 'ai' };
  if (s.impulse >= 70) return { state: 'warning', text: 'noticed impulse activity', tone: 'alert' };
  if (s.wellness >= 70) return { state: 'success', text: 'your behavior looks steady', tone: 'ok' };
  return { state: 'insight', text: 'found where to improve', tone: 'warn' };
}

/** One score on a fan of capsules, with the four numbers behind it underneath. */
export default function WellnessCard({ scores, theme }: Props) {
  const core = coreStateFor(scores);
  const parts: [string, number][] = [['Discipline', scores.discipline], ['Impulse', scores.impulse], ['Volatility', scores.volatility], ['Savings rate', Math.round(scores.savingsRate)]];
  return (
    <View>
      <Card glow="sage" at="50% 66%" size="62% 78%" theme={theme} style={styles.card}>
        <FanGauge value={scores.wellness / 100} label={`Financial wellness score ${scores.wellness} out of 100`} theme={theme}>
          <Money size={46} rupee={false} theme={theme}><AnimatedNumber value={scores.wellness} duration={700} /></Money>
          <Text style={[styles.of, { color: theme.textPrimary }]}>of 100</Text>
        </FanGauge>
      </Card>
      <QStatus text={core.text} tone={core.tone} theme={theme} />
      <View style={styles.grid}>
        {parts.map(([label, value]) => <Readout key={label} label={label} theme={theme} style={styles.cell}>{value}</Readout>)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 28, marginBottom: 20 },
  of: { fontSize: TypeScale.micro, marginTop: -4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16, marginTop: 18 },
  cell: { width: '50%' },
});
