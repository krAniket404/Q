import React from 'react';
import { Alert, TextInput } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import * as fs from 'fs';
import * as path from 'path';

jest.setTimeout(30000);
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('../src/lib/firebase', () => ({ getFirebaseAuth: jest.fn(), getFirebaseFirestore: jest.fn(), getServerTimestamp: jest.fn() }));
jest.mock('../src/lib/supabase', () => ({ supabase: { auth: {} } }));
jest.mock('../src/lib/auth', () => ({ ...jest.requireActual('../src/lib/auth'), signInUser: jest.fn(), signUpUser: jest.fn(), sendPasswordReset: jest.fn(), resendConfirmation: jest.fn(), updatePassword: jest.fn() }));

import AuthScreen from '../src/screens/AuthScreen';
import SettingsScreen from '../src/screens/SettingsScreen';
import { signInUser, signUpUser, sendPasswordReset, resendConfirmation, updatePassword } from '../src/lib/auth';
import NewPasswordScreen from '../src/screens/NewPasswordScreen';
import { THEMES } from '../src/theme/themes';

const resendMock = resendConfirmation as jest.Mock, updateMock = updatePassword as jest.Mock;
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
test('when a confirmation email is needed, the user is told to check their email', async () => {
  signUp.mockResolvedValue({ backend: 'supabase', uid: 's', email: 'a@b.com', needsEmailConfirmation: true });
  const r = await open(); await press(r, 'Sign up mode');
  await type(r, 'Email', 'a@b.com'); await type(r, 'Password', 'secret1'); await type(r, 'Confirm password', 'secret1'); await press(r, 'Create account');
  const t = allText(r); expect(t).toContain('Check your email'); expect(t).toContain('We sent a link to a@b.com');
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
    const onLogout = jest.fn();
    let r: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<SettingsScreen {...props} accountEmail="a@b.com" onLogout={onLogout} />); });
    expect(allText(r!)).toContain('a@b.com');
    expect(allText(r!)).toMatch(/forget your data/);                           // what it does is said up front, no pop-up
    await ReactTestRenderer.act(async () => { by(r!, 'Log out').props.onPress(); });
    expect(onLogout).not.toHaveBeenCalled();                                  // the first tap only arms the button
    expect(allText(r!)).toContain('Tap again to log out');
    await ReactTestRenderer.act(async () => { by(r!, 'Tap again to log out: Log out').props.onPress(); });
    expect(onLogout).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(() => r!.unmount());
  });
  test('no Account card when nobody is signed in', async () => {
    let r: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<SettingsScreen {...props} />); });
    expect(allText(r!)).not.toContain('Signed in as');
    await ReactTestRenderer.act(() => r!.unmount());
  });
  test('App wiring: logs out, clears alerts and local data, then shows the sign-in screen', () => {
    const app = fs.readFileSync(path.join(__dirname, '..', 'App.tsx'), 'utf8');
    const body = app.slice(app.indexOf('const handleLogout'), app.indexOf('const checkPermission'));
    const order = ['signOutEverywhere()', 'clearNotificationState()', 'resetAppData()', 'setSession(null)'].map(s => body.indexOf(s));
    expect(order.every(i => i > 0)).toBe(true); expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(app).toContain('onLogout={handleLogout}'); expect(app).toContain('accountEmail={(session as any)?.email ?? null}');
    expect(app).not.toMatch(/react-native-firebase/);                         // Supabase is the only account system
    expect(app).not.toMatch(/getFirebase/);
  });
});

describe('App wiring: consent comes before SMS access', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'App.tsx'), 'utf8');
  test('sign-in, then consent, then the permission screen, in that order', () => {
    const a = app.indexOf('<AuthScreen />'), b = app.indexOf('<ConsentScreen'), c = app.indexOf('onPress={requestPermission}');
    expect(a).toBeGreaterThan(0); expect(b).toBeGreaterThan(a); expect(c).toBeGreaterThan(b);
  });
  test('denying SMS no longer closes the app', () => {
    expect(app).not.toMatch(/BackHandler\.exitApp/); expect(app).toContain('setPermissionDenied(true)'); expect(app).toContain('Linking.openSettings');
  });
});

