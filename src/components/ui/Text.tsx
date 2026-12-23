import React, { createContext, useContext } from 'react';
import { Text as RNText, TextProps } from 'react-native';
import { Typography } from '../../theme/typography';

const Nested = createContext(false);
const base = { fontFamily: Typography.fontFamilyRegular };

/**
 * React Native's Text with the app font as the default. Text inside text keeps its parent's font.
 * Follows the phone's text size up to 1.3x, so large settings stay readable without breaking layouts; a screen that needs more sets its own.
 */
export default function Text({ style, maxFontSizeMultiplier = 1.3, ...rest }: TextProps) {
  const nested = useContext(Nested);
  return <Nested.Provider value={true}><RNText maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest} style={nested ? style : [base, style]} /></Nested.Provider>;
}
