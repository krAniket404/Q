import React from 'react';
import { Image, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Text from './ui/Text';
import { Theme } from '../theme/themes';
import { TypeScale } from '../theme/tokens';

/** Q's object: a dark metal coin, lit from the side. Decorative, so screen readers skip it. */
export function Coin({ size, style }: { size: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" style={[{ width: size, height: size }, style]}>
      <Image source={require('../assets/coin.png')} style={{ width: size, height: size }} accessible={false} />
    </View>
  );
}

/** Faint diagonal light behind the coin, fading out downwards. Full-bleed: put it first inside a positioned parent. */
export function Beams({ theme, height = 460 }: { theme: Theme; height?: number }) {
  if (theme.id !== 'q' || theme.mode !== 'dark') { return null; }
  return (
    <View pointerEvents="none" style={[styles.beams, { height, experimental_backgroundImage: BEAMS }]}>
      <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: `linear-gradient(180deg, ${theme.bg}00 20%, ${theme.bg} 92%)` }]} />
    </View>
  );
}
const BEAMS = 'linear-gradient(128deg, #02020300 4%, #26313480 20%, #02020300 36%, #02020300 46%, #26313499 62%, #02020300 80%)';

/** The small glass label that touches the coin and says one true thing. */
export function FloatingTag({ children, style }: { children: string; style?: StyleProp<ViewStyle> }) {
  return <View pointerEvents="none" style={[styles.tag, style]}><Text style={styles.tagText}>{children}</Text></View>;
}

const styles = StyleSheet.create({
  beams: { position: 'absolute', top: 0, left: 0, right: 0 },
  tag: { position: 'absolute', height: 40, borderRadius: 20, paddingHorizontal: 15, justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.20)', backgroundColor: 'rgba(43,53,51,0.88)', transform: [{ rotate: '-14deg' }] },
  tagText: { color: '#FFFFFF', fontSize: TypeScale.micro },
});
