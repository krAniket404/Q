import React, { useEffect, useRef } from 'react';
import { Animated, Easing, ViewStyle } from 'react-native';
import { useReduceMotion } from '../hooks/useReduceMotion';

/** A quiet entrance: content fades in and settles up by 10px. `index` sets the order (50ms apart). */
export default function Reveal({ index = 0, children, style }: { index?: number; children: React.ReactNode; style?: ViewStyle }) {
  const reduce = useReduceMotion();
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) { o.setValue(1); return undefined; }
    const run = Animated.timing(o, { toValue: 1, duration: 380, delay: Math.min(index, 5) * 50, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [index, reduce, o]);
  const translateY = o.interpolate({ inputRange: [0, 1], outputRange: [10, 0] });
  return <Animated.View style={[{ opacity: o, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
}
