import { getFirebaseAuth, getFirebaseFirestore, getServerTimestamp } from './firebase';
import { supabase } from './supabase';

/**
 * Sign-up, sign-in, sign-out and password reset for Q.
 * Firebase is the main account system. Supabase is used only when Firebase itself cannot run on the phone,
 * so an ordinary mistake (wrong password, weak password, no internet) never creates an account in the wrong place.
 */
export type Backend = 'firebase' | 'supabase';
export interface AuthResult { backend: Backend; uid: string; email: string; needsEmailConfirmation?: boolean; }

export class AuthError extends Error {
  code: string; backend?: Backend; original?: any;
  constructor(code: string, message: string, backend?: Backend, original?: any) { super(message); this.name = 'AuthError'; this.code = code; this.backend = backend; this.original = original; }
}

// Errors that mean "Firebase is not usable on this phone", not "you made a mistake".
const FIREBASE_UNUSABLE = ['auth/internal-error', 'auth/app-not-authorized', 'auth/api-key-not-valid', 'auth/invalid-api-key', 'auth/unknown'];
// Errors where trying the other system would be pointless or wrong.
const STOP_ON_SIGN_IN = ['auth/user-disabled', 'auth/too-many-requests', 'auth/network-request-failed', 'auth/invalid-email', 'auth/operation-not-allowed'];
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
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || has('invalid login credentials')) { message = "That email and password don't match. If you're new here, switch to Sign up."; }
  else if (code === 'auth/user-not-found') { message = 'No account uses that email. Switch to Sign up to create one.'; }
  else if (code === 'auth/email-already-in-use' || has('already registered') || has('already been registered')) { message = 'An account with this email already exists. Log in instead, or reset your password.'; }
  else if (code === 'auth/weak-password' || has('password should be at least') || has('weak password')) { message = 'Use at least 6 characters for your password.'; }
  else if (code === 'auth/invalid-email' || has('unable to validate email') || has('invalid format')) { message = "That doesn't look like an email address."; }
  else if (code === 'auth/too-many-requests' || has('rate limit') || has('too many requests') || code === '429') { message = 'Too many attempts. Wait a few minutes and try again.'; }
  else if (code === 'auth/user-disabled') { message = 'This account has been disabled. Contact support.'; }
  else if (code === 'auth/operation-not-allowed' || has('signups not allowed') || has('signup is disabled')) { message = 'Creating accounts is switched off on the server. This is a setup problem, not something you did.'; }
  else if (has('email not confirmed')) { message = 'Confirm your email first: open the link we sent you, then log in.'; }
  else if (code === 'auth/network-request-failed' || has('network request failed') || has('failed to fetch') || code === 'AuthRetryableFetchError') { message = 'Could not reach the server. Check your internet connection and try again.'; }
  else if (code === 'auth/requires-recent-login') { message = 'For your security, log in again and retry.'; }
  else { message = 'Something went wrong. Please try again.'; }
  return { message, code };
}

const wrap = (e: any, backend: Backend) => (e instanceof AuthError ? e : new AuthError(e?.code || e?.name || 'unknown', e?.message || 'Authentication failed', backend, e));

/** Every new account starts a 7-day trial. Failing to write the profile must never block the sign-up. */
async function createTrialProfile(uid: string) {
  try {
    const db = getFirebaseFirestore();
    if (db && typeof db.collection === 'function') {
      await db.collection('profiles').doc(uid).set({
        subscription_status: 'trialing',
        trial_end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        created_at: getServerTimestamp(),
      }, { merge: true });
    }
  } catch (e) { console.warn('Profile creation failed (account still created):', e); }
}

export async function signUpUser(email: string, password: string): Promise<AuthResult> {
  const clean = email.trim();
  const fb = getFirebaseAuth();
  if (fb && typeof fb.createUserWithEmailAndPassword === 'function') {
    try {
      const cred = await fb.createUserWithEmailAndPassword(clean, password);
      await createTrialProfile(cred.user.uid);
      return { backend: 'firebase', uid: cred.user.uid, email: cred.user.email || clean };
    } catch (e: any) {
      if (!FIREBASE_UNUSABLE.includes(e?.code)) { throw wrap(e, 'firebase'); }
      console.warn('Firebase unavailable, using Supabase:', e?.code);
    }
  }
  const { data, error } = await supabase.auth.signUp({ email: clean, password, options: { emailRedirectTo: REDIRECT } });
  if (error) { throw wrap(error, 'supabase'); }
  // With email confirmation on, Supabase answers "success" for an existing email but returns no identities.
  if (data?.user && Array.isArray((data.user as any).identities) && (data.user as any).identities.length === 0) {
    throw new AuthError('auth/email-already-in-use', 'User already registered', 'supabase');
  }
  const user = data?.user;
  return { backend: 'supabase', uid: user?.id || '', email: user?.email || clean, needsEmailConfirmation: !!user && !data?.session };
}

export async function signInUser(email: string, password: string): Promise<AuthResult> {
  const clean = email.trim();
  const fb = getFirebaseAuth();
  let fbError: any = null;
  if (fb && typeof fb.signInWithEmailAndPassword === 'function') {
    try {
      const cred = await fb.signInWithEmailAndPassword(clean, password);
      return { backend: 'firebase', uid: cred.user.uid, email: cred.user.email || clean };
    } catch (e: any) {
      if (STOP_ON_SIGN_IN.includes(e?.code)) { throw wrap(e, 'firebase'); }
      fbError = e;                                  // unknown email, wrong password, or Firebase unusable: try the other system
    }
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email: clean, password });
  if (error) {
    if (/email not confirmed/i.test(error.message || '')) { throw wrap(error, 'supabase'); }
    if (fbError && fbError.code === 'auth/wrong-password') { throw wrap(fbError, 'firebase'); }
    throw wrap(fbError && fbError.code ? fbError : error, fbError ? 'firebase' : 'supabase');
  }
  return { backend: 'supabase', uid: data.user?.id || '', email: data.user?.email || clean };
}

/** Signs out of both systems, locally, so it works with no internet too. */
export async function signOutEverywhere(): Promise<void> {
  try { const fb = getFirebaseAuth(); if (fb && typeof fb.signOut === 'function') { await fb.signOut(); } } catch (e) { console.warn('Firebase sign-out failed:', e); }
  try { await supabase.auth.signOut({ scope: 'local' } as any); } catch (e) { console.warn('Supabase sign-out failed:', e); }
}

/** Always answers the same way, so nobody can use this to find out which emails have accounts. */
export async function sendPasswordReset(email: string): Promise<void> {
  const clean = email.trim();
  let sent = false;
  const fb = getFirebaseAuth();
  if (fb && typeof fb.sendPasswordResetEmail === 'function') {
    try { await fb.sendPasswordResetEmail(clean); sent = true; } catch (e: any) {
      if (e?.code === 'auth/invalid-email' || e?.code === 'auth/network-request-failed' || e?.code === 'auth/too-many-requests') { throw wrap(e, 'firebase'); }
    }
  }
  try { const { error } = await supabase.auth.resetPasswordForEmail(clean, { redirectTo: REDIRECT }); if (!error) { sent = true; } } catch (e) { /* best effort */ }
  if (!sent) { /* nothing to report: an unknown email looks the same as a known one */ }
}
