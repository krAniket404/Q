import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Text from './Text';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';
import { Typography } from '../../theme/typography';

interface Props { label: string; onPress: () => void; theme: Theme; kind?: 'primary' | 'ghost' | 'text'; color?: string; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; accessibilityLabel?: string }

/** primary = green glass with a lit rim, ghost = plain grey pill, text = words only. */
export default function Button({ label, onPress, theme, kind = 'primary', color, loading, disabled, style, accessibilityLabel }: Props) {
  const ink = color || theme.textPrimary;
  const off = !!loading || !!disabled;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel || label} accessibilityState={{ disabled: off, busy: !!loading }} disabled={off} onPress={onPress}
      style={({ pressed }) => [styles.base, kind === 'primary' && { backgroundColor: theme.glassStrong, borderWidth: 1, borderColor: theme.borderStrong }, kind === 'ghost' && { backgroundColor: theme.mode === 'light' ? 'rgba(20,17,15,0.08)' : 'rgba(255,255,255,0.13)' }, kind === 'text' && styles.text, { opacity: pressed || off ? 0.6 : 1 }, style]}>
      {loading ? <ActivityIndicator color={ink} /> : <Text style={[styles.label, { color: ink }]}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 52, borderRadius: 26, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  text: { minHeight: 44, paddingHorizontal: 0 },
  label: { fontSize: TypeScale.body, fontFamily: Typography.fontFamilyMedium, textAlign: 'center' },
});
