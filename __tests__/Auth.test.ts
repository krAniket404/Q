jest.mock('../src/lib/firebase', () => ({ getFirebaseAuth: jest.fn(), getFirebaseFirestore: jest.fn(), getServerTimestamp: jest.fn(() => 'TS') }));
jest.mock('../src/lib/supabase', () => ({ supabase: { auth: { signUp: jest.fn(), signInWithPassword: jest.fn(), signOut: jest.fn(), resetPasswordForEmail: jest.fn() } } }));

import { getFirebaseAuth, getFirebaseFirestore } from '../src/lib/firebase';
import { supabase } from '../src/lib/supabase';
import { AuthError, describeAuthError, sendPasswordReset, signInUser, signOutEverywhere, signUpUser, validateCredentials } from '../src/lib/auth';

const fb: any = { createUserWithEmailAndPassword: jest.fn(), signInWithEmailAndPassword: jest.fn(), signOut: jest.fn(), sendPasswordResetEmail: jest.fn() };
const sb: any = supabase.auth;
const setDoc = jest.fn(); const db = { collection: jest.fn(() => ({ doc: jest.fn(() => ({ set: setDoc })) })) };
const fbErr = (code: string) => Object.assign(new Error(code), { code });

beforeEach(() => {
  jest.clearAllMocks();
  (getFirebaseAuth as jest.Mock).mockReturnValue(fb);
  (getFirebaseFirestore as jest.Mock).mockReturnValue(db);
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  fb.createUserWithEmailAndPassword.mockResolvedValue({ user: { uid: 'F1', email: 'a@b.com' } });
  fb.signInWithEmailAndPassword.mockResolvedValue({ user: { uid: 'F1', email: 'a@b.com' } });
  fb.signOut.mockResolvedValue(undefined); fb.sendPasswordResetEmail.mockResolvedValue(undefined);
  sb.signUp.mockResolvedValue({ data: { user: { id: 'S1', email: 'a@b.com', identities: [{}] }, session: { access_token: 'x' } }, error: null });
  sb.signInWithPassword.mockResolvedValue({ data: { user: { id: 'S1', email: 'a@b.com' } }, error: null });
  sb.signOut.mockResolvedValue({ error: null }); sb.resetPasswordForEmail.mockResolvedValue({ error: null });
});

describe('checks before any server is bothered', () => {
  test.each([
    ['', 'x', {}, 'Enter your email address.'],
    ['nope', 'secret1', {}, "That doesn't look like an email address."],
    ['a@b', 'secret1', {}, "That doesn't look like an email address."],
    ['a@b.com', '', {}, 'Enter your password.'],
    ['a@b.com', '12345', { signUp: true }, 'Use at least 6 characters for your password.'],
    ['a@b.com', 'secret1', { signUp: true, confirm: 'secret2' }, "The two passwords don't match."],
  ])('%j / %j', (e, p, o, want) => { expect(validateCredentials(e as string, p as string, o as any)).toBe(want); });
  test('good input passes, and spaces around an email are ignored', () => {
    expect(validateCredentials('  a@b.com ', 'secret1', { signUp: true, confirm: 'secret1' })).toBeNull();
    expect(validateCredentials('a@b.com', '123', {})).toBeNull();      // length is only enforced when signing up
  });
});

