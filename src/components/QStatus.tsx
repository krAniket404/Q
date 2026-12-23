import React from 'react';
import { StyleSheet, View } from 'react-native';
import Text from './ui/Text';
import { Palette, TypeScale } from '../theme/tokens';
import { Theme } from '../theme/themes';

type Tone = 'ok' | 'warn' | 'alert' | 'ai';
const TONE: Record<Tone, string> = { ok: Palette.on, warn: Palette.amber, alert: Palette.red, ai: Palette.ink };

/** The small line that introduces something Q worked out: one dot, a few words. */
export default function QStatus({ text, tone = 'ok', theme }: { text: string; tone?: Tone; theme?: Theme }) {
  const light = theme?.mode === 'light';
  const ink = theme?.textPrimary || Palette.ink;
  const dot = light ? { ok: theme!.success, warn: theme!.warning, alert: theme!.danger, ai: ink }[tone] : TONE[tone];
  return (
    <View style={styles.row} accessible accessibilityLabel={`Q ${text}`}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text style={[styles.text, { color: ink }]}>{text.charAt(0).toUpperCase() + text.slice(1)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 9 },
  text: { flexShrink: 1, color: Palette.ink, fontSize: TypeScale.micro, lineHeight: 19 },
});
