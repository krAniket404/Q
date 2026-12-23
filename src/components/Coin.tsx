import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Text from './ui/Text';
import { Theme } from '../theme/themes';
import { mix, orbColor, withAlpha } from './Orb';
import { TypeScale } from '../theme/tokens';

/** Faint diagonal light behind the coin, fading out downwards. Full-bleed: put it first inside a positioned parent. */
export function Beams({ theme, height = 460 }: { theme: Theme; height?: number }) {
  if (theme.id === 'none' || theme.mode !== 'dark') { return null; }
  return (
    <View pointerEvents="none" style={[styles.beams, { height, experimental_backgroundImage: beamsFor(theme) }]}>
      <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: `linear-gradient(180deg, ${theme.bg}00 20%, ${theme.bg} 92%)` }]} />
    </View>
  );
}
/** Two soft diagonal shafts of light in the palette's own colour. */
const beamsFor = (theme: Theme) => {
  const c = orbColor(theme), clear = withAlpha(theme.bg, 0), a = withAlpha(mix(theme.bg, c, 0.22), 0.55), b = withAlpha(mix(theme.bg, c, 0.3), 0.6);
  return `linear-gradient(128deg, ${clear} 4%, ${a} 20%, ${clear} 36%, ${clear} 46%, ${b} 62%, ${clear} 80%)`;
};

/** The small glass label that touches the coin and says one true thing. */
export function FloatingTag({ children, style, theme }: { children: string; style?: StyleProp<ViewStyle>; theme?: Theme }) {
  const light = theme?.mode === 'light';
  const dot = theme ? orbColor(theme) : '#F0492B';
  return (
    <View pointerEvents="none" style={[styles.tag, { borderColor: light ? 'rgba(20,17,15,0.14)' : 'rgba(255,255,255,0.20)', backgroundColor: light ? 'rgba(255,255,255,0.88)' : 'rgba(30,30,32,0.78)' }, style]}>
      <View style={[styles.tagDot, { backgroundColor: dot }]} />
      <Text style={[styles.tagText, { color: light ? '#14110F' : '#FFFFFF' }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  beams: { position: 'absolute', top: 0, left: 0, right: 0 },
  tag: { position: 'absolute', height: 40, borderRadius: 20, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', borderWidth: 1, transform: [{ rotate: '-8deg' }] },
  tagDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  tagText: { fontSize: TypeScale.micro },
});
