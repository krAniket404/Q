import { Animated, Easing, LayoutAnimation } from 'react-native';

/**
 * One motion for the whole app. Every move uses this curve and this length, so nothing feels like it belongs to
 * a different app. Do not write a duration or an easing anywhere else (a test enforces it).
 */
export const Motion = {
  /** Every transition, in ms. */
  duration: 280,
  /** Starts fast and settles gently, like the system's own sheets. */
  ease: Easing.bezier(0.32, 0.72, 0, 1),
  /** Endless background loops (a breathing glow, a spinner, a pulse), one full cycle in ms. They never carry information. */
  ambient: 3200,
  /** How long a quiet status line stays before it leaves, in ms. */
  hold: 3200,
  /** How long a "tap again to confirm" stays armed, in ms. */
  armed: 4000,
};

/** Move an Animated.Value to a number with the one curve. */
export function move(value: Animated.Value, toValue: number, native = true) {
  return Animated.timing(value, { toValue, duration: Motion.duration, easing: Motion.ease, useNativeDriver: native });
}

/**
 * Call just before a change that adds, removes or moves rows. Layout changes cannot take a custom curve, so this uses the
 * same length and the closest system curve. Use it instead of any LayoutAnimation preset.
 */
export function settleLayout() {
  LayoutAnimation.configureNext({
    duration: Motion.duration,
    create: { type: LayoutAnimation.Types.easeOut, property: LayoutAnimation.Properties.opacity },
    update: { type: LayoutAnimation.Types.easeOut },
    delete: { type: LayoutAnimation.Types.easeOut, property: LayoutAnimation.Properties.opacity },
  });
}
