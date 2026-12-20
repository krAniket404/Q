import React from 'react';
import { StyleProp, TextStyle } from 'react-native';
import Text from './Text';
import { Theme } from '../../theme/themes';

interface Props { children: React.ReactNode; size: number; theme: Theme; color?: string; rupee?: boolean; unit?: string; style?: StyleProp<TextStyle>; accessibilityLabel?: string }

/** A figure, with a smaller rupee sign in front or a small unit after it. Shrinks rather than overflowing. */
export default function Money({ children, size, theme, color, rupee = true, unit, style, accessibilityLabel }: Props) {
  return (
    <Text numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={accessibilityLabel}
      style={[{ fontSize: size, lineHeight: Math.round(size * 1.2), color: color || theme.textPrimary }, style]}>
      {rupee ? <Text style={{ fontSize: size * 0.7 }}>₹</Text> : null}
      {children}
      {unit ? <Text style={{ fontSize: Math.max(13, size * 0.43) }}>{` ${unit}`}</Text> : null}
    </Text>
  );
}
