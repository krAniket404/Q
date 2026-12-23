import fs from 'fs';
import path from 'path';
const mockRpc = jest.fn().mockResolvedValue({ error: null });
const mockSelect = jest.fn();
jest.mock('../src/lib/supabase', () => ({ supabase: { rpc: (...a: any[]) => mockRpc(...a), from: () => ({ select: (...a: any[]) => mockSelect(...a) }) } }));
import { NativeModules } from 'react-native';
import { flagMessage, flagOn, loadFlags } from '../src/lib/flags';
import { reportError, resetReporting, scrub } from '../src/lib/report';

beforeEach(() => { mockRpc.mockClear(); mockSelect.mockReset(); resetReporting(); });

describe('flags', () => {
  test('a missing flag is on, so the app works before any flag exists', () => {
    expect(flagOn({}, 'ai_coach')).toBe(true);
    expect(flagOn({ ai_coach: { enabled: false } }, 'ai_coach')).toBe(false);
    expect(flagOn({ ai_coach: { enabled: false } }, 'friend_challenge')).toBe(true);
  });
  test('the message comes from the server, with a plain default', () => {
    expect(flagMessage({ ai_coach: { enabled: false, message: 'Back soon.' } }, 'ai_coach')).toBe('Back soon.');
    expect(flagMessage({}, 'ai_coach')).toMatch(/switched off/);
  });
  test('fresh flags are saved, and used when the server cannot be reached', async () => {
    const store: Record<string, string> = {};
    (NativeModules as any).SmsModule = { saveData: jest.fn(async (k: string, v: string) => { store[k] = v; }), loadData: jest.fn(async (k: string) => store[k] ?? null) };
    mockSelect.mockResolvedValue({ data: [{ key: 'ai_coach', enabled: false, message: 'Paused' }], error: null });
    const load = loadFlags;
    expect((await load()).ai_coach).toEqual({ enabled: false, message: 'Paused' });
    mockSelect.mockResolvedValue({ data: null, error: { status: 401, message: 'denied' } });
    expect((await load()).ai_coach.enabled).toBe(false);       // last answer, offline
  });
  test('with nothing saved and no server, everything stays on', async () => {
    (NativeModules as any).SmsModule = { loadData: jest.fn().mockResolvedValue(null), saveData: jest.fn() };
    mockSelect.mockRejectedValue(new Error('offline'));
    expect(await loadFlags()).toEqual({});
  });
});

describe('crash reports', () => {
  test('a report carries the error, version and phone, and nothing about spending', async () => {
    await reportError(new Error('Paid Rs 1,250 to a@b.com account 123456789'), 'Home');
    const args = mockRpc.mock.calls[0][1];
    expect(args.p_message).toBe('Paid [amount] to [email] account [number]');
    expect(args.p_context).toBe('Home');
    expect(args.p_version).toBeTruthy();
  });
  test('the same error is sent once a minute, not a thousand times', async () => {
    await reportError(new Error('boom'), 'x', 1000);
    await reportError(new Error('boom'), 'x', 2000);
    expect(mockRpc).toHaveBeenCalledTimes(1);
    await reportError(new Error('boom'), 'x', 70000);
    expect(mockRpc).toHaveBeenCalledTimes(2);
  });
  test('a run sends at most five reports', async () => {
    for (let i = 0; i < 9; i++) await reportError(new Error(`e${i}`), 'x', i);
    expect(mockRpc).toHaveBeenCalledTimes(5);
  });
  test('reporting never throws, even if the server does', async () => {
    mockRpc.mockRejectedValueOnce(new Error('down'));
    await expect(reportError(new Error('x'))).resolves.toBe(false);
  });
  test('scrub leaves ordinary text alone', () => { expect(scrub('Cannot read property of undefined')).toBe('Cannot read property of undefined'); });
});

test('the SQL: phones can read switches, write reports only through the function, and never read reports', () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'ops.sql'), 'utf8');
  expect(sql).toMatch(/revoke insert, update, delete on public\.app_flags from anon, authenticated/);
  expect(sql).toMatch(/revoke all on public\.app_errors from anon, authenticated/);
  expect(sql).toMatch(/>= 20 then return/);
  expect(sql).not.toMatch(/create policy [a-z_]+ on public\.app_errors/);
});
