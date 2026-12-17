import { activeRules, defaultBlockerConfig, fmtMin, isBlockedNow, isLocked, looksLikePayment, ruleActive, ruleSummary, sanitizeConfig, summariseLog, withRiskWindows } from '../src/lib/blocker';

const at = (y: number, mo: number, d: number, h: number, m = 0) => new Date(y, mo, d, h, m);
// 2026-10-05 is a Monday
const cfg = (over: any = {}) => sanitizeConfig({ enabled: true, apps: [{ pkg: 'in.swiggy.android', label: 'Swiggy' }], rules: [{ id: 'a', name: 'Night', days: [0, 1, 2, 3, 4, 5, 6], startMin: 22 * 60, endMin: 6 * 60 }], ...over });

describe('schedule', () => {
  test('a same-day rule covers its hours only', () => {
    expect(ruleActive([1], 9 * 60, 17 * 60, at(2026, 9, 5, 9, 0))).toBe(true);
    expect(ruleActive([1], 9 * 60, 17 * 60, at(2026, 9, 5, 16, 59))).toBe(true);
    expect(ruleActive([1], 9 * 60, 17 * 60, at(2026, 9, 5, 17, 0))).toBe(false);
    expect(ruleActive([1], 9 * 60, 17 * 60, at(2026, 9, 6, 10, 0))).toBe(false);
  });
  test('a rule that crosses midnight continues into the next morning, on the start day only', () => {
    const fri = [5];
    expect(ruleActive(fri, 22 * 60, 2 * 60, at(2026, 9, 9, 23, 0))).toBe(true);   // Fri 11 PM
    expect(ruleActive(fri, 22 * 60, 2 * 60, at(2026, 9, 10, 1, 30))).toBe(true);  // Sat 1:30 AM
    expect(ruleActive(fri, 22 * 60, 2 * 60, at(2026, 9, 10, 2, 0))).toBe(false);  // Sat 2 AM
    expect(ruleActive(fri, 22 * 60, 2 * 60, at(2026, 9, 9, 1, 0))).toBe(false);   // Fri 1 AM belongs to Thursday
    expect(ruleActive(fri, 22 * 60, 2 * 60, at(2026, 9, 11, 23, 0))).toBe(false); // Sun
  });
  test('Sunday night wraps to Monday morning through the week boundary', () => {
    expect(ruleActive([6], 23 * 60, 3 * 60, at(2026, 9, 4, 1, 0))).toBe(true);    // Sun 1 AM after Sat night
    expect(ruleActive([0], 23 * 60, 3 * 60, at(2026, 9, 5, 1, 0))).toBe(true);    // Mon 1 AM after Sun night
  });
  test('start equal to end never runs', () => { expect(ruleActive([1], 600, 600, at(2026, 9, 5, 10, 0))).toBe(false); });
  test('end of day at 24:00 works', () => {
    expect(ruleActive([5], 19 * 60, 1440, at(2026, 9, 9, 23, 59))).toBe(true);
    expect(ruleActive([5], 19 * 60, 1440, at(2026, 9, 10, 0, 0))).toBe(false);
  });
});

describe('blocked now', () => {
  test('blocks only the chosen apps, only while enabled and inside a rule', () => {
    const c = cfg();
    expect(isBlockedNow(c, 'in.swiggy.android', at(2026, 9, 5, 23, 0))).toBe(true);
    expect(isBlockedNow(c, 'in.swiggy.android', at(2026, 9, 5, 12, 0))).toBe(false);
    expect(isBlockedNow(c, 'com.whatsapp', at(2026, 9, 5, 23, 0))).toBe(false);
    expect(isBlockedNow({ ...c, enabled: false }, 'in.swiggy.android', at(2026, 9, 5, 23, 0))).toBe(false);
  });
  test('risk windows add blocking when switched on', () => {
    const c = withRiskWindows(cfg({ rules: [], useRiskWindows: true }), [{ weekday: 5, startHour: 21, endHour: 24 }]);
    expect(isBlockedNow(c, 'in.swiggy.android', at(2026, 9, 9, 22, 0))).toBe(true);
    expect(isBlockedNow({ ...c, useRiskWindows: false }, 'in.swiggy.android', at(2026, 9, 9, 22, 0))).toBe(false);
    expect(activeRules(c, at(2026, 9, 9, 22, 0))[0].name).toBe('Your risky hours');
  });
});