describe('error messages', () => {
  test.each([
    [{ code: 'auth/invalid-credential' }, /don't match/], [{ code: 'auth/wrong-password' }, /don't match/], [{ message: 'Invalid login credentials' }, /don't match/],
    [{ code: 'auth/user-not-found' }, /No account/], [{ code: 'auth/email-already-in-use' }, /already exists/], [{ message: 'User already registered' }, /already exists/],
    [{ code: 'auth/weak-password' }, /6 characters/], [{ code: 'auth/invalid-email' }, /email address/], [{ code: 'auth/too-many-requests' }, /Too many attempts/],
    [{ message: 'email rate limit exceeded' }, /Too many attempts/], [{ code: 'auth/network-request-failed' }, /internet/], [{ message: 'Network request failed' }, /internet/],
    [{ code: 'auth/operation-not-allowed' }, /switched off on the server/], [{ message: 'Email not confirmed' }, /Confirm your email/], [{ code: 'auth/user-disabled' }, /disabled/],
    [new Error('???'), /Something went wrong/], [null, /Something went wrong/],
  ])('%j', (e, want) => { expect(describeAuthError(e).message).toMatch(want as RegExp); });
  test('the technical code is kept for support', () => { expect(describeAuthError({ code: 'auth/internal-error' }).code).toBe('auth/internal-error'); });
});

describe('sign up', () => {
  test('Firebase account, with a 7-day trial profile', async () => {
    const r = await signUpUser(' a@b.com ', 'secret1');
    expect(r).toEqual({ backend: 'firebase', uid: 'F1', email: 'a@b.com' });
    expect(fb.createUserWithEmailAndPassword).toHaveBeenCalledWith('a@b.com', 'secret1');
    const doc = setDoc.mock.calls[0][0];
    expect(doc.subscription_status).toBe('trialing');
    expect(new Date(doc.trial_end_date).getTime() - Date.now()).toBeGreaterThan(6.9 * 86400000);
    expect(setDoc.mock.calls[0][1]).toEqual({ merge: true });          // never overwrites an existing profile
    expect(sb.signUp).not.toHaveBeenCalled();
  });
  test.each(['auth/email-already-in-use', 'auth/weak-password', 'auth/invalid-email', 'auth/network-request-failed', 'auth/operation-not-allowed', 'auth/too-many-requests'])(
    '%s stops there: no second account is created elsewhere', async code => {
      fb.createUserWithEmailAndPassword.mockRejectedValue(fbErr(code));
      await expect(signUpUser('a@b.com', 'secret1')).rejects.toMatchObject({ code, backend: 'firebase' });
      expect(sb.signUp).not.toHaveBeenCalled();
    });
  test('Firebase unusable on this phone: Supabase takes over', async () => {
    fb.createUserWithEmailAndPassword.mockRejectedValue(fbErr('auth/internal-error'));
    const r = await signUpUser('a@b.com', 'secret1');
    expect(r.backend).toBe('supabase'); expect(r.needsEmailConfirmation).toBe(false);
    expect(sb.signUp).toHaveBeenCalledWith({ email: 'a@b.com', password: 'secret1', options: { emailRedirectTo: 'centiq://login-callback' } });
  });
  test('no Firebase at all: Supabase', async () => { (getFirebaseAuth as jest.Mock).mockReturnValue(null); expect((await signUpUser('a@b.com', 'secret1')).backend).toBe('supabase'); });
  test('Supabase waiting for email confirmation is reported as such', async () => {
    (getFirebaseAuth as jest.Mock).mockReturnValue(null);
    sb.signUp.mockResolvedValue({ data: { user: { id: 'S1', email: 'a@b.com', identities: [{}] }, session: null }, error: null });
    expect(await signUpUser('a@b.com', 'secret1')).toMatchObject({ backend: 'supabase', needsEmailConfirmation: true });
  });
  test('Supabase hides an existing email behind a fake success; that is caught', async () => {
    (getFirebaseAuth as jest.Mock).mockReturnValue(null);
    sb.signUp.mockResolvedValue({ data: { user: { id: 'S1', identities: [] }, session: null }, error: null });
    await expect(signUpUser('a@b.com', 'secret1')).rejects.toMatchObject({ code: 'auth/email-already-in-use' });
  });
  test('a Supabase error is passed on with its backend', async () => {
    (getFirebaseAuth as jest.Mock).mockReturnValue(null);
    sb.signUp.mockResolvedValue({ data: {}, error: { message: 'email rate limit exceeded', status: 429 } });
    const e = await signUpUser('a@b.com', 'secret1').catch(x => x);
    expect(e).toBeInstanceOf(AuthError); expect(e.backend).toBe('supabase'); expect(describeAuthError(e).message).toMatch(/Too many attempts/);
  });
  test('a failing profile write never blocks the sign-up', async () => {
    setDoc.mockRejectedValueOnce(new Error('firestore down'));
    await expect(signUpUser('a@b.com', 'secret1')).resolves.toMatchObject({ backend: 'firebase' });
  });
});

describe('sign in', () => {
  test('Firebase account', async () => { expect(await signInUser('a@b.com', 'secret1')).toEqual({ backend: 'firebase', uid: 'F1', email: 'a@b.com' }); expect(sb.signInWithPassword).not.toHaveBeenCalled(); });
  test('an account that lives in Supabase is found there', async () => {
    fb.signInWithEmailAndPassword.mockRejectedValue(fbErr('auth/invalid-credential'));
    expect(await signInUser('a@b.com', 'secret1')).toMatchObject({ backend: 'supabase', uid: 'S1' });
  });
  test('wrong everywhere: one clear message', async () => {
    fb.signInWithEmailAndPassword.mockRejectedValue(fbErr('auth/invalid-credential'));
    sb.signInWithPassword.mockResolvedValue({ data: {}, error: { message: 'Invalid login credentials' } });
    const e = await signInUser('a@b.com', 'bad').catch(x => x);
    expect(describeAuthError(e).message).toMatch(/don't match/);
  });
  test.each(['auth/network-request-failed', 'auth/too-many-requests', 'auth/user-disabled', 'auth/invalid-email'])('%s is reported straight away', async code => {
    fb.signInWithEmailAndPassword.mockRejectedValue(fbErr(code));
    await expect(signInUser('a@b.com', 'secret1')).rejects.toMatchObject({ code });
    expect(sb.signInWithPassword).not.toHaveBeenCalled();
  });
  test('an unconfirmed Supabase email says so', async () => {
    fb.signInWithEmailAndPassword.mockRejectedValue(fbErr('auth/user-not-found'));
    sb.signInWithPassword.mockResolvedValue({ data: {}, error: { message: 'Email not confirmed' } });
    expect(describeAuthError(await signInUser('a@b.com', 'secret1').catch(x => x)).message).toMatch(/Confirm your email/);
  });
});

describe('log out and password reset', () => {
  test('signs out of both systems, locally', async () => {
    await signOutEverywhere();
    expect(fb.signOut).toHaveBeenCalled(); expect(sb.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
  test('one system failing does not stop the other', async () => {
    fb.signOut.mockRejectedValue(new Error('x'));
    await expect(signOutEverywhere()).resolves.toBeUndefined(); expect(sb.signOut).toHaveBeenCalled();
    fb.signOut.mockResolvedValue(undefined); sb.signOut.mockRejectedValue(new Error('y'));
    await expect(signOutEverywhere()).resolves.toBeUndefined();
  });
  test('reset sends through both systems', async () => { await sendPasswordReset(' a@b.com '); expect(fb.sendPasswordResetEmail).toHaveBeenCalledWith('a@b.com'); expect(sb.resetPasswordForEmail).toHaveBeenCalledWith('a@b.com', expect.any(Object)); });
  test('an unknown email looks exactly like a known one', async () => {
    fb.sendPasswordResetEmail.mockRejectedValue(fbErr('auth/user-not-found'));
    await expect(sendPasswordReset('nobody@b.com')).resolves.toBeUndefined();
  });
  test.each(['auth/invalid-email', 'auth/network-request-failed', 'auth/too-many-requests'])('%s is reported', async code => {
    fb.sendPasswordResetEmail.mockRejectedValue(fbErr(code));
    await expect(sendPasswordReset('a@b.com')).rejects.toMatchObject({ code });
  });
});
