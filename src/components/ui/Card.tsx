import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Text from './Text';
import Money from './Money';
import { GlowName, glowStyle } from '../../theme/glows';
import { Theme } from '../../theme/themes';
import { RADIUS, TypeScale } from '../../theme/tokens';
import { Typography } from '../../theme/typography';

interface Props {
  title?: string; sub?: string; right?: React.ReactNode; theme: Theme; style?: StyleProp<ViewStyle>; children?: React.ReactNode;
  /** Colour identity of the card. Without it the card is a flat dark panel, which is right for lists and settings. */
  glow?: GlowName;
  /** Centre and size of the dark pool; put it behind the graphic. */
  at?: string; size?: string;
}

/** One subject per card: a title, one value or graphic, then a short footer. On a glow card all text is white. */
export default function Card({ title, sub, right, theme, glow, at, size, style, children }: Props) {
  return (
    <View style={[styles.card, glow ? glowStyle(glow, theme, at, size) : { backgroundColor: theme.glass }, style]}>
      {title ? (
        <View style={styles.head}>
          <View style={styles.main}>
            <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
            {sub ? <Text style={[styles.cap, { color: glow ? theme.textPrimary : theme.textSecondary }]}>{sub}</Text> : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Caption above, value below. */
export function Readout({ label, children, theme, rupee = false, onGlow, style }: { label: string; children: React.ReactNode; theme: Theme; rupee?: boolean; onGlow?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style} accessible>
      <Text style={[styles.cap, { color: onGlow ? theme.textPrimary : theme.textSecondary }]}>{label}</Text>
      <Money size={24} rupee={rupee} theme={theme}>{children}</Money>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS, borderCurve: 'continuous', padding: 18, marginBottom: 12, overflow: 'hidden' },
  main: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 16 },
  title: { fontSize: TypeScale.lead, lineHeight: 26, fontFamily: Typography.fontFamilyMedium },
  cap: { fontSize: TypeScale.micro, lineHeight: 19 },
});
