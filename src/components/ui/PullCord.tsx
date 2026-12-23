import React, { useMemo, useRef } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';
import { Theme } from '../../theme/themes';
import { Motion } from '../../theme/motion';

export const REST = 40;      // length of the cord at rest
export const PULL = 56;      // how far it must be pulled to click
const BEAD = 14;

/** The cord stretches with resistance: it follows the finger at first, then gets stiffer, and never goes past a hard stop. */
export function stretch(dy: number) {
  if (dy <= 0) return 0;
  return Math.min(PULL * 1.5, dy * 0.7);
}
/** Whether a release at this finger travel counts as a pull. */
export const clicks = (dy: number) => dy >= PULL;

interface Props { theme: Theme; onToggle: () => void; style?: object }

/**
 * A light-switch cord. Drag the bead down and let go to switch between dark and light.
 * A plain tap only tugs it, so scrolling past never flips the room. Screen readers get a normal switch action.
 */
export default function PullCord({ theme, onToggle, style }: Props) {
  const pull = useRef(new Animated.Value(0)).current;
  const dark = theme.mode === 'dark';
  const spring = (to: number) => Animated.timing(pull, { toValue: to, duration: Motion.duration, easing: Motion.ease, useNativeDriver: false });

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_e, g) => pull.setValue(stretch(g.dy)),
    onPanResponderRelease: (_e, g) => {
      if (clicks(g.dy)) onToggle();
      spring(0).start();
    },
    onPanResponderTerminate: () => spring(0).start(),
  }), [onToggle]);   // eslint-disable-line react-hooks/exhaustive-deps

  const length = Animated.add(pull, REST);
  return (
    <View style={[styles.wrap, style]} pointerEvents="box-none">
      <Animated.View style={[styles.cord, { height: length, backgroundColor: theme.textSecondary }]} />
      <Animated.View
        {...pan.panHandlers}
        testID="pull-cord"
        accessible
        accessibilityRole="switch"
        accessibilityLabel="Dark mode"
        accessibilityHint="Switches between dark and light"
        accessibilityState={{ checked: dark }}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={onToggle}
        style={[styles.grab, { transform: [{ translateY: pull }] }]}
      >
        <View style={[styles.bead, { backgroundColor: theme.accent, shadowColor: theme.accent }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', alignItems: 'center', width: 48 },
  cord: { width: 1.5, borderRadius: 1, opacity: 0.55 },
  grab: { width: 48, height: 48, marginTop: -8, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 8 },
  bead: { width: BEAD, height: BEAD, borderRadius: BEAD / 2, shadowOpacity: 0.7, shadowRadius: 6, shadowOffset: { width: 0, height: 0 }, elevation: 4 },
});
