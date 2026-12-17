import { supabase } from './supabase';

/**
 * Sign-up, sign-in, sign-out and password reset for Q.
 * Supabase is the only account system, so "this email already has an account" has exactly one source of truth.
 */
export type Backend = 'supabase';
export interface AuthResult { backend: Backend; uid: string; email: string; needsEmailConfirmation?: boolean; }

export class AuthError extends Error {
  code: string; backend?: Backend; original?: any;
  constructor(code: string, message: string, backend?: Backend, original?: any) { super(message); this.name = 'AuthError'; this.code = code; this.backend = backend; this.original = original; }
}

const REDIRECT = 'centiq://login-callback';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Checks what can be checked on the phone before bothering a server. Returns a message, or null when fine. */
export function validateCredentials(email: string, password: string, opts: { signUp?: boolean; confirm?: string } = {}): string | null {
  if (!email.trim()) { return 'Enter your email address.'; }
  if (!EMAIL_RE.test(email.trim())) { return "That doesn't look like an email address."; }
  if (!password) { return 'Enter your password.'; }
  if (opts.signUp) {
    if (password.length < 6) { return 'Use at least 6 characters for your password.'; }
    if (opts.confirm !== undefined && opts.confirm !== password) { return "The two passwords don't match."; }
  }
  return null;
}

/** A plain-language message, plus the technical code so a problem can be reported precisely. */
export function describeAuthError(e: any): { message: string; code: string } {
  const code: string = e?.code || e?.name || (typeof e?.status === 'number' ? String(e.status) : '') || 'unknown';
  const msg: string = String(e?.message || e?.error_description || '');
  const has = (s: string) => msg.toLowerCase().includes(s);
  let message: string;
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'invalid_credentials' || has('invalid login credentials')) { message = "That email and password don't match. If you're new here, switch to Sign up."; }
  else if (code === 'auth/user-not-found') { message = 'No account uses that email. Switch to Sign up to create one.'; }
  else if (code === 'auth/email-already-in-use' || code === 'user_already_exists' || code === 'email_exists' || has('already registered') || has('already been registered')) { message = 'An account with this email already exists. Log in instead, or reset your password.'; }
  else if (code === 'auth/weak-password' || code === 'weak_password' || has('password should be at least') || has('weak password')) { message = 'Use at least 6 characters for your password.'; }
  else if (code === 'auth/invalid-email' || has('unable to validate email') || has('invalid format')) { message = "That doesn't look like an email address."; }
  else if (code === 'auth/too-many-requests' || code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || has('rate limit') || has('too many requests') || code === '429') { message = 'Too many attempts. Wait a few minutes and try again.'; }
  else if (code === 'auth/user-disabled') { message = 'This account has been disabled. Contact support.'; }
  else if (code === 'auth/operation-not-allowed' || has('signups not allowed') || has('signup is disabled')) { message = 'Creating accounts is switched off on the server. This is a setup problem, not something you did.'; }
  else if (has('email not confirmed') || code === 'email_not_confirmed') { message = 'Confirm your email first: open the link we sent you, then log in.'; }
  else if (code === 'otp_expired' || has('expired') || has('is invalid')) { message = 'That link has expired or was already used. Request a new one.'; }
  else if (code === 'same_password' || has('different from the old password')) { message = 'Choose a password you have not used before.'; }
  else if (code === 'session_not_found' || has('auth session missing')) { message = 'This link is no longer valid. Request a new one.'; }
  else if (code === 'auth/network-request-failed' || has('network request failed') || has('failed to fetch') || code === 'AuthRetryableFetchError') { message = 'Could not reach the server. Check your internet connection and try again.'; }
  else if (code === 'auth/requires-recent-login') { message = 'For your security, log in again and retry.'; }
  else { message = 'Something went wrong. Please try again.'; }
  return { message, code };
}

const wrap = (e: any, backend: Backend) => (e instanceof AuthError ? e : new AuthError(e?.code || e?.name || 'unknown', e?.message || 'Authentication failed', backend, e));

export async function signUpUser(email: string, password: string): Promise<AuthResult> {
  const clean = email.trim();
  const { data, error } = await supabase.auth.signUp({ email: clean, password, options: { emailRedirectTo: REDIRECT } });
  if (error) { throw wrap(error, 'supabase'); }
  // With "Confirm email" on, Supabase answers "success" for an email that already exists, but returns no identities.
  const user: any = data?.user;
  if (user && Array.isArray(user.identities) && user.identities.length === 0) {
    throw new AuthError('auth/email-already-in-use', 'User already registered', 'supabase');
  }
  if (!user) { throw new AuthError('auth/unknown', 'No account was returned', 'supabase'); }
  return { backend: 'supabase', uid: user.id || '', email: user.email || clean, needsEmailConfirmation: !data?.session };
}

export async function signInUser(email: string, password: string): Promise<AuthResult> {
  const clean = email.trim();
  const { data, error } = await supabase.auth.signInWithPassword({ email: clean, password });
  if (error) { throw wrap(error, 'supabase'); }
  return { backend: 'supabase', uid: data.user?.id || '', email: data.user?.email || clean };
}

/** Signs out on this phone only, so it works with no internet too. */
export async function signOutEverywhere(): Promise<void> {
  try { await supabase.auth.signOut({ scope: 'local' } as any); } catch (e) { console.warn('Sign-out failed:', e); }
}

/** Always answers the same way, so nobody can use this to find out which emails have accounts. */
export async function sendPasswordReset(email: string): Promise<void> {
  const clean = email.trim();
  const { error } = await supabase.auth.resetPasswordForEmail(clean, { redirectTo: REDIRECT });
  if (error) {
    const d = describeAuthError(error);
    if (['auth/too-many-requests', 'auth/network-request-failed', 'auth/invalid-email'].includes(d.code) || /rate limit|too many|network|fetch/i.test(error.message || '')) { throw wrap(error, 'supabase'); }
  }
}

/** Sends the confirmation email again (the first one may be in spam, expired, or never arrived). */
export async function resendConfirmation(email: string): Promise<void> {
  const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: REDIRECT } } as any);
  if (error) { throw wrap(error, 'supabase'); }
}

export function validateNewPassword(password: string, confirm: string): string | null {
  if (!password) { return 'Enter a new password.'; }
  if (password.length < 6) { return 'Use at least 6 characters for your password.'; }
  if (password !== confirm) { return "The two passwords don't match."; }
  return null;
}

/** Used after someone opens the reset link in their email: they are signed in by the link and choose a new password. */
export async function updatePassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) { throw wrap(error, 'supabase'); }
}
