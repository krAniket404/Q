import React from 'react';
import { StyleSheet, View } from 'react-native';
import RoundButton from './RoundButton';
import Text from './Text';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';
import { Typography } from '../../theme/typography';

/** Header of a full-screen page opened from another one: round back button, centred title. */
export default function DetailHeader({ title, backLabel, onBack, theme }: { title: string; backLabel: string; onBack: () => void; theme: Theme }) {
  return (
    <View style={styles.row}>
      <RoundButton icon="arrow-left" label={backLabel} onPress={onBack} theme={theme} />
      <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
      <View style={styles.side} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  title: { flex: 1, textAlign: 'center', fontSize: 21, fontFamily: Typography.fontFamilyMedium },
  side: { width: 48 },
});
