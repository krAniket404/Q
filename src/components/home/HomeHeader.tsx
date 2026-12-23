import React from 'react';
import { StyleSheet, View } from 'react-native';
import AnimatedNumber from '../AnimatedNumber';
import { FloatingTag } from '../Coin';
import { Orb } from '../Orb';
import Money from '../ui/Money';
import PullCord from '../ui/PullCord';
import RoundButton from '../ui/RoundButton';
import Text from '../ui/Text';
import type { Kept } from '../../lib/kept';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';
import { Typography } from '../../theme/typography';

interface Props { greeting: string; monthSpend: number; kept?: Kept; todaySpend?: number; onWrap: () => void; onToggleMode?: () => void; theme: Theme }

const rupees = (n: number) => `₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

/** What the screen says, from the numbers alone. Good news first; nothing alarming unless it is true. */
export function headline(monthSpend: number, kept?: Kept) {
  if (!kept || !kept.hasIncome) return { label: 'spent this month', value: Math.round(monthSpend), line: '', good: false, a11y: `Spent this month: ${Math.round(monthSpend)} rupees` };
  const over = kept.kept < 0;
  const value = Math.abs(kept.kept);
  let line = `${rupees(kept.income)} in, ${rupees(kept.spent)} out`;
  let good = false;
  if (over) line = 'More went out than came in';
  else if (kept.delta !== null && kept.delta > 0) { line = `${rupees(kept.delta)} ahead of last month`; good = true; }
  else if (kept.delta !== null && kept.delta < 0) line = `${rupees(kept.delta)} behind last month`;
  return { label: over ? 'over this month' : 'kept this month', value, line, good, a11y: `${over ? 'Over this month' : 'Kept this month'}: ${value} rupees. ${line}` };
}

/** The opening of the app: the orb of light, and the one big number, which is what the person kept. The line under it has a fixed height so nothing moves when it fills in. */
export default function HomeHeader({ greeting, monthSpend, kept, todaySpend, onWrap, onToggleMode, theme }: Props) {
  const h = headline(monthSpend, kept);
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={[styles.greeting, { color: theme.textPrimary }]}>{greeting}</Text>
        <RoundButton icon="calendar-month-outline" label="Open monthly wrap" onPress={onWrap} theme={theme} />
      </View>
      <View style={styles.hero}>
        {onToggleMode ? <PullCord theme={theme} onToggle={onToggleMode} style={styles.cord} /> : null}
        <Orb size={150} theme={theme} style={styles.coin} />
        {todaySpend === undefined ? null : <FloatingTag theme={theme} style={styles.tag}>{todaySpend > 0 ? `₹${Math.round(todaySpend).toLocaleString('en-IN')} today` : 'Nothing spent today'}</FloatingTag>}
        <View style={styles.claim} accessible accessibilityLabel={h.a11y}>
          <Text style={[styles.caption, { color: theme.textSecondary }]}>{h.label}</Text>
          <Money size={TypeScale.hero} theme={theme}>
            <AnimatedNumber value={h.value} />
          </Money>
          <Text testID="home-line" style={[styles.line, { color: h.good ? theme.accent : theme.textSecondary }]}>{h.line || ' '}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 20 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  greeting: { flex: 1, fontSize: TypeScale.lead, fontFamily: Typography.fontFamilyMedium },
  hero: { height: 290, justifyContent: 'flex-end' },
  cord: { left: 6, top: -4 },
  coin: { position: 'absolute', right: 34, top: 28 },
  tag: { right: 150, top: 92 },
  claim: { maxWidth: '86%' },
  caption: { fontSize: TypeScale.label, lineHeight: 22, fontFamily: Typography.light },
  line: { fontSize: TypeScale.label, lineHeight: 22, fontFamily: Typography.fontFamilyMedium, minHeight: 22, marginTop: 2 },
});
