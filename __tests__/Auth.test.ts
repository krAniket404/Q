jest.mock('../src/lib/supabase', () => ({ supabase: { auth: { signUp: jest.fn(), signInWithPassword: jest.fn(), signOut: jest.fn(), resetPasswordForEmail: jest.fn(), resend: jest.fn(), updateUser: jest.fn() } } }));

import { supabase } from '../src/lib/supabase';
import { AuthError, describeAuthError, resendConfirmation, sendPasswordReset, signInUser, signOutEverywhere, signUpUser, updatePassword, validateCredentials, validateNewPassword } from '../src/lib/auth';

const sb: any = supabase.auth;
const user = (extra: any = {}) => ({ id: 'S1', email: 'a@b.com', identities: [{}], ...extra });

beforeEach(() => {
  jest.clearAllMocks();
  sb.signUp.mockResolvedValue({ data: { user: user(), session: { access_token: 'x' } }, error: null });
  sb.signInWithPassword.mockResolvedValue({ data: { user: user() }, error: null });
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
  test('a new account, with spaces around the email ignored', async () => {
    expect(await signUpUser(' a@b.com ', 'secret1')).toEqual({ backend: 'supabase', uid: 'S1', email: 'a@b.com', needsEmailConfirmation: false });
    expect(sb.signUp).toHaveBeenCalledWith({ email: 'a@b.com', password: 'secret1', options: { emailRedirectTo: 'centiq://login-callback' } });
  });
  test('waiting for email confirmation is reported as such', async () => {
    sb.signUp.mockResolvedValue({ data: { user: user(), session: null }, error: null });
    expect(await signUpUser('a@b.com', 'secret1')).toMatchObject({ needsEmailConfirmation: true });
  });
  test('"Confirm email" ON: an existing email gets a fake success with no identities; that is caught', async () => {
    sb.signUp.mockResolvedValue({ data: { user: user({ identities: [] }), session: null }, error: null });
    const e = await signUpUser('a@b.com', 'secret1').catch(x => x);
    expect(e).toBeInstanceOf(AuthError); expect(e.code).toBe('auth/email-already-in-use'); expect(describeAuthError(e).message).toMatch(/already exists/);
  });
  test.each([
    [{ message: 'User already registered', code: 'user_already_exists', status: 422 }],
    [{ message: 'A user with this email address has already been registered', code: 'email_exists' }],
    [{ message: 'User already registered' }],
  ])('"Confirm email" OFF: the explicit error is recognised: %j', async err => {
    sb.signUp.mockResolvedValue({ data: { user: null, session: null }, error: err });
    expect(describeAuthError(await signUpUser('a@b.com', 'secret1').catch(x => x)).message).toMatch(/already exists/);
  });
  test('weak password and rate limits are explained', async () => {
    sb.signUp.mockResolvedValue({ data: {}, error: { message: 'Password should be at least 6 characters', code: 'weak_password' } });
    expect(describeAuthError(await signUpUser('a@b.com', 'abc').catch(x => x)).message).toMatch(/6 characters/);
    sb.signUp.mockResolvedValue({ data: {}, error: { message: 'email rate limit exceeded', status: 429 } });
    expect(describeAuthError(await signUpUser('a@b.com', 'secret1').catch(x => x)).message).toMatch(/Too many attempts/);
  });
  test('no user returned is an error, not a silent success', async () => {
    sb.signUp.mockResolvedValue({ data: { user: null, session: null }, error: null });
    await expect(signUpUser('a@b.com', 'secret1')).rejects.toBeInstanceOf(AuthError);
  });
});

describe('sign in', () => {
  test('works', async () => { expect(await signInUser(' a@b.com ', 'secret1')).toEqual({ backend: 'supabase', uid: 'S1', email: 'a@b.com' }); expect(sb.signInWithPassword).toHaveBeenCalledWith({ email: 'a@b.com', password: 'secret1' }); });
  test.each([
    [{ message: 'Invalid login credentials', code: 'invalid_credentials' }, /don't match/],
    [{ message: 'Email not confirmed', code: 'email_not_confirmed' }, /Confirm your email/],
    [{ message: 'Failed to fetch' }, /internet/],
  ])('%j', async (err, want) => {
    sb.signInWithPassword.mockResolvedValue({ data: {}, error: err });
    expect(describeAuthError(await signInUser('a@b.com', 'secret1').catch(x => x)).message).toMatch(want as RegExp);
  });
});

describe('log out and password reset', () => {
  test('signs out locally', async () => { await signOutEverywhere(); expect(sb.signOut).toHaveBeenCalledWith({ scope: 'local' }); });
  test('a failing sign-out never throws', async () => { sb.signOut.mockRejectedValue(new Error('x')); await expect(signOutEverywhere()).resolves.toBeUndefined(); });
  test('reset sends the email', async () => { await sendPasswordReset(' a@b.com '); expect(sb.resetPasswordForEmail).toHaveBeenCalledWith('a@b.com', expect.any(Object)); });
  test('an unknown email looks exactly like a known one', async () => {
    sb.resetPasswordForEmail.mockResolvedValue({ error: { message: 'User not found' } });
    await expect(sendPasswordReset('nobody@b.com')).resolves.toBeUndefined();
  });
  test('rate limits and network problems are reported', async () => {
    sb.resetPasswordForEmail.mockResolvedValue({ error: { message: 'email rate limit exceeded', status: 429 } });
    await expect(sendPasswordReset('a@b.com')).rejects.toBeInstanceOf(AuthError);
  });
});

describe('email confirmation and new password', () => {
  test('resend asks Supabase for a new sign-up email, with the app link', async () => {
    sb.resend.mockResolvedValue({ error: null });
    await resendConfirmation(' a@b.com ');
    expect(sb.resend).toHaveBeenCalledWith({ type: 'signup', email: 'a@b.com', options: { emailRedirectTo: 'centiq://login-callback' } });
  });
  test('a refused resend becomes an AuthError', async () => {
    sb.resend.mockResolvedValue({ error: { message: 'email rate limit exceeded', code: 'over_email_send_rate_limit' } });
    const e = await resendConfirmation('a@b.com').catch(x => x); expect(e).toBeInstanceOf(AuthError); expect(describeAuthError(e).message).toMatch(/Too many attempts/);
  });
  test('new password rules', () => {
    expect(validateNewPassword('', '')).toMatch(/Enter a new password/); expect(validateNewPassword('abc', 'abc')).toMatch(/6 characters/);
    expect(validateNewPassword('secret1', 'secret2')).toMatch(/match/); expect(validateNewPassword('secret1', 'secret1')).toBeNull();
  });
  test('updating the password', async () => {
    sb.updateUser.mockResolvedValue({ error: null }); await updatePassword('secret1'); expect(sb.updateUser).toHaveBeenCalledWith({ password: 'secret1' });
    sb.updateUser.mockResolvedValue({ error: { message: 'New password should be different from the old password.', code: 'same_password' } });
    expect(describeAuthError(await updatePassword('secret1').catch(x => x)).message).toMatch(/not used before/);
  });
  test('expired links and lost sessions are explained', () => {
    expect(describeAuthError({ code: 'otp_expired', message: 'x' }).message).toMatch(/expired or was already used/);
    expect(describeAuthError({ message: 'Auth session missing!' }).message).toMatch(/no longer valid/);
  });
});

