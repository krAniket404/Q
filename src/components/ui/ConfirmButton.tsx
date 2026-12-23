import React, { useEffect, useRef, useState } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Button from './Button';
import { Theme } from '../../theme/themes';
import { Motion } from '../../theme/motion';

interface Props { label: string; confirmLabel?: string; onConfirm: () => void; theme: Theme; kind?: 'primary' | 'ghost' | 'text'; color?: string; style?: StyleProp<ViewStyle>; accessibilityLabel?: string }

/**
 * A question without a pop-up. The first tap changes the button's own words to "Tap again to confirm" in the same place
 * and at the same size; the second tap does it. It disarms by itself after a few seconds.
 */
export default function ConfirmButton({ label, confirmLabel = 'Tap again to confirm', onConfirm, theme, kind, color, style, accessibilityLabel }: Props) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); } }, []);
  const press = () => {
    if (armed) { if (timer.current) { clearTimeout(timer.current); } setArmed(false); onConfirm(); return; }
    setArmed(true);
    timer.current = setTimeout(() => setArmed(false), Motion.armed);
  };
  return <Button label={armed ? confirmLabel : label} accessibilityLabel={armed ? `${confirmLabel}: ${label}` : accessibilityLabel || label} onPress={press} theme={theme} kind={kind} color={armed ? theme.danger : color} style={style} />;
}
