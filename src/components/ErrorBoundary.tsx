import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Orb } from './Orb';
import { Palette, TypeScale } from '../theme/tokens';
import { THEMES } from '../theme/themes';

interface State { failed: boolean }

/**
 * If a screen throws while drawing, the person sees a calm page with a way back instead of the app closing.
 * It uses fixed colours, because the theme itself may be what failed.
 */
export default class ErrorBoundary extends React.Component<{ children: React.ReactNode; onError?: (e: unknown) => void }, State> {
  state: State = { failed: false };
  static getDerivedStateFromError(): State { return { failed: true }; }
  componentDidCatch(error: unknown) { try { this.props.onError?.(error); console.warn('[Q] A screen failed to draw', error); } catch { /* never throw from the safety net */ } }
  retry = () => this.setState({ failed: false });
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={s.wrap} accessibilityRole="alert">
        <Orb size={130} theme={THEMES.q} />
        <Text style={s.title}>Something went wrong</Text>
        <Text style={s.body}>Your data is safe on this phone and in your account. Try again.</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={this.retry} style={s.btn}>
          <Text style={s.btnTxt}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: Palette.bg, alignItems: 'center', justifyContent: 'center', padding: 32 },
  title: { color: '#FFF6E6', fontSize: 22, marginTop: 36, textAlign: 'center' },
  body: { color: '#D2C6AE', fontSize: TypeScale.body, marginTop: 8, textAlign: 'center', lineHeight: 24 },
  btn: { marginTop: 28, minHeight: 52, minWidth: 180, borderRadius: 26, backgroundColor: '#E9B443', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  btnTxt: { color: '#2A1C04', fontSize: TypeScale.body, fontWeight: '600' },
});
