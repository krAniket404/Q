import { supabase } from './supabase';

export const CALLBACK_PREFIX = 'centiq://login-callback';

export type LinkKind = 'signup' | 'recovery' | 'other';
export type LinkResult =
  | { kind: 'ignored' }
  | { kind: 'signed-in'; type: LinkKind }
  | { kind: 'error'; message: string; code: string };

/** Reads the parameters from both ?query and #fragment (Supabase uses either, depending on how it is set up). */
export function parseCallbackParams(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const rest = url.slice(CALLBACK_PREFIX.length);
  const parts = rest.split(/[?#]/).slice(1);
  parts.forEach(part => {
    part.split('&').forEach(pair => {
      if (!pair) { return; }
      const i = pair.indexOf('=');
      const k = decodeURIComponent((i < 0 ? pair : pair.slice(0, i)).replace(/\+/g, ' '));
      const v = i < 0 ? '' : decodeURIComponent(pair.slice(i + 1).replace(/\+/g, ' '));
      out[k] = v;
    });
  });
  return out;
}

const kindOf = (t?: string): LinkKind => (t === 'signup' || t === 'email' ? 'signup' : t === 'recovery' ? 'recovery' : 'other');

let lastHandled = '';

/**
 * Handles the link in a confirmation or password-reset email. Supabase sends people back to centiq://login-callback
 * with either tokens, a one-time code, or a token hash. Anything else is ignored.
 * onType is called BEFORE the session is created, so the app can show "choose a new password" instead of the home screen.
 */
export async function handleAuthUrl(url: string | null | undefined, onType?: (k: LinkKind) => void): Promise<LinkResult> {
  if (!url || !url.startsWith(CALLBACK_PREFIX)) { return { kind: 'ignored' }; }
  if (url === lastHandled) { return { kind: 'ignored' }; }     // the same link can arrive twice (cold start + event)
  lastHandled = url;
  let p: Record<string, string>;
  try { p = parseCallbackParams(url); } catch { return { kind: 'error', code: 'bad_link', message: 'That link looks damaged. Request a new one.' }; }

  if (p.error || p.error_code || p.error_description) {
    const expired = p.error_code === 'otp_expired' || /expired|invalid/i.test(p.error_description || '');
    return { kind: 'error', code: p.error_code || p.error || 'link_error',
      message: expired ? 'That link has expired or was already used. Request a new one.' : (p.error_description || 'The link could not be used.') };
  }
  const kind = kindOf(p.type);
  try {
    if (p.access_token && p.refresh_token) {
      onType?.(kind);
      const { error } = await supabase.auth.setSession({ access_token: p.access_token, refresh_token: p.refresh_token });
      if (error) { throw error; }
      return { kind: 'signed-in', type: kind };
    }
    if (p.code) {
      onType?.(kind);
      const { error } = await supabase.auth.exchangeCodeForSession(p.code);
      if (error) { throw error; }
      return { kind: 'signed-in', type: kind };
    }
    if (p.token_hash && p.type) {
      onType?.(kind);
      const { error } = await supabase.auth.verifyOtp({ token_hash: p.token_hash, type: p.type as any });
      if (error) { throw error; }
      return { kind: 'signed-in', type: kind };
    }
  } catch (e: any) {
    lastHandled = '';
    return { kind: 'error', code: e?.code || e?.name || 'session_error', message: /expired|invalid/i.test(e?.message || '') ? 'That link has expired or was already used. Request a new one.' : 'We could not sign you in from that link. Request a new one.' };
  }
  return { kind: 'ignored' };
}

/** Test helper. */
export const _resetLastHandled = () => { lastHandled = ''; };