describe('email confirmation', () => {
  // The countdown re-arms itself after every second, so it has to be advanced one second at a time.
  const tick = async (secs: number) => { for (let i = 0; i < secs; i++) { await ReactTestRenderer.act(async () => { jest.advanceTimersByTime(1000); }); } };
  const signUpAs = async (r: ReactTestRenderer.ReactTestRenderer) => {
    await press(r, 'Sign up mode'); await type(r, 'Email', 'new@b.com'); await type(r, 'Password', 'secret1'); await type(r, 'Confirm password', 'secret1'); await press(r, 'Create account');
  };
  beforeEach(() => { jest.useFakeTimers(); resendMock.mockResolvedValue(undefined); signUp.mockResolvedValue({ backend: 'supabase', uid: 'u', email: 'new@b.com', needsEmailConfirmation: true }); });
  afterEach(() => { jest.useRealTimers(); });

  test('after sign-up the screen says to check the email, and resend is locked for a minute', async () => {
    const r = await open(); await signUpAs(r);
    const t = allText(r);
    expect(t).toContain('Check your email'); expect(t).toContain('new@b.com'); expect(t).toContain('Resend email in 60s');
    await press(r, 'Resend confirmation email'); expect(resendMock).not.toHaveBeenCalled();
    await tick(60);
    expect(allText(r)).toContain('Resend email');
    expect(allText(r)).not.toContain('Resend email in');
    await press(r, 'Resend confirmation email'); expect(resendMock).toHaveBeenCalledWith('new@b.com'); expect(allText(r)).toContain('We sent a new link');
    await ReactTestRenderer.act(() => r.unmount());
  });
  test('"I have confirmed" goes to log in with the email filled in', async () => {
    const r = await open(); await signUpAs(r);
    await press(r, 'I have confirmed, log in');
    expect(allText(r)).toContain('Welcome back');
    expect(r.root.findAllByType(TextInput).find(n => n.props.accessibilityLabel === 'Email')!.props.value).toBe('new@b.com');
    await ReactTestRenderer.act(() => r.unmount());
  });
  test('"Use a different email" goes back to sign up', async () => {
    const r = await open(); await signUpAs(r);
    await press(r, 'Use a different email'); expect(allText(r)).toContain('Create your account');
    await ReactTestRenderer.act(() => r.unmount());
  });
  test('a failed resend explains itself', async () => {
    resendMock.mockRejectedValue(Object.assign(new Error('rate'), { code: 'over_email_send_rate_limit' }));
    const r = await open(); await signUpAs(r);
    await tick(60);
    await press(r, 'Resend confirmation email'); expect(allText(r)).toContain('Too many attempts');
    await ReactTestRenderer.act(() => r.unmount());
  });
  test('logging in before confirming offers to resend the email', async () => {
    signIn.mockRejectedValue(Object.assign(new Error('Email not confirmed'), { code: 'email_not_confirmed' }));
    const r = await open(); await type(r, 'Email', 'new@b.com'); await type(r, 'Password', 'secret1'); await press(r, 'Log in');
    expect(allText(r)).toContain('Confirm your email first');
    await press(r, 'Resend confirmation email'); expect(resendMock).toHaveBeenCalledWith('new@b.com');
    await ReactTestRenderer.act(() => r.unmount());
  });
});

describe('choosing a new password after the reset email', () => {
  const openNew = async (onDone = jest.fn(), onCancel = jest.fn()) => { let r!: ReactTestRenderer.ReactTestRenderer; await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<NewPasswordScreen onDone={onDone} onCancel={onCancel} />); }); return { r, onDone, onCancel }; };
  beforeEach(() => { updateMock.mockResolvedValue(undefined); });
  test('too short or mismatched passwords never reach the server', async () => {
    const { r } = await openNew();
    await type(r, 'New password', 'abc'); await type(r, 'Confirm new password', 'abc'); await press(r, 'Save new password'); expect(allText(r)).toContain('at least 6');
    await type(r, 'New password', 'secret1'); await type(r, 'Confirm new password', 'secret2'); await press(r, 'Save new password'); expect(allText(r)).toContain("don't match");
    expect(updateMock).not.toHaveBeenCalled();
    await ReactTestRenderer.act(() => r.unmount());
  });
  test('saves and finishes', async () => {
    const { r, onDone } = await openNew();
    await type(r, 'New password', 'secret1'); await type(r, 'Confirm new password', 'secret1'); await press(r, 'Save new password');
    expect(updateMock).toHaveBeenCalledWith('secret1'); expect(onDone).toHaveBeenCalled();
    await ReactTestRenderer.act(() => r.unmount());
  });
  test('an old password is refused in words, and cancel logs out', async () => {
    updateMock.mockRejectedValue(Object.assign(new Error('New password should be different from the old password.'), { code: 'same_password' }));
    const { r, onDone, onCancel } = await openNew();
    await type(r, 'New password', 'secret1'); await type(r, 'Confirm new password', 'secret1'); await press(r, 'Save new password');
    expect(allText(r)).toContain('have not used before'); expect(onDone).not.toHaveBeenCalled();
    await press(r, 'Cancel and log out'); expect(onCancel).toHaveBeenCalled();
    await ReactTestRenderer.act(() => r.unmount());
  });
});

describe('App wiring: email links', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'App.tsx'), 'utf8');
  test('links are handled on a cold start and while the app is open', () => {
    expect(app).toContain('Linking.getInitialURL()'); expect(app).toContain("Linking.addEventListener('url'");
  });
  test('the new-password screen takes priority over the home screen and the sign-in screen', () => {
    const a = app.indexOf('<NewPasswordScreen'), b = app.indexOf('return <AuthScreen />');
    expect(a).toBeGreaterThan(0); expect(a).toBeLessThan(b);
  });
});

