import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import QCore from '../components/QCore';
import { Palette, TypeScale } from '../theme/tokens';
import { Typography } from '../theme/typography';
import { describeAuthError, resendConfirmation, sendPasswordReset, signInUser, signUpUser, validateCredentials } from '../lib/auth';

const RESEND_WAIT = 60;

type Mode = 'login' | 'signup' | 'reset';

/** Log in, create an account, or reset a password. Errors are shown in words, with a code underneath for support. */
export default function AuthScreen() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [exists, setExists] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [info, setInfo] = useState('');
  const [pending, setPending] = useState<string | null>(null);      // email waiting to be confirmed
  const [unconfirmed, setUnconfirmed] = useState(false);            // log-in refused because the email is not confirmed yet
  const [wait, setWait] = useState(0);                              // seconds before "resend" works again
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  useEffect(() => {
    if (wait <= 0) { return; }
    const t = setTimeout(() => setWait(w => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const resend = async () => {
    if (wait > 0 || loading || !email.trim()) { return; }
    setError(null); setLoading(true);
    try { await resendConfirmation(email.trim()); setInfo(`We sent a new link to ${email.trim()}. Check spam too.`); setWait(RESEND_WAIT); }
    catch (e: any) { setError(describeAuthError(e)); }
    finally { setLoading(false); }
  };

  const switchTo = (m: Mode) => { setPending(null); setUnconfirmed(false); setMode(m); setError(null); setExists(false); setInfo(''); setConfirm(''); };

  const submit = async () => {
    if (loading) { return; }
    setError(null); setInfo(''); setUnconfirmed(false);
    if (mode === 'reset') {
      const problem = validateCredentials(email, 'x');
      if (problem) { setError({ message: problem }); return; }
      setLoading(true);
      try { await sendPasswordReset(email.trim()); setInfo(`If an account uses ${email.trim()}, a reset link is on its way. Check your inbox and spam.`); }
      catch (e: any) { setError(describeAuthError(e)); }
      finally { setLoading(false); }
      return;
    }
    const problem = validateCredentials(email, password, { signUp: mode === 'signup', confirm: mode === 'signup' ? confirm : undefined });
    if (problem) { setError({ message: problem }); return; }
    setLoading(true);
    try {
      if (mode === 'signup') {
        const result = await signUpUser(email.trim(), password);
        if (result.needsEmailConfirmation) {
          setPending(result.email); setWait(RESEND_WAIT); setPassword(''); setConfirm('');
        }
        // otherwise the account is signed in already and the app moves on by itself
      } else {
        await signInUser(email.trim(), password);
      }
    } catch (e: any) {
      const d = describeAuthError(e);
      setError(d); setExists(mode === 'signup' && d.code === 'auth/email-already-in-use');
      setUnconfirmed(mode === 'login' && (d.code === 'email_not_confirmed' || /Confirm your email/.test(d.message)));
    } finally {
      setLoading(false);
    }
  };

  const title = mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Welcome back';
  const sub = mode === 'signup' ? 'Your first 7 days are free.' : mode === 'reset' ? "Enter your email and we'll send a link." : 'Log in to pick up where you left off.';
  const cta = mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Log in';

  if (pending) {
    return (
      <KeyboardAvoidingView style={s.wrap}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <View style={s.brand}><QCore state="idle" size={84} /><Text style={s.wordmark} accessibilityRole="header">Q</Text></View>
          <Text style={s.title}>Check your email</Text>
          <Text style={s.sub}>{`We sent a link to ${pending}. Open it on this phone and Q will sign you in.`}</Text>
          {error ? <View style={s.banner} accessibilityRole="alert"><Text style={s.bannerTxt}>{error.message}</Text>{error.code ? <Text style={s.bannerCode}>{`Details: ${error.code}`}</Text> : null}</View> : null}
          {info ? <View style={[s.banner, s.bannerOk]} accessibilityLiveRegion="polite"><Text style={s.bannerTxt}>{info}</Text></View> : null}
          <Pressable accessibilityRole="button" accessibilityLabel="Resend confirmation email" accessibilityState={{ disabled: wait > 0 || loading }} disabled={wait > 0 || loading}
            onPress={resend} style={[s.cta, (wait > 0 || loading) && { opacity: 0.6 }]}>
            <Text style={s.ctaTxt}>{wait > 0 ? `Resend email in ${wait}s` : 'Resend email'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="I have confirmed, log in" onPress={() => { setEmail(pending); switchTo('login'); }} style={s.link}><Text style={s.linkTxt}>I have confirmed, log in</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Use a different email" onPress={() => switchTo('signup')} style={s.link}><Text style={s.linkTxt}>Use a different email</Text></Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView style={s.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={s.brand}>
          <QCore state={loading ? 'analyzing' : 'idle'} size={84} />
          <Text style={s.wordmark} accessibilityRole="header">Q</Text>
        </View>
        <Text style={s.title}>{title}</Text>
        <Text style={s.sub}>{sub}</Text>

        {mode !== 'reset' ? (
          <View style={s.seg} accessibilityRole="tablist">
            {(['login', 'signup'] as const).map(m => (
              <Pressable key={m} accessibilityRole="tab" accessibilityLabel={m === 'login' ? 'Log in mode' : 'Sign up mode'} accessibilityState={{ selected: mode === m }} onPress={() => switchTo(m)} style={[s.segBtn, mode === m && s.segOn]}>
                <Text style={[s.segTxt, mode === m && s.segTxtOn]}>{m === 'login' ? 'Log in' : 'Sign up'}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <TextInput
          accessibilityLabel="Email" placeholder="Email" placeholderTextColor={Palette.smoke} style={s.input}
          value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
          textContentType="emailAddress" autoComplete="email" returnKeyType={mode === 'reset' ? 'send' : 'next'}
          onSubmitEditing={() => (mode === 'reset' ? submit() : passwordRef.current?.focus())} editable={!loading}
        />
        {mode !== 'reset' ? (
          <View style={s.pwRow}>
            <TextInput
              ref={passwordRef} accessibilityLabel="Password" placeholder="Password" placeholderTextColor={Palette.smoke} style={[s.input, { flex: 1, marginBottom: 0 }]}
              value={password} onChangeText={setPassword} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false}
              textContentType={mode === 'signup' ? 'newPassword' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'password'}
              returnKeyType={mode === 'signup' ? 'next' : 'go'} onSubmitEditing={() => (mode === 'signup' ? confirmRef.current?.focus() : submit())} editable={!loading}
            />
            <Pressable accessibilityRole="button" accessibilityLabel={show ? 'Hide password' : 'Show password'} onPress={() => setShow(v => !v)} style={s.showBtn}>
              <Text style={s.showTxt}>{show ? 'Hide' : 'Show'}</Text>
            </Pressable>
          </View>
        ) : null}
        {mode === 'signup' ? (
          <TextInput
            ref={confirmRef} accessibilityLabel="Confirm password" placeholder="Confirm password" placeholderTextColor={Palette.smoke} style={[s.input, { marginTop: 12 }]}
            value={confirm} onChangeText={setConfirm} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false}
            textContentType="newPassword" autoComplete="new-password" returnKeyType="go" onSubmitEditing={submit} editable={!loading}
          />
        ) : null}

        {error ? (
          <View style={s.banner} accessibilityLiveRegion="polite" accessibilityRole="alert">
            <Text style={s.bannerTxt}>{error.message}</Text>
            {error.code && error.code !== 'unknown' ? <Text style={s.bannerCode}>{`Details: ${error.code}`}</Text> : null}
            {unconfirmed ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Resend confirmation email" onPress={resend} disabled={wait > 0 || loading} style={[s.link, { alignItems: 'flex-start', opacity: wait > 0 ? 0.6 : 1 }]}>
                <Text style={s.linkTxt}>{wait > 0 ? `Resend email in ${wait}s` : 'Resend confirmation email'}</Text>
              </Pressable>
            ) : null}
            {exists ? (
              <View style={{ flexDirection: 'row', marginTop: 10 }}>
                <Pressable accessibilityRole="button" accessibilityLabel="Log in with this email" onPress={() => switchTo('login')} style={s.link}><Text style={s.linkTxt}>Log in with this email</Text></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Reset password for this email" onPress={() => switchTo('reset')} style={[s.link, { marginLeft: 16 }]}><Text style={s.linkTxt}>Reset password</Text></Pressable>
              </View>
            ) : null}
          </View>
        ) : null}
        {info ? <View style={[s.banner, s.bannerOk]} accessibilityLiveRegion="polite"><Text style={s.bannerTxt}>{info}</Text></View> : null}

        <Pressable accessibilityRole="button" accessibilityLabel={cta} accessibilityState={{ disabled: loading, busy: loading }} onPress={submit} disabled={loading} style={[s.cta, loading && { opacity: 0.7 }]}>
          {loading ? <ActivityIndicator color={Palette.bg} /> : <Text style={s.ctaTxt}>{cta}</Text>}
        </Pressable>

        {mode === 'login' ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Forgot password" onPress={() => switchTo('reset')} style={s.link}><Text style={s.linkTxt}>Forgot password?</Text></Pressable>
        ) : null}
        {mode === 'reset' ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Back to log in" onPress={() => switchTo('login')} style={s.link}><Text style={s.linkTxt}>Back to log in</Text></Pressable>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={mode === 'login' ? 'Switch to sign up' : 'Switch to log in'} onPress={() => switchTo(mode === 'login' ? 'signup' : 'login')} style={s.link}>
            <Text style={s.linkTxt}>{mode === 'login' ? "New to Q? Create an account" : 'Already have an account? Log in'}</Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: Palette.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 48 },
  brand: { alignItems: 'center', marginBottom: 14 },
  wordmark: { color: Palette.ink, fontSize: 34, marginTop: 8, fontFamily: Typography.fontFamilyBold },
  title: { color: Palette.ink, fontSize: 32, letterSpacing: -1, textAlign: 'center', fontFamily: Typography.fontFamilyBold },
  sub: { color: Palette.silver, fontSize: TypeScale.body, textAlign: 'center', marginTop: 6, marginBottom: 24, fontFamily: Typography.fontFamilyRegular },
  seg: { flexDirection: 'row', borderRadius: 26, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', padding: 3, marginBottom: 18 },
  segBtn: { flex: 1, minHeight: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: Palette.ink },
  segTxt: { color: Palette.silver, fontSize: TypeScale.label, fontFamily: Typography.fontFamilyBold },
  segTxtOn: { color: Palette.bg },
  input: { minHeight: 54, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', backgroundColor: 'rgba(255,255,255,0.04)', color: Palette.ink, paddingHorizontal: 16, fontSize: TypeScale.body, marginBottom: 12, fontFamily: Typography.fontFamilyRegular },
  pwRow: { flexDirection: 'row', alignItems: 'center' },
  showBtn: { minWidth: 64, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  showTxt: { color: Palette.emerald, fontSize: TypeScale.label, fontFamily: Typography.fontFamilyBold },
  banner: { borderRadius: 14, borderWidth: 1, borderColor: 'rgba(224,103,90,0.5)', backgroundColor: 'rgba(224,103,90,0.1)', padding: 14, marginTop: 14 },
  bannerOk: { borderColor: 'rgba(95,211,162,0.5)', backgroundColor: 'rgba(95,211,162,0.1)' },
  bannerTxt: { color: Palette.ink, fontSize: TypeScale.label, lineHeight: 22, fontFamily: Typography.fontFamilyRegular },
  bannerCode: { color: Palette.smoke, fontSize: TypeScale.micro, marginTop: 6, fontFamily: Typography.fontFamilyRegular },
  cta: { minHeight: 54, borderRadius: 27, backgroundColor: Palette.ink, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  ctaTxt: { color: Palette.bg, fontSize: TypeScale.body, fontFamily: Typography.fontFamilyBold },
  link: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  linkTxt: { color: Palette.silver, fontSize: TypeScale.label, fontFamily: Typography.fontFamilyMedium },
});
