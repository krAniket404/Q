import { generateUser } from '../src/ml/synthetic';
import { budgetStatuses, ensurePermissionOnce, getStatus, loadFeedback, loadPlan, processFeedback, runCycle, savePrefs, scheduleTestIn, Deps } from '../src/notifications/NotificationService';
import { defaultPrefs } from '../src/ml/notificationPrefs';

jest.setTimeout(60000);
const NOW = new Date(2026, 9, 21, 12, 0);                 // Wed 21 Oct 2026, noon
const tx = generateUser(1, 'midnight_impulser', 180, new Date(2026, 9, 21), 'u');

function fake(over: Partial<{ native: any; now: Date }> = {}) {
  const store = new Map<string, string>();
  const calls = { scheduled: [] as any[], cancelled: [] as string[], cancelAll: 0, saves: [] as string[] };
  let feedback: any[] = []; let launch: string | null = null;
  const native = {
    ensureChannels: jest.fn(async () => true), canScheduleExact: jest.fn(async () => true), openExactAlarmSettings: jest.fn(),
    scheduleAt: jest.fn(async (id: string, at: number, title: string, body: string, kind: string, key: string, reason: string) => { calls.scheduled.push({ id, at, title, body, kind, key, reason }); return true; }),
    cancel: jest.fn(async (id: string) => { calls.cancelled.push(id); return true; }),
    cancelAll: jest.fn(async () => { calls.cancelAll++; return true; }),
    listScheduled: jest.fn(async () => '[]'),
    drainFeedback: jest.fn(async () => { const f = JSON.stringify(feedback); feedback = []; return f; }),
    getLaunchNotification: jest.fn(async () => { const l = launch; launch = null; return l; }),
    showNow: jest.fn(async () => true),
  };
  const deps: Deps = {
    native: over.native === null ? null : native,
    storage: { load: async k => store.get(k) ?? null, save: async (k, v) => { calls.saves.push(k); store.set(k, v); } },
    now: () => over.now ?? NOW,
  };
  return { deps, calls, native, store, pushFeedback: (f: any[]) => { feedback = f; }, setLaunch: (k: string) => { launch = k; } };
}
const input = { transactions: tx };

