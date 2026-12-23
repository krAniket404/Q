import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, StatusBar, StyleSheet } from 'react-native';
import Text from './Text';
import { Theme } from '../../theme/themes';
import { TypeScale } from '../../theme/tokens';
import { Motion, move } from '../../theme/motion';
import { useReduceMotion } from '../../hooks/useReduceMotion';

type Listener = (text: string) => void;
let listener: Listener | null = null;

/**
 * Tell the person something without stopping them. Use this instead of an alert: it never blocks, never asks for a tap,
 * and never moves what is on screen. For a question, put the choice on the control itself (ConfirmButton).
 */
export function showStatus(text: string) { if (listener) { listener(text); } }

/** Mount once, near the root. Draws over the top edge, ignores touches, leaves by itself. */
export default function StatusStrip({ theme }: { theme: Theme }) {
  const reduce = useReduceMotion();
  const [text, setText] = useState('');
  const shown = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const open = useCallback((t: string) => {
    if (timer.current) { clearTimeout(timer.current); }
    setText(t);
    move(shown, 1).start();
    timer.current = setTimeout(() => move(shown, 0).start(), Motion.hold);
  }, [shown]);

  useEffect(() => { listener = open; return () => { if (listener === open) { listener = null; } if (timer.current) { clearTimeout(timer.current); } }; }, [open]);

  const translateY = reduce ? 0 : shown.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] });
  return (
    <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" importantForAccessibility={text ? 'yes' : 'no-hide-descendants'}
      style={[styles.strip, { top: (StatusBar.currentHeight || 24) + 8, backgroundColor: theme.glassStrong, borderColor: theme.borderStrong, opacity: shown, transform: [{ translateY }] }]}>
      <Text style={[styles.text, { color: theme.textPrimary }]}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  strip: { position: 'absolute', left: 20, right: 20, borderRadius: 22, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 12, zIndex: 50 },
  text: { fontSize: TypeScale.body, textAlign: 'center' },
});
