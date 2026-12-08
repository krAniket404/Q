import React from 'react';
import { Alert, TextInput } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import * as fs from 'fs';
import * as path from 'path';

jest.setTimeout(30000);
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('../src/lib/firebase', () => ({ getFirebaseAuth: jest.fn(), getFirebaseFirestore: jest.fn(), getServerTimestamp: jest.fn() }));
jest.mock('../src/lib/supabase', () => ({ supabase: { auth: {} } }));
jest.mock('../src/lib/auth', () => ({ ...jest.requireActual('../src/lib/auth'), signInUser: jest.fn(), signUpUser: jest.fn(), sendPasswordReset: jest.fn() }));

import AuthScreen from '../src/screens/AuthScreen';
import SettingsScreen from '../src/screens/SettingsScreen';
import { signInUser, signUpUser, sendPasswordReset } from '../src/lib/auth';
import { THEMES } from '../src/theme/themes';

const signIn = signInUser as jest.Mock, signUp = signUpUser as jest.Mock, reset = sendPasswordReset as jest.Mock;
const allText = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAll(() => true).flatMap(n => n.children.filter(c => typeof c === 'string') as string[]).join(' | ');
const by = (r: ReactTestRenderer.ReactTestRenderer, label: string) => r.root.findAll(n => n.props.accessibilityLabel === label && (typeof n.props.onPress === 'function' || typeof n.props.onChangeText === 'function'))[0];
const settle = async () => { await ReactTestRenderer.act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); }); };
const type = async (r: ReactTestRenderer.ReactTestRenderer, label: string, text: string) => { await ReactTestRenderer.act(async () => { by(r, label).props.onChangeText(text); }); };
const press = async (r: ReactTestRenderer.ReactTestRenderer, label: string) => { await ReactTestRenderer.act(async () => { by(r, label).props.onPress(); await Promise.resolve(); }); await settle(); };
async function open() { let r: ReactTestRenderer.ReactTestRenderer; await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<AuthScreen />); }); return r!; }
beforeEach(() => { jest.clearAllMocks(); signIn.mockResolvedValue({ backend: 'firebase', uid: 'u', email: 'a@b.com' }); signUp.mockResolvedValue({ backend: 'firebase', uid: 'u', email: 'a@b.com' }); reset.mockResolvedValue(undefined); });

