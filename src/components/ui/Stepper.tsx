import React from 'react';
import { StyleSheet, View } from 'react-native';
import RoundButton from './RoundButton';
import Text from './Text';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';

interface Props { label: string; text: string; onMinus: () => void; onPlus: () => void; theme: Theme; disabled?: boolean }

/** A setting with a value that goes up and down. */
export default function Stepper({ label, text, onMinus, onPlus, theme, disabled }: Props) {
  return (
    <View style={styles.row}>
      <Text style={[styles.label, { color: theme.textPrimary }]}>{label}</Text>
      <RoundButton icon="minus" label={`Decrease ${label}`} onPress={onMinus} disabled={disabled} theme={theme} size={40} />
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.value, { color: theme.textPrimary }]} accessibilityLiveRegion="polite">{text}</Text>
      <RoundButton icon="plus" label={`Increase ${label}`} onPress={onPlus} disabled={disabled} theme={theme} size={40} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  label: { flex: 1, fontSize: TypeScale.label, paddingRight: 10 },
  value: { width: 78, textAlign: 'center', fontSize: TypeScale.label },
});
