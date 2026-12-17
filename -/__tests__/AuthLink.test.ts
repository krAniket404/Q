jest.mock('../src/lib/supabase', () => ({ supabase: { auth: { setSession: jest.fn(), exchangeCodeForSession: jest.fn(), verifyOtp: jest.fn() } } }));
import { supabase } from '../src/lib/supabase';
import { _resetLastHandled, handleAuthUrl, parseCallbackParams } from '../src/lib/authLink';

const a: any = supabase.auth;
beforeEach(() => { jest.clearAllMocks(); _resetLastHandled(); a.setSession.mockResolvedValue({ error: null }); a.exchangeCodeForSession.mockResolvedValue({ error: null }); a.verifyOtp.mockResolvedValue({ error: null }); });

describe('reading the link', () => {
  test('tokens in the fragment', () => {
    expect(parseCallbackParams('centiq://login-callback#access_token=AT&refresh_token=RT&expires_in=3600&type=signup')).toMatchObject({ access_token: 'AT', refresh_token: 'RT', type: 'signup' });
  });
  test('values in the query, encoded characters and plus signs', () => {
    expect(parseCallbackParams('centiq://login-callback?code=abc%3D&error_description=Email+link+is+invalid')).toEqual({ code: 'abc=', error_description: 'Email link is invalid' });
  });
  test('query and fragment together', () => { expect(parseCallbackParams('centiq://login-callback?type=recovery#access_token=x')).toMatchObject({ type: 'recovery', access_token: 'x' }); });
  test('no parameters', () => { expect(parseCallbackParams('centiq://login-callback')).toEqual({}); });
});

describe('using the link', () => {
  test('other links and empty values are ignored', async () => {
    expect(await handleAuthUrl(null)).toEqual({ kind: 'ignored' });
    expect(await handleAuthUrl('https://example.com/?code=1')).toEqual({ kind: 'ignored' });
    expect(await handleAuthUrl('centiq://login-callback')).toEqual({ kind: 'ignored' });
    expect(a.setSession).not.toHaveBeenCalled();
  });
  test('a confirmation link signs the person in', async () => {
    const seen: string[] = [];
    const r = await handleAuthUrl('centiq://login-callback#access_token=AT&refresh_token=RT&type=signup', k => seen.push(k));
    expect(r).toEqual({ kind: 'signed-in', type: 'signup' }); expect(a.setSession).toHaveBeenCalledWith({ access_token: 'AT', refresh_token: 'RT' }); expect(seen).toEqual(['signup']);
  });
  test('a reset link says "recovery" BEFORE the session starts, so the app can show the new-password screen first', async () => {
    const order: string[] = [];
    a.setSession.mockImplementation(async () => { order.push('session'); return { error: null }; });
    const r = await handleAuthUrl('centiq://login-callback#access_token=AT&refresh_token=RT&type=recovery', k => order.push(k));
    expect(order).toEqual(['recovery', 'session']); expect(r).toEqual({ kind: 'signed-in', type: 'recovery' });
  });
  test('a one-time code is exchanged', async () => {
    expect(await handleAuthUrl('centiq://login-callback?code=XYZ')).toEqual({ kind: 'signed-in', type: 'other' }); expect(a.exchangeCodeForSession).toHaveBeenCalledWith('XYZ');
  });
  test('a token hash is verified', async () => {
    await handleAuthUrl('centiq://login-callback?token_hash=H&type=signup'); expect(a.verifyOtp).toHaveBeenCalledWith({ token_hash: 'H', type: 'signup' });
  });
  test('an expired link gives a clear message and no session', async () => {
    const r: any = await handleAuthUrl('centiq://login-callback#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
    expect(r.kind).toBe('error'); expect(r.code).toBe('otp_expired'); expect(r.message).toMatch(/expired or was already used/); expect(a.setSession).not.toHaveBeenCalled();
  });
  test('the same link arriving twice (cold start plus event) is used once', async () => {
    const u = 'centiq://login-callback#access_token=AT&refresh_token=RT&type=signup';
    await handleAuthUrl(u); expect(await handleAuthUrl(u)).toEqual({ kind: 'ignored' }); expect(a.setSession).toHaveBeenCalledTimes(1);
  });
  test('a rejected session is reported, and the link may be retried', async () => {
    a.setSession.mockResolvedValueOnce({ error: { message: 'Token has expired or is invalid' } });
    const u = 'centiq://login-callback#access_token=AT&refresh_token=RT&type=signup';
    const r: any = await handleAuthUrl(u); expect(r.kind).toBe('error'); expect(r.message).toMatch(/expired/);
    expect((await handleAuthUrl(u)).kind).toBe('signed-in');
  });
});
