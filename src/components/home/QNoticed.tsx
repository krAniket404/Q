import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Button from '../ui/Button';
import Card, { Readout } from '../ui/Card';
import Text from '../ui/Text';
import { noticeLateNight } from '../../lib/insights';
import { ParsedTransaction } from '../../lib/smsParser';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';

interface Props { transactions: ParsedTransaction[]; theme: Theme; onExplore?: () => void; }

/** Q surfacing something it found in your own data. Renders nothing until there is a real pattern. */
export default function QNoticed({ transactions, theme, onExplore }: Props) {
  const found = useMemo(() => noticeLateNight(transactions), [transactions]);
  if (!found) { return null; }
  return (
    <Card title="Your spending changes after 9 PM." glow="dusk" theme={theme}>
      <Text style={[styles.body, { color: theme.textPrimary }]}>{found.count} late purchases in the last 30 days, {found.pct}% larger on average.</Text>
      <View style={styles.stats}>
        <Readout label="After 9 PM" rupee onGlow theme={theme} style={styles.stat}>{found.lateAvg.toLocaleString('en-IN')}</Readout>
        <Readout label="Daytime" rupee onGlow theme={theme} style={styles.stat}>{found.dayAvg.toLocaleString('en-IN')}</Readout>
      </View>
      {onExplore ? <Button kind="ghost" label="Explore pattern" onPress={onExplore} theme={theme} style={styles.link} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: TypeScale.label, lineHeight: 22, marginTop: -8 },
  stats: { flexDirection: 'row', marginTop: 16 },
  stat: { width: '50%' },
  link: { marginTop: 18 },
});
