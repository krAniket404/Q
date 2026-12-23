import React from 'react';
import { Switch } from 'react-native';
import { Theme } from '../../theme/themes';

interface Props { label: string; value: boolean; onChange: (v: boolean) => void; theme: Theme; disabled?: boolean }

export default function Toggle({ label, value, onChange, theme, disabled }: Props) {
  return (
    <Switch accessibilityLabel={label} value={value} onValueChange={onChange} disabled={disabled}
      trackColor={{ false: theme.glassStrong, true: theme.on }} thumbColor={theme.mode === 'light' ? '#FFFFFF' : value && theme.id === 'none' ? theme.bg : theme.textPrimary} ios_backgroundColor={theme.glassStrong} />
  );
}
