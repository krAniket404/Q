import React from 'react';
import { StyleSheet, View } from 'react-native';
import Text from './ui/Text';
import { Palette, TypeScale } from '../theme/tokens';

type Tone = 'ok' | 'warn' | 'alert' | 'ai';
const TONE: Record<Tone, string> = { ok: Palette.on, warn: Palette.amber, alert: Palette.red, ai: Palette.ink };

/** The small line that introduces something Q worked out: one dot, a few words. */
export default function QStatus({ text, tone = 'ok' }: { text: string; tone?: Tone }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`Q ${text}`}>
      <View style={[styles.dot, { backgroundColor: TONE[tone] }]} />
      <Text style={styles.text}>{text.charAt(0).toUpperCase() + text.slice(1)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 9 },
  text: { flexShrink: 1, color: Palette.ink, fontSize: TypeScale.micro, lineHeight: 19 },
});
