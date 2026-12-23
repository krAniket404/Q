jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
import fs from 'fs';
import path from 'path';
import { entitlementFrom, ENFORCE_PAYWALL } from '../src/lib/entitlement';

const NOW = new Date('2026-12-23T12:00:00Z');
const inDays = (n: number) => new Date(NOW.getTime() + n * 86400000).toISOString();

test('the paywall is off until payments exist, so nobody is locked out of something they cannot buy', () => {
  expect(ENFORCE_PAYWALL).toBe(false);
  expect(entitlementFrom({ subscription_status: 'expired' }, NOW).pro).toBe(true);
});

describe('with the paywall on', () => {
  const on = (p: any) => entitlementFrom(p, NOW, true);
  test('paying people and people in their trial have Pro', () => {
    expect(on({ subscription_status: 'active' }).pro).toBe(true);
    const t = on({ subscription_status: 'trialing', trial_end_date: inDays(3) });
    expect([t.pro, t.status, t.daysLeft]).toEqual([true, 'trialing', 3]);
  });
  test('a finished trial or a lapsed plan does not', () => {
    expect(on({ subscription_status: 'trialing', trial_end_date: inDays(-1) })).toEqual({ pro: false, status: 'expired', daysLeft: 0 });
    expect(on({ subscription_status: 'canceled' }).pro).toBe(false);
  });
  test('an unreadable or missing profile never locks anyone out (offline, first launch)', () => {
    expect(on(null).pro).toBe(true);
    expect(on({}).pro).toBe(true);
    expect(on({ subscription_status: 'trialing', trial_end_date: 'garbage' }).pro).toBe(true);
  });
});

test('the phone no longer gives itself an active subscription', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'App.tsx'), 'utf8');
  expect(app).not.toMatch(/subscription_status:\s*'active'/);
});

test('the SQL hands the status to the server and limits what the phone can write', () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'entitlement.sql'), 'utf8');
  expect(sql).toMatch(/default 'trialing'/);
  expect(sql).toMatch(/grant update \(mode\) on public\.profiles to authenticated/);
  expect(sql).not.toMatch(/grant update \([^)]*subscription_status/);
});
