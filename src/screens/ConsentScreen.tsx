import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Linking } from 'react-native';
import Panel from '../components/ui/Panel';
import { Beams } from '../components/Coin';
import { Orb } from '../components/Orb';
import Button from '../components/ui/Button';
import Text from '../components/ui/Text';
import { GUTTER, TypeScale } from '../theme/tokens';
import { Typography } from '../theme/typography';
import { Theme } from '../theme/themes';
import { CONSENT_SHORT, POLICY_INTRO, POLICY_SECTIONS, POLICY_TITLE, POLICY_URL } from '../lib/legal';

interface Props { theme: Theme; onAgree: () => void; }

/** Shown once, before Q asks Android for SMS access. The short text is on the screen; the full policy is one tap away. */
export function PolicyText({ theme }: { theme: Theme }) {
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={{ color: theme.textPrimary, fontSize: TypeScale.lead, marginTop: 30, marginBottom: 8 }}>{POLICY_TITLE}</Text>
      <Text style={{ color: theme.textSecondary, fontSize: TypeScale.label, lineHeight: 23, marginBottom: 16 }}>{POLICY_INTRO}</Text>
      {POLICY_SECTIONS.map(s => (
        <View key={s.heading} style={{ marginBottom: 16 }}>
          <Text style={{ color: theme.textPrimary, fontSize: TypeScale.body, marginBottom: 6 }}>{s.heading}</Text>
          {s.body.map((p, i) => <Text key={i} style={{ color: theme.textSecondary, fontSize: TypeScale.label, lineHeight: 23, marginBottom: 6 }}>{p}</Text>)}
        </View>
      ))}
    </ScrollView>
  );
}

export function PolicyModal({ theme, visible, onClose }: { theme: Theme; visible: boolean; onClose: () => void }) {
  return (
    <Panel mode="screen" visible={visible} onClose={onClose}>
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <PolicyText theme={theme} />
        <Button label="Close" accessibilityLabel="Close policy" onPress={onClose} theme={theme} style={{ margin: 20 }} />
      </View>
    </Panel>
  );
}

export default function ConsentScreen({ theme, onAgree }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <View style={[s.wrap, { backgroundColor: theme.bg }]}>
      <Beams theme={theme} />
      <ScrollView style={s.fill} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Orb size={140} reach={1.5} theme={theme} style={s.coin} />
        <Text accessibilityRole="header" style={[s.title, { color: theme.textPrimary }]}>Before we read your messages</Text>
        <Text style={[s.body, { color: theme.textSecondary }]} accessibilityLabel="Consent summary">{CONSENT_SHORT}</Text>
        <Button kind="text" label="Read the full privacy policy" onPress={() => setOpen(true)} theme={theme} style={s.link} />
        <Button kind="text" label="Open it in a browser" accessibilityLabel="Open the policy in a browser" onPress={() => Linking.openURL(POLICY_URL).catch(() => {})} theme={theme} color={theme.textSecondary} style={s.link} />
      </ScrollView>
      <Button label="I agree, continue" accessibilityLabel="I agree and continue" onPress={onAgree} theme={theme} />
      <PolicyModal theme={theme} visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: GUTTER, paddingTop: 48, paddingBottom: 28 },
  fill: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'flex-end', paddingBottom: 20 },
  coin: { alignSelf: 'center', marginTop: 44, marginBottom: 72 },
  title: { fontSize: 32, lineHeight: 41, marginBottom: 12, fontFamily: Typography.fontFamilyMedium },
  body: { fontSize: TypeScale.body, lineHeight: 24, marginBottom: 8 },
  link: { alignSelf: 'flex-start' },
});