describe('strict mode', () => {
  test('locks only while a block is running', () => {
    const c = cfg({ strict: true });
    expect(isLocked(c, at(2026, 9, 5, 23, 0))).toBe(true);
    expect(isLocked(c, at(2026, 9, 5, 12, 0))).toBe(false);
    expect(isLocked(cfg({ strict: false }), at(2026, 9, 5, 23, 0))).toBe(false);
  });
  test('does not lock with no apps chosen, so nobody is stuck in an empty rule', () => { expect(isLocked(cfg({ strict: true, apps: [] }), at(2026, 9, 5, 23, 0))).toBe(false); });
});

describe('sanitizeConfig', () => {
  test('survives junk', () => {
    expect(sanitizeConfig(null)).toEqual(defaultBlockerConfig());
    expect(sanitizeConfig('x')).toEqual(defaultBlockerConfig());
    const c = sanitizeConfig({ apps: [{ pkg: '' }, { pkg: 'a' }, { pkg: 'a' }, 5], rules: [{ days: [], startMin: 1, endMin: 5 }, { days: [9, 2, 2], startMin: 99999, endMin: -3 }], maxPasses: 99, passMinutes: 0, waitSeconds: 'x' });
    expect(c.apps).toHaveLength(1);
    expect(c.rules).toHaveLength(1);
    expect(c.rules[0].days).toEqual([2]);
    expect(c.rules[0].startMin).toBeLessThanOrEqual(1439);
    expect(c.maxPasses).toBe(5); expect(c.passMinutes).toBe(1); expect(c.waitSeconds).toBe(60);
  });
  test('round-trips a good config', () => { const c = cfg(); expect(sanitizeConfig(JSON.parse(JSON.stringify(c)))).toEqual(c); });
});

describe('labels and log', () => {
  test('formats times and rules', () => {
    expect(fmtMin(0)).toBe('12:00 AM'); expect(fmtMin(13 * 60 + 5)).toBe('1:05 PM'); expect(fmtMin(1440)).toBe('12:00 AM');
    expect(ruleSummary(cfg().rules[0])).toBe('Every day, 10:00 PM to 6:00 AM');
    expect(ruleSummary({ id: 'x', name: 'x', days: [1, 2, 3, 4, 5], startMin: 540, endMin: 1020 })).toBe('Weekdays, 9:00 AM to 5:00 PM');
  });
  test('spots UPI and wallet apps by package or name, and leaves other apps alone', () => {
    expect(looksLikePayment('Google Pay', 'com.google.android.apps.nbu.paisa.user')).toBe(true);
    expect(looksLikePayment('PhonePe: UPI Payment', 'com.phonepe.app')).toBe(true);
    expect(looksLikePayment('Paytm')).toBe(true); expect(looksLikePayment('CRED')).toBe(true); expect(looksLikePayment('BHIM')).toBe(true);
    expect(looksLikePayment('Some Bank UPI')).toBe(true);
    expect(looksLikePayment('Swiggy')).toBe(false); expect(looksLikePayment('Calculator')).toBe(false); expect(looksLikePayment('Credits Game')).toBe(false); expect(looksLikePayment('Navigation Lite')).toBe(false);
  });
  test('summarises the last 7 days of the log', () => {
    const now = Date.now();
    const s = summariseLog([{ t: now - 1000, pkg: 'a', kind: 'block' }, { t: now - 2000, pkg: 'a', kind: 'home' }, { t: now - 3000, pkg: 'a', kind: 'pass' }, { t: now - 9 * 86400000, pkg: 'a', kind: 'block' }], now);
    expect(s).toEqual({ blocks: 1, passes: 1, wentHome: 1 });
  });
});
