import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { THEMES, Theme } from '../theme/themes';
import { Motion } from '../theme/motion';
import { useReduceMotion } from '../hooks/useReduceMotion';

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const hex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
/** Blend two colours. t = 0 is `a`, 1 is `b`. */
export const mix = (a: string, b: string, t: number) => { const [x, y] = [rgb(a), rgb(b)]; return `#${[0, 1, 2].map(i => hex2(x[i] + (y[i] - x[i]) * t)).join('')}`; };
/** A colour with an opacity from 0 to 1. */
export const withAlpha = (hex: string, alpha: number) => `${hex}${hex2(alpha * 255)}`;

/** The one colour the orb glows in. Each palette has its own; the monochrome theme glows white (or black on light). */
export function orbColor(theme: Theme): string {
  if (theme.id === 'none') { return theme.mode === 'light' ? '#3A3835' : '#F5F5F2'; }
  if (theme.id === 'mor') { return theme.mode === 'light' ? theme.accent : theme.on; }
  return theme.accent;
}

/** Everything the orb is painted with, as plain strings, so it can be checked in tests. */
const lum = (hex: string) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Contrast ratio of two #RRGGBB colours. */
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

export function orbLook(theme: Theme) {
  const c = orbColor(theme), light = theme.mode === 'light';
  const k = mix(c, '#000000', light ? 0.12 : 0.1);   // a touch deeper than the glow, so the white Q reads on it
  const hot = mix(k, '#FFFFFF', light ? 0.06 : 0.22), near = mix(k, '#FFFFFF', light ? 0 : 0.06), body = k;
  // White where it stands out (3:1 is enough for a large mark); a deep shade of the colour on the brighter palettes.
  const ink = contrast('#FFFFFF', hot) >= 3 ? '#FFFFFF' : mix(c, '#000000', 0.8);
  return {
    color: c,
    core: hot,
    // A light source, not a ball: a hot centre that fades into its own haze with no hard edge.
    sphere: `radial-gradient(ellipse 50% 50% at 50% 50%, ${hot} 0%, ${near} 24%, ${body} 46%, ${withAlpha(c, 0.55)} 68%, ${withAlpha(c, 0.14)} 88%, ${withAlpha(c, 0)} 100%)`,
    haze: `radial-gradient(ellipse 50% 50% at 50% 50%, ${withAlpha(c, light ? 0.34 : 0.5)} 0%, ${withAlpha(c, light ? 0.16 : 0.22)} 38%, ${withAlpha(c, 0.06)} 64%, ${withAlpha(c, 0)} 100%)`,
    floor: `radial-gradient(ellipse 50% 50% at 50% 50%, ${withAlpha(c, light ? 0.3 : 0.42)} 0%, ${withAlpha(c, 0.1)} 55%, ${withAlpha(c, 0)} 100%)`,
    
    ink,
    inkIsLight: ink === '#FFFFFF',
    flare: `linear-gradient(90deg, ${withAlpha(c, 0)} 0%, ${withAlpha(mix(c, '#FFFFFF', light ? 0 : 0.6), light ? 0.55 : 0.75)} 50%, ${withAlpha(c, 0)} 100%)`,
  };
}

/** The brand Q, traced from the logo (white on clear, so any colour can be applied to it). */
const Q_IMAGE = require('../assets/q-mark.png');
const Q_RATIO = 384 / 290;   // height over width of the artwork

/** Where the Q sits: centred in the orb, nudged up a hair so the tail sits under the middle of the light. */
export function qGeometry(size: number) {
  const width = size * 0.3, height = width * Q_RATIO;
  return { box: { width, height, left: (size - width) / 2, top: (size - height) / 2 - size * 0.01 } };
}

/** The logo's own Q, so the orb and the logo are the same letter. Tinted to read on the core. */
export function QMark({ size, color }: { size: number; color: string; glow?: boolean }) {
  const g = qGeometry(size);
  return (
    <View testID="q-mark" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={Q_IMAGE} resizeMode="contain" style={[styles.abs, g.box, { tintColor: color }]} />
    </View>
  );
}

interface Props { size: number; theme?: Theme; style?: StyleProp<ViewStyle>; /** Breathes slowly. Off for reduced motion. */ live?: boolean; /** The letter Q at the centre. */ mark?: boolean; /** How far the haze reaches, as a multiple of size. The default needs a lot of room; a scroll view or any parent that clips needs a smaller one. */ reach?: number }

/**
 * Q's mark: a sphere of light hovering over a soft pool of its own glow. Decorative, so screen readers skip it.
 * The haze reaches well past `size`, so leave room around it and never clip it.
 */
export function Orb({ size, theme = THEMES.q, style, live = true, mark = true, reach = 2.5 }: Props) {
  const still = useReduceMotion();
  const breath = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    breath.setValue(0);
    if (still || !live || process.env.NODE_ENV === 'test') { return undefined; }
    const a = Animated.loop(Animated.sequence([
      Animated.timing(breath, { toValue: 1, duration: Motion.ambient, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breath, { toValue: 0, duration: Motion.ambient, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    a.start();
    return () => a.stop();
  }, [still, live, breath]);

  const L = orbLook(theme);
  const hazeSize = size * reach, floorW = size * 1.15, floorH = size * 0.26;
  const scale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] });
  const glow = breath.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] });
  return (
    <View pointerEvents="none" accessible={false} style={[{ width: size, height: size }, style]}>
      <Animated.View style={[styles.abs, { width: hazeSize, height: hazeSize, left: (size - hazeSize) / 2, top: (size - hazeSize) / 2, opacity: glow, experimental_backgroundImage: L.haze }]} />
      <View style={[styles.abs, { width: floorW, height: floorH, left: (size - floorW) / 2, top: size * 1.06, experimental_backgroundImage: L.floor }]} />
      <Animated.View style={[styles.abs, { width: size * 1.25, height: size * 1.25, left: -size * 0.125, top: -size * 0.125, experimental_backgroundImage: L.sphere, transform: [{ scale }] }]} />
      <View style={[styles.abs, { width: size * 1.7, height: 2, left: -size * 0.35, top: size / 2 - 1, borderRadius: 1, opacity: 0.8, experimental_backgroundImage: L.flare }]} />
      {mark ? <QMark size={size} color={L.ink} glow={L.inkIsLight} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ abs: { position: 'absolute' }, center: { alignItems: 'center', justifyContent: 'center' } });
