import React from 'react';
import { StyleSheet, TextInput, TextInputProps } from 'react-native';
import { Theme } from '../../theme/themes';
import { Typography } from '../../theme/typography';
import { TypeScale } from '../../theme/tokens';

/** A single-line input in a soft pill. */
export default function Field({ theme, style, ...rest }: TextInputProps & { theme: Theme }) {
  return (
    <TextInput accessibilityLabel={rest.placeholder} placeholderTextColor={theme.textSecondary} {...rest}
      style={[styles.input, { color: theme.textPrimary, backgroundColor: theme.glass, borderColor: theme.border }, style]} />
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 52, borderRadius: 26, borderWidth: 1, paddingHorizontal: 20, fontSize: TypeScale.body, marginBottom: 10, fontFamily: Typography.fontFamilyRegular },
});