test('opens on log in, with everything needed to recover', async () => {
  const r = await open(); const t = allText(r);
  expect(t).toContain('Welcome back'); expect(t).toContain('Forgot password?'); expect(t).toContain('New to Q?');
  expect(by(r, 'Confirm password')).toBeUndefined();
  await ReactTestRenderer.act(() => r.unmount());
});
test('empty or malformed input is explained on the spot, without calling the server', async () => {
  const r = await open();
  await press(r, 'Log in'); expect(allText(r)).toContain('Enter your email address.');
  await type(r, 'Email', 'not-an-email'); await press(r, 'Log in'); expect(allText(r)).toContain("doesn't look like an email");
  await type(r, 'Email', 'a@b.com'); await press(r, 'Log in'); expect(allText(r)).toContain('Enter your password.');
  expect(signIn).not.toHaveBeenCalled();
  await ReactTestRenderer.act(() => r.unmount());
});
test('logging in sends the trimmed email', async () => {
  const r = await open();
  await type(r, 'Email', '  a@b.com '); await type(r, 'Password', 'secret1');
  await press(r, 'Log in');
  expect(signIn).toHaveBeenCalledWith('a@b.com', 'secret1');
  await ReactTestRenderer.act(() => r.unmount());
});
test('a failed login says why in plain words, with the code underneath', async () => {
  signIn.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/invalid-credential' }));
  const r = await open(); await type(r, 'Email', 'a@b.com'); await type(r, 'Password', 'wrong'); await press(r, 'Log in');
  const t = allText(r); expect(t).toContain("don't match"); expect(t).toContain('Details: auth/invalid-credential');
  await ReactTestRenderer.act(() => r.unmount());
});
test('a slow request cannot be sent twice', async () => {
  let done: any; signIn.mockImplementation(() => new Promise(res => { done = res; }));
  const r = await open(); await type(r, 'Email', 'a@b.com'); await type(r, 'Password', 'secret1');
  await press(r, 'Log in'); await press(r, 'Log in');
  expect(signIn).toHaveBeenCalledTimes(1);
  await ReactTestRenderer.act(async () => { done({}); await Promise.resolve(); });
  await ReactTestRenderer.act(() => r.unmount());
});
test('sign up asks for a matching password of at least 6 characters', async () => {
  const r = await open(); await press(r, 'Sign up mode');
  expect(by(r, 'Confirm password')).toBeTruthy(); expect(allText(r)).toContain('Create your account');
  await type(r, 'Email', 'a@b.com'); await type(r, 'Password', '12345'); await type(r, 'Confirm password', '12345'); await press(r, 'Create account');
  expect(allText(r)).toContain('at least 6 characters');
  await type(r, 'Password', 'secret1'); await type(r, 'Confirm password', 'secret2'); await press(r, 'Create account');
  expect(allText(r)).toContain("passwords don't match"); expect(signUp).not.toHaveBeenCalled();
  await type(r, 'Confirm password', 'secret1'); await press(r, 'Create account');
  expect(signUp).toHaveBeenCalledWith('a@b.com', 'secret1');
  await ReactTestRenderer.act(() => r.unmount());
});
test('when a confirmation email is needed, the user is told and sent back to log in', async () => {
  signUp.mockResolvedValue({ backend: 'supabase', uid: 's', email: 'a@b.com', needsEmailConfirmation: true });
  const r = await open(); await press(r, 'Sign up mode');
  await type(r, 'Email', 'a@b.com'); await type(r, 'Password', 'secret1'); await type(r, 'Confirm password', 'secret1'); await press(r, 'Create account');
  const t = allText(r); expect(t).toContain('We sent a confirmation link to a@b.com'); expect(t).toContain('Welcome back');
  await ReactTestRenderer.act(() => r.unmount());
});
test('an existing email is explained', async () => {
  signUp.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/email-already-in-use' }));
  const r = await open(); await press(r, 'Sign up mode');
  await type(r, 'Email', 'a@b.com'); await type(r, 'Password', 'secret1'); await type(r, 'Confirm password', 'secret1'); await press(r, 'Create account');
  expect(allText(r)).toContain('already exists');
  await ReactTestRenderer.act(() => r.unmount());
});
test('show / hide password', async () => {
  const r = await open();
  const field = () => r.root.findAllByType(TextInput).find(n => n.props.accessibilityLabel === 'Password')!;
  expect(field().props.secureTextEntry).toBe(true);
  await press(r, 'Show password'); expect(field().props.secureTextEntry).toBe(false);
  await press(r, 'Hide password'); expect(field().props.secureTextEntry).toBe(true);
  await ReactTestRenderer.act(() => r.unmount());
});
test('forgotten password: ask, confirm without revealing whether the email exists, go back', async () => {
  const r = await open(); await press(r, 'Forgot password');
  expect(allText(r)).toContain('Reset your password'); expect(by(r, 'Password')).toBeUndefined();
  await type(r, 'Email', 'a@b.com'); await press(r, 'Send reset link');
  expect(reset).toHaveBeenCalledWith('a@b.com'); expect(allText(r)).toContain('If an account uses a@b.com');
  await press(r, 'Back to log in'); expect(allText(r)).toContain('Welcome back');
  await ReactTestRenderer.act(() => r.unmount());
});
test('switching between log in and sign up clears old errors', async () => {
  const r = await open(); await press(r, 'Log in'); expect(allText(r)).toContain('Enter your email address.');
  await press(r, 'Sign up mode'); expect(allText(r)).not.toContain('Enter your email address.');
  await ReactTestRenderer.act(() => r.unmount());
});

describe('logging out', () => {
  const props: any = { mode: 'strict', setMode: jest.fn(), resetAppData: jest.fn(), userLabels: [], pinnedFeatures: [], togglePin: jest.fn(), currentThemeId: 'q', setTheme: jest.fn(), isBiometricEnabled: false, setIsBiometricEnabled: jest.fn(), theme: THEMES.q };
  test('Settings shows who is signed in, and confirms before logging out', async () => {
    const onLogout = jest.fn(); const spy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    let r: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<SettingsScreen {...props} accountEmail="a@b.com" onLogout={onLogout} />); });
    expect(allText(r!)).toContain('a@b.com');
    await ReactTestRenderer.act(async () => { by(r!, 'Log out').props.onPress(); });
    expect(onLogout).not.toHaveBeenCalled();                                  // nothing happens until confirmed
    const buttons = spy.mock.calls[0][2] as any[];
    expect(buttons.map(b => b.text)).toEqual(['Cancel', 'Log out']);
    expect(String(spy.mock.calls[0][1])).toMatch(/forget your data/);
    buttons[1].onPress(); expect(onLogout).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(() => r!.unmount());
  });
  test('no Account card when nobody is signed in', async () => {
    let r: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<SettingsScreen {...props} />); });
    expect(allText(r!)).not.toContain('Signed in as');
    await ReactTestRenderer.act(() => r!.unmount());
  });
  test('App wiring: logs out of both systems, clears alerts and local data, then shows the sign-in screen', () => {
    const app = fs.readFileSync(path.join(__dirname, '..', 'App.tsx'), 'utf8');
    const body = app.slice(app.indexOf('const handleLogout'), app.indexOf('const checkPermission'));
    const order = ['signOutEverywhere()', 'clearNotificationState()', 'resetAppData()', 'setSession(null)'].map(s => body.indexOf(s));
    expect(order.every(i => i > 0)).toBe(true); expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(app).toContain('onLogout={handleLogout}'); expect(app).toContain('accountEmail={(session as any)?.email ?? null}');
    expect(app).toMatch(/Signed out of Firebase/);                              // the Firebase listener now notices a sign-out
  });
});
