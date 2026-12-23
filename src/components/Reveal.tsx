import React, { useEffect, useRef } from 'react';
import { Animated, ViewStyle } from 'react-native';
import { move } from '../theme/motion';
import { useReduceMotion } from '../hooks/useReduceMotion';

/** A quiet entrance: content fades in and settles up by 10px, all at once and on the one curve. */
export default function Reveal({ children, style }: { index?: number; children: React.ReactNode; style?: ViewStyle }) {
  const reduce = useReduceMotion();
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) { o.setValue(1); return undefined; }
    const run = move(o, 1);
    run.start();
    return () => run.stop();
  }, [reduce, o]);
  const translateY = o.interpolate({ inputRange: [0, 1], outputRange: [10, 0] });
  return <Animated.View style={[{ opacity: o, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
}
