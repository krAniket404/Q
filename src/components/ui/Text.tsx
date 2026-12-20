import React, { createContext, useContext } from 'react';
import { Text as RNText, TextProps } from 'react-native';
import { Typography } from '../../theme/typography';

const Nested = createContext(false);
const base = { fontFamily: Typography.fontFamilyRegular };

/** React Native's Text with the app font as the default. Text inside text keeps its parent's font. */
export default function Text({ style, ...rest }: TextProps) {
  const nested = useContext(Nested);
  return <Nested.Provider value={true}><RNText {...rest} style={nested ? style : [base, style]} /></Nested.Provider>;
}
