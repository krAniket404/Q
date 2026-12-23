import React from 'react';
import { StyleSheet, View } from 'react-native';
import AnimatedNumber from '../AnimatedNumber';
import { FloatingTag } from '../Coin';
import { Orb } from '../Orb';
import Money from '../ui/Money';
import RoundButton from '../ui/RoundButton';
import Text from '../ui/Text';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';
import { Typography } from '../../theme/typography';

interface Props { greeting: string; monthSpend: number; todaySpend?: number; onWrap: () => void; theme: Theme }

/** The opening of the app: the orb of light, what was spent today hanging on it, and the month's total as the one big number. */
export default function HomeHeader({ greeting, monthSpend, todaySpend, onWrap, theme }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={[styles.greeting, { color: theme.textPrimary }]}>{greeting}</Text>
        <RoundButton icon="calendar-month-outline" label="Open monthly wrap" onPress={onWrap} theme={theme} />
      </View>
      <View style={styles.hero}>
        <Orb size={150} theme={theme} style={styles.coin} />
        {todaySpend === undefined ? null : <FloatingTag theme={theme} style={styles.tag}>{todaySpend > 0 ? `₹${Math.round(todaySpend).toLocaleString('en-IN')} today` : 'Nothing spent today'}</FloatingTag>}
        <View style={styles.claim}>
          <Money size={TypeScale.hero} theme={theme} accessibilityLabel={`Spent this month: ${Math.round(monthSpend)} rupees`}>
            <AnimatedNumber value={Math.round(monthSpend)} duration={700} />
          </Money>
          <Text style={[styles.caption, { color: theme.textPrimary }]}>spent this month</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 20 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  greeting: { flex: 1, fontSize: TypeScale.lead, fontFamily: Typography.fontFamilyMedium },
  hero: { height: 270, justifyContent: 'flex-end' },
  coin: { position: 'absolute', right: 34, top: 28 },
  tag: { right: 150, top: 92 },
  claim: { maxWidth: '86%' },
  caption: { fontSize: TypeScale.lead, lineHeight: 27, fontFamily: Typography.light },
});
