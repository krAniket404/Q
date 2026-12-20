import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import AuthHero, { AuthBeams } from '../components/AuthHero';
import Text from '../components/ui/Text';
import { GUTTER, Palette, TypeScale } from '../theme/tokens';
import { Typography } from '../theme/typography';
import { describeAuthError, updatePassword, validateNewPassword } from '../lib/auth';

interface Props { onDone: () => void; onCancel: () => void; }

/** Shown after someone opens the reset link in their email. The link has already signed them in; they only choose a new password. */
export default function NewPasswordScreen({ onDone, onCancel }: Props) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);

  const submit = async () => {
    if (loading) { return; }
    const problem = validateNewPassword(password, confirm);
    if (problem) { setError({ message: problem }); return; }
    setLoading(true); setError(null);
    try { await updatePassword(password); onDone(); }
    catch (e: any) { setError(describeAuthError(e)); }
    finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={s.wrap}>
      <AuthBeams />
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <AuthHero loading={loading} />
        <Text style={s.title} accessibilityRole="header">Choose a new password</Text>
        <Text style={s.sub}>You will stay signed in on this phone.</Text>
        <TextInput accessibilityLabel="New password" placeholder="New password" placeholderTextColor={Palette.smoke} style={s.input}
          value={password} onChangeText={setPassword} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} textContentType="newPassword" autoComplete="new-password" editable={!loading} />
        <TextInput accessibilityLabel="Confirm new password" placeholder="Confirm new password" placeholderTextColor={Palette.smoke} style={s.input}
          value={confirm} onChangeText={setConfirm} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} textContentType="newPassword" autoComplete="new-password" onSubmitEditing={submit} returnKeyType="go" editable={!loading} />
        <Pressable accessibilityRole="button" accessibilityLabel={show ? 'Hide passwords' : 'Show passwords'} onPress={() => setShow(v => !v)} style={s.link}><Text style={s.linkTxt}>{show ? 'Hide passwords' : 'Show passwords'}</Text></Pressable>
        {error ? (
          <View style={s.banner} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Text style={s.bannerTxt}>{error.message}</Text>
            {error.code && error.code !== 'unknown' ? <Text style={s.bannerCode}>{`Details: ${error.code}`}</Text> : null}
          </View>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Save new password" accessibilityState={{ disabled: loading, busy: loading }} onPress={submit} disabled={loading} style={[s.cta, loading && { opacity: 0.7 }]}>
          {loading ? <ActivityIndicator color={Palette.ink} /> : <Text style={s.ctaTxt}>Save new password</Text>}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel and log out" onPress={onCancel} style={s.link}><Text style={s.linkTxt}>Cancel</Text></Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: Palette.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: GUTTER, paddingVertical: 40 },
  title: { color: Palette.ink, fontSize: 32, lineHeight: 40, fontFamily: Typography.fontFamilyMedium },
  sub: { color: Palette.silver, fontSize: TypeScale.body, marginTop: 6, marginBottom: 24, fontFamily: Typography.fontFamilyRegular },
  input: { minHeight: 52, borderRadius: 26, borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', backgroundColor: Palette.panel, color: Palette.ink, paddingHorizontal: 20, fontSize: TypeScale.body, marginBottom: 12, fontFamily: Typography.fontFamilyRegular },
  banner: { borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,148,128,0.45)', backgroundColor: '#1C1312', padding: 14, marginTop: 8 },
  bannerTxt: { color: Palette.ink, fontSize: TypeScale.label, lineHeight: 22, fontFamily: Typography.fontFamilyRegular },
  bannerCode: { color: Palette.smoke, fontSize: TypeScale.micro, marginTop: 6, fontFamily: Typography.fontFamilyRegular },
  cta: { minHeight: 52, borderRadius: 26, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', backgroundColor: Palette.glass, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  ctaTxt: { color: Palette.ink, fontSize: TypeScale.body, fontFamily: Typography.fontFamilyMedium },
  link: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  linkTxt: { color: Palette.silver, fontSize: TypeScale.label, fontFamily: Typography.fontFamilyMedium },
});
