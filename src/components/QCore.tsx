import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, ViewStyle } from 'react-native';
import { Coin } from './Coin';
import { THEMES, Theme } from '../theme/themes';
import { QCoreState } from '../theme/tokens';
import { useReduceMotion } from '../hooks/useReduceMotion';

interface Props {
  state?: QCoreState;
  size?: number;
  theme?: Theme;
  style?: ViewStyle;
  children?: React.ReactNode; // shown on a round glass plate instead of the coin
}

/** Q's recurring mark: the coin. It is still unless Q is working; only `analyzing` sends a thin light around it. */
export default function QCore({ state = 'idle', size = 108, theme = THEMES.q, style, children }: Props) {
  const still = useReduceMotion();
  const working = state === 'analyzing';
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    spin.setValue(0);
    if (still || !working) { return undefined; }
    const a = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [working, still, spin]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Q, ${state}`} style={[{ width: size, height: size }, style]}>
      {children
        ? <View pointerEvents="none" style={[styles.plate, round, { backgroundColor: theme.glassStrong, borderColor: theme.borderStrong }]}>{children}</View>
        : <Coin size={working ? size * 0.78 : size} style={working ? { margin: size * 0.11 } : undefined} />}
      {working ? <Animated.View pointerEvents="none" style={[styles.orbit, round, { borderColor: theme.border, borderTopColor: theme.on, transform: [{ rotate }] }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  orbit: { position: 'absolute', top: 0, left: 0, borderWidth: 2 },
});
