import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Orb } from '../components/Orb';
import Button from '../components/ui/Button';
import Money from '../components/ui/Money';
import Text from '../components/ui/Text';
import { Theme } from '../theme/themes';
import { GUTTER, TypeScale } from '../theme/tokens';

interface Props {
  onClose: () => void;
  onSubscribe: () => void;
  loading: boolean;
  theme: Theme;
}

const FEATURES = [
  ['AI Coach', 'Chat with your offline financial assistant.'],
  ['Liberal mode', 'Leave "Worth it" purchases out of your impulse score.'],
  ['Deeper insights', 'See unusual spending and how likely each purchase was an impulse.'],
];

export default function PaywallScreen({ onClose, onSubscribe, loading, theme }: Props) {
  return (
    <View style={[styles.wrap, { backgroundColor: theme.bg }]}>
      <Orb size={110} theme={theme} style={styles.coin} />
      <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>Q Pro</Text>
      {FEATURES.map(([name, desc]) => (
        <View key={name} style={[styles.row, { borderTopColor: theme.border }]}>
          <Text style={{ color: theme.textPrimary, fontSize: TypeScale.body }}>{name}</Text>
          <Text style={[styles.small, { color: theme.textSecondary }]}>{desc}</Text>
        </View>
      ))}
      <View style={styles.price}>
        <Money size={TypeScale.hero} theme={theme}>99</Money>
        <Text style={[styles.small, { color: theme.textSecondary }]}>a month, after 7 free days. No card needed.</Text>
      </View>
      <Button label="Start free trial" onPress={onSubscribe} loading={loading} theme={theme} />
      <Button kind="text" label="Maybe later" onPress={onClose} theme={theme} color={theme.textSecondary} style={styles.later} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: GUTTER, paddingTop: 56 },
  coin: { alignSelf: 'center' },
  title: { fontSize: TypeScale.title, lineHeight: 42, marginTop: 24, marginBottom: 12 },
  row: { borderTopWidth: 1, paddingVertical: 16 },
  small: { fontSize: TypeScale.label, lineHeight: 21, marginTop: 4 },
  price: { marginTop: 16, marginBottom: 32 },
  later: { marginTop: 8 },
});