describe('planning cycle', () => {
  test('schedules heads-ups through the native layer', async () => {
    const f = fake();
    const plan = await runCycle(input, f.deps);
    expect(plan.length).toBeGreaterThan(0);
    expect(f.calls.scheduled.length).toBe(plan.length);
    const risk = f.calls.scheduled.find(c => c.kind === 'risk_window');
    expect(risk).toBeTruthy();
    expect(risk.at).toBeGreaterThan(NOW.getTime());
    expect(risk.title.length).toBeGreaterThan(5);
    expect(risk.title).toMatch(/₹/);
    expect(risk.reason).toMatch(/last \d+ days/);
    expect(await loadPlan(f.deps)).toHaveLength(plan.length);   // saved, so the settings screen can show it
    expect(f.native.ensureChannels).toHaveBeenCalled();
  });
  test('running again changes nothing', async () => {
    const f = fake();
    await runCycle(input, f.deps);
    const n = f.calls.scheduled.length;
    await runCycle(input, f.deps);
    expect(f.calls.scheduled.length).toBe(n); expect(f.calls.cancelled).toEqual([]);
  });
  test('two overlapping calls never schedule twice', async () => {
    const f = fake();
    await Promise.all([runCycle(input, f.deps), runCycle(input, f.deps), runCycle(input, f.deps)]);
    const ids = f.calls.scheduled.map(c => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  test('turning a kind off cancels what was scheduled for it', async () => {
    const f = fake();
    await runCycle(input, f.deps);
    const riskIds = f.calls.scheduled.filter(c => c.kind === 'risk_window').map(c => c.id);
    expect(riskIds.length).toBeGreaterThan(0);
    await savePrefs({ ...defaultPrefs(), kinds: { ...defaultPrefs().kinds, risk_window: false } }, f.deps);
    const plan = await runCycle(input, f.deps);
    expect(plan.some(n => n.kind === 'risk_window')).toBe(false);
    riskIds.forEach(id => expect(f.calls.cancelled).toContain(id));
  });
  test('the master switch cancels everything', async () => {
    const f = fake();
    await runCycle(input, f.deps);
    await savePrefs({ ...defaultPrefs(), enabled: false }, f.deps);
    expect(await runCycle(input, f.deps)).toEqual([]);
    expect(f.calls.cancelAll).toBe(1);
    expect(await loadPlan(f.deps)).toEqual([]);
  });
  test('without the native module (iOS, or before a rebuild) it still plans and does not crash', async () => {
    const f = fake({ native: null });
    const plan = await runCycle(input, f.deps);
    expect(plan.length).toBeGreaterThan(0);
    expect(await loadPlan(f.deps)).toHaveLength(plan.length);
  });
  test('a failing native layer is survived and retried next time', async () => {
    const f = fake();
    f.native.scheduleAt.mockRejectedValueOnce(new Error('boom'));
    await expect(runCycle(input, f.deps)).resolves.toBeDefined();
  });
});

describe('learning from what the user does', () => {
  test('three swipes away silence that alert for days', async () => {
    const f = fake();
    const first = (await runCycle(input, f.deps)).find(n => n.kind === 'risk_window')!;
    f.pushFeedback([0, 1, 2].map(i => ({ key: first.key, outcome: 'dismissed', at: NOW.getTime() + i })));
    const plan = await runCycle(input, f.deps);
    expect(plan.some(n => n.key === first.key && n.fireAt < NOW.getTime() + 3 * 86400000)).toBe(false);
    expect((await loadFeedback(f.deps))[first.key].dismissStreak).toBe(3);
  });
  test('"not helpful" and "hold 24h" are recorded', async () => {
    const f = fake();
    f.pushFeedback([{ key: 'risk:5-22', outcome: 'not_helpful', at: NOW.getTime() }, { key: 'risk:6-22', outcome: 'acted', at: NOW.getTime() }]);
    const fb = await processFeedback(f.deps);
    expect(fb['risk:5-22'].mutedUntil).toBeGreaterThan(NOW.getTime() + 13 * 86400000);
    expect(fb['risk:6-22'].acted).toBe(1);
  });
  test('opening the app from a notification counts as opened', async () => {
    const f = fake();
    f.setLaunch('risk:5-22');
    expect((await processFeedback(f.deps))['risk:5-22'].opened).toBe(1);
  });
  test('alerts that should have fired count as shown', async () => {
    const f = fake();
    const plan = await runCycle(input, f.deps);
    const later = fake(); later.store.set('qn:plan:v1', JSON.stringify(plan)); later.store.set('qn:feedback:v1', '{}');
    const after = { ...later.deps, now: () => new Date(NOW.getTime() + 8 * 86400000) };
    await runCycle(input, after);
    const fb = await loadFeedback(after);
    expect(Object.values(fb).some(e => e.shown >= 1)).toBe(true);
  });
});

describe('helpers', () => {
  test('budget status per category', () => {
    const t = [{ type: 'debit', amount: 1700, date: NOW, category: 'Shopping' }, { type: 'debit', amount: 300, date: new Date(2026, 8, 3), category: 'Shopping' }, { type: 'credit', amount: 9999, date: NOW, category: 'Shopping' }] as any;
    const b = budgetStatuses(t, { Shopping: 2000, Food: 0 }, NOW);
    expect(b).toEqual([{ category: 'Shopping', limit: 2000, spent: 1700, daysLeft: 11 }]);
  });
  test('permission is requested once, and only when there is something to send', async () => {
    const f = fake();
    await ensurePermissionOnce([], f.deps);
    expect(f.calls.saves).not.toContain('qn:asked:v1');
    const plan = await runCycle(input, f.deps);
    await ensurePermissionOnce(plan, f.deps); await ensurePermissionOnce(plan, f.deps);
    expect(f.calls.saves.filter(k => k === 'qn:asked:v1')).toHaveLength(1);
  });
  test('the one-minute test is a real scheduled alert', async () => {
    const f = fake();
    expect(await scheduleTestIn(1, f.deps)).toBe(true);
    const c = f.calls.scheduled[0];
    expect(c.at).toBe(NOW.getTime() + 60000); expect(c.kind).toBe('risk_window'); expect(c.key).toBe('test');
    expect(await scheduleTestIn(1, fake({ native: null }).deps)).toBe(false);
  });
  test('status when the native module is missing', async () => { expect(await getStatus(fake({ native: null }).deps)).toEqual({ available: false, permission: null, exactAlarms: null }); });
});
