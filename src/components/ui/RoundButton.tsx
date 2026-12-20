import React from 'react';
import { Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { Theme } from '../../theme/themes';

interface Props { icon: string; label: string; onPress: () => void; theme: Theme; size?: number; disabled?: boolean; onGlow?: boolean; style?: StyleProp<ViewStyle> }

/** A round glass button holding one thin icon. `onGlow` is the clear version for use on a coloured card. */
export default function RoundButton({ icon, label, onPress, theme, size = 48, disabled, onGlow, style }: Props) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} hitSlop={Math.max(0, (48 - size) / 2)}
      style={({ pressed }) => [styles.btn, { width: size, height: size, borderRadius: size / 2, borderColor: theme.borderStrong, backgroundColor: onGlow ? 'rgba(255,255,255,0.10)' : theme.glassStrong, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 }, style]}>
      <Icon name={icon} size={size > 40 ? 22 : 20} color={theme.textPrimary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({ btn: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 } });
