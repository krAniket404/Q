import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, Linking } from 'react-native';
import { Theme } from '../theme/themes';
import { CONSENT_SHORT, POLICY_INTRO, POLICY_SECTIONS, POLICY_TITLE, POLICY_URL } from '../lib/legal';

interface Props { theme: Theme; onAgree: () => void; }

/** Shown once, before Q asks Android for SMS access. The short text is on the screen; the full policy is one tap away. */
export function PolicyText({ theme }: { theme: Theme }) {
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={{ color: theme.textPrimary, fontSize: 22, fontWeight: '800', marginBottom: 8 }}>{POLICY_TITLE}</Text>
      <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 21, marginBottom: 16 }}>{POLICY_INTRO}</Text>
      {POLICY_SECTIONS.map(s => (
        <View key={s.heading} style={{ marginBottom: 16 }}>
          <Text style={{ color: theme.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: 6 }}>{s.heading}</Text>
          {s.body.map((p, i) => <Text key={i} style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 21, marginBottom: 6 }}>{p}</Text>)}
        </View>
      ))}
    </ScrollView>
  );
}

export function PolicyModal({ theme, visible, onClose }: { theme: Theme; visible: boolean; onClose: () => void }) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <PolicyText theme={theme} />
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close policy" onPress={onClose} style={[s.btn, { backgroundColor: theme.accent, margin: 20 }]}>
          <Text style={[s.btnTxt, { color: theme.bg }]}>Close</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

export default function ConsentScreen({ theme, onAgree }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <View style={[s.wrap, { backgroundColor: theme.bg }]}>
      <View>
        <Text style={[s.logo, { color: theme.textPrimary }]}>Q</Text>
        <Text style={[s.title, { color: theme.textPrimary }]}>Before we read your messages</Text>
        <Text style={[s.body, { color: theme.textSecondary }]} accessibilityLabel="Consent summary">{CONSENT_SHORT}</Text>
        <TouchableOpacity accessibilityRole="link" accessibilityLabel="Read the full privacy policy" onPress={() => setOpen(true)} style={{ paddingVertical: 12 }}>
          <Text style={{ color: theme.accent, fontSize: 14, fontWeight: '700' }}>Read the full privacy policy</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="link" accessibilityLabel="Open the policy in a browser" onPress={() => Linking.openURL(POLICY_URL).catch(() => {})}>
          <Text style={{ color: theme.textSecondary, fontSize: 12 }}>Also on the web: {POLICY_URL}</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="I agree and continue" onPress={onAgree} style={[s.btn, { backgroundColor: theme.accent }]} activeOpacity={0.85}>
        <Text style={[s.btnTxt, { color: theme.bg }]}>I agree, continue</Text>
      </TouchableOpacity>
      <PolicyModal theme={theme} visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, padding: 24, justifyContent: 'space-between', paddingTop: 80, paddingBottom: 40 },
  logo: { fontSize: 44, fontWeight: '900', marginBottom: 16 },
  title: { fontSize: 24, fontWeight: '800', marginBottom: 12 },
  body: { fontSize: 15, lineHeight: 23 },
  btn: { paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  btnTxt: { fontSize: 16, fontWeight: '800' },
});
