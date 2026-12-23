import React, { useState, useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import Text from './ui/Text';
import { move } from '../theme/motion';

interface Props {
  value: number;
  style?: any;
  prefix?: string;
}

/** A number that arrives on the one curve and length. It starts from what it showed before, so it never drops to zero first. */
export default function AnimatedNumber({ value, style, prefix = '' }: Props) {
  const [displayValue, setDisplayValue] = useState(Math.round(value));
  const animValue = useRef(new Animated.Value(value)).current;

  useEffect(() => {
    const listener = animValue.addListener(({ value }) => {
      setDisplayValue(Math.round(value));
    });

    const run = move(animValue, value, false); // text cannot use the native driver
    run.start();

    return () => {
      run.stop();
      animValue.removeListener(listener);
    };
  }, [value]);

  return (
    <Text style={style}>{prefix}{displayValue.toLocaleString('en-IN')}</Text>
  );
}