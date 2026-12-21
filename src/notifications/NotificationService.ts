import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { ParsedTransaction } from '../lib/smsParser';
import { RecurringCharge } from '../lib/behavioralEngine';
import { buildRiskProfile } from '../ml/riskProfile';
import { liveRisk } from '../ml/signals';
import { syncRiskWindows } from '../lib/blockerNative';
import { BudgetStatus, PlannedNotification, detectPayday, planNotifications } from '../ml/notificationPlanner';
import { NotificationPrefs, sanitizePrefs } from '../ml/notificationPrefs';
import { FeedbackState, Outcome, recordOutcome, recordShown } from '../ml/feedback';
import { diffSchedule } from '../ml/scheduleDiff';
import { NudgeRecord, appendNudge, resolveNudges } from '../ml/nudgeLog';
import { Weights, DEFAULT_WEIGHTS, buildSamples, learnWeights, sanitizeWeights } from '../ml/learn';
import { QNotificationsNative, getNative } from './native';

export interface Storage { load(key: string): Promise<string | null>; save(key: string, value: string): Promise<void>; }
export interface Deps { native: QNotificationsNative | null; storage: Storage; now: () => Date; }

const KEYS = { prefs: 'qn:prefs:v1', feedback: 'qn:feedback:v1', plan: 'qn:plan:v1', budgets: 'budgets:v1', asked: 'qn:asked:v1', nudges: 'qn:nudges:v1', weights: 'qn:weights:v1', learned: 'qn:learned:v1' };

export const defaultDeps = (): Deps => ({
  native: getNative(),
  storage: {
    load: async k => { try { return (await NativeModules.SmsModule?.loadData(k)) ?? null; } catch { return null; } },
    save: async (k, v) => { try { await NativeModules.SmsModule?.saveData(k, v); } catch { /* storage unavailable */ } },
  },
  now: () => new Date(),
});

const parse = <T,>(raw: string | null, fallback: T): T => { try { return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; } };

export const loadPrefs = async (d: Deps = defaultDeps()): Promise<NotificationPrefs> => sanitizePrefs(parse(await d.storage.load(KEYS.prefs), null));
export const savePrefs = (p: NotificationPrefs, d: Deps = defaultDeps()) => d.storage.save(KEYS.prefs, JSON.stringify(sanitizePrefs(p)));
export const loadFeedback = async (d: Deps = defaultDeps()): Promise<FeedbackState> => parse<FeedbackState>(await d.storage.load(KEYS.feedback), {});
export const loadNudgeLog = async (d: Deps = defaultDeps()): Promise<NudgeRecord[]> => { const v = parse<NudgeRecord[]>(await d.storage.load(KEYS.nudges), []); return Array.isArray(v) ? v : []; };
export const loadWeights = async (d: Deps = defaultDeps()): Promise<Weights> => sanitizeWeights(parse(await d.storage.load(KEYS.weights), null));
export const loadPlan = async (d: Deps = defaultDeps()): Promise<PlannedNotification[]> => parse<PlannedNotification[]>(await d.storage.load(KEYS.plan), []);

/** How much of each budgeted category has been spent this month. */
export function budgetStatuses(transactions: ParsedTransaction[], limits: { [category: string]: number }, now: Date): BudgetStatus[] {
  const spent: { [c: string]: number } = {};
  (transactions || []).forEach(t => {
    const d = new Date(t.date as any);
    if (t.type === 'debit' && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) { const c = t.category || 'Other'; spent[c] = (spent[c] || 0) + t.amount; }
  });
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(dim - now.getDate(), 1);
  return Object.entries(limits || {}).filter(([, l]) => typeof l === 'number' && l > 0).map(([category, limit]) => ({ category, limit, spent: spent[category] || 0, daysLeft }));
}

/** Applies what the user did with notifications (swipes, buttons, taps) since the last visit. */
export async function processFeedback(d: Deps = defaultDeps()): Promise<FeedbackState> {
  let state = await loadFeedback(d);
  if (d.native) {
    try {
      const items = parse<{ key: string; outcome: Outcome; at: number }[]>(await d.native.drainFeedback(), []);
      items.forEach(i => { if (i && i.key && i.outcome) { state = recordOutcome(state, i.key, i.outcome, i.at || d.now().getTime()); } });
      const tapped = await d.native.getLaunchNotification();
      if (tapped) { state = recordOutcome(state, tapped, 'opened', d.now().getTime()); }
    } catch { /* native side not ready */ }
  }
  await d.storage.save(KEYS.feedback, JSON.stringify(state));
  return state;
}

export interface CycleInput { transactions: ParsedTransaction[]; labeledTxnIds?: string[]; worthItTxnIds?: string[]; recurring?: RecurringCharge[]; }
let lastInput: CycleInput | null = null;
let running: Promise<PlannedNotification[]> | null = null;
let again = false;

/**
 * One full pass: learn from feedback, rebuild the risk profile, plan the next 7 days,
 * and change only what is different in the phone's alarm system. Safe to call often:
 * overlapping calls are merged so two passes never fight over the alarms.
 */
export function runCycle(input: CycleInput, d: Deps = defaultDeps()): Promise<PlannedNotification[]> {
  lastInput = input;
  if (running) { again = true; return running; }
  running = (async () => {
    let plan: PlannedNotification[] = [];
    do { again = false; plan = await cycleOnce(lastInput as CycleInput, d); } while (again);
    return plan;
  })().finally(() => { running = null; });
  return running;
}

async function cycleOnce(input: CycleInput, d: Deps): Promise<PlannedNotification[]> {
  const now = d.now();
  const prefs = await loadPrefs(d);
  let feedback = await processFeedback(d);
  const previous = await loadPlan(d);

  // Anything planned that should have fired by now counts as "shown" for the learning loop.
  const seen = new Set<string>();
  previous.filter(p => p.fireAt <= now.getTime() && !seen.has(p.id)).forEach(p => { seen.add(p.id); feedback = recordShown(feedback, p.key); });
  await d.storage.save(KEYS.feedback, JSON.stringify(feedback));

  if (!prefs.enabled) {
    if (d.native) { try { await d.native.cancelAll(); } catch { /* ignore */ } }
    await d.storage.save(KEYS.plan, '[]');
    return [];
  }

  const labels: { [id: string]: 'impulse' | 'worth_it' } = {};
  (input.labeledTxnIds || []).forEach(id => { labels[id] = (input.worthItTxnIds || []).includes(id) ? 'worth_it' : 'impulse'; });
  const payday = detectPayday(input.transactions);
  await learnFromHistory(input.transactions, labels, payday ? payday.day : null, now, d);
  const profile = buildRiskProfile(input.transactions, { now, labels, paydayDay: payday ? payday.day : null });
  syncRiskWindows(profile.windows).catch(() => undefined);
  const limits = parse<{ [c: string]: number }>(await d.storage.load(KEYS.budgets), {});
  const weekAgo = now.getTime() - 7 * 86400000;
  const weekTotal = (input.transactions || []).filter(t => t.type === 'debit' && new Date(t.date as any).getTime() >= weekAgo).reduce((s, t) => s + t.amount, 0);

  const plan = planNotifications({
    now, profile, prefs, feedback, recurring: input.recurring || [],
    budgets: budgetStatuses(input.transactions, limits, now), payday,
    week: weekTotal > 0 ? { total: weekTotal, topWindow: profile.windows[0]?.label } : null,
  });

  const { toCancel, toSchedule } = diffSchedule(previous.filter(p => p.fireAt > now.getTime()), plan);
  if (d.native) {
    try {
      await d.native.ensureChannels();
      for (const id of toCancel) { await d.native.cancel(id); }
      for (const n of toSchedule) { await d.native.scheduleAt(n.id, n.fireAt, n.title, n.body, n.kind, n.key, n.reason); }
    } catch { /* the plan is saved; the next cycle retries */ }
  }
  await d.storage.save(KEYS.plan, JSON.stringify(plan));
  return plan;
}

/**
 * Once a week: (1) check which "pause" nudges were followed by a purchase, (2) re-learn how much each risk signal
 * counts, using the user's own answers. New weights are kept only if they beat the equal weights on unseen days.
 */
async function learnFromHistory(transactions: ParsedTransaction[], labels: { [id: string]: 'impulse' | 'worth_it' }, paydayDay: number | null, now: Date, d: Deps): Promise<void> {
  try {
    const log = await loadNudgeLog(d);
    if (log.length) { await d.storage.save(KEYS.nudges, JSON.stringify(resolveNudges(log, transactions, now.getTime()))); }
    const last = Number(await d.storage.load(KEYS.learned)) || 0;
    if (now.getTime() - last < 7 * 86400000) { return; }
    await d.storage.save(KEYS.learned, String(now.getTime()));
    const samples = buildSamples(transactions, t => (t.id ? labels[t.id] : undefined), { until: now, paydayDay, labels });
    const report = learnWeights(samples);
    await d.storage.save(KEYS.weights, JSON.stringify(report.adopted ? report.weights : DEFAULT_WEIGHTS));
  } catch { /* learning is optional; the equal weights keep working */ }
}

/** Re-plans with the latest data the app gave us (used right after the user changes a setting). */
export async function replanNow(d: Deps = defaultDeps()): Promise<PlannedNotification[]> { return lastInput ? runCycle(lastInput, d) : loadPlan(d); }

export async function requestNotificationPermission(): Promise<'granted' | 'denied' | 'unavailable'> {
  if (Platform.OS !== 'android') { return 'unavailable'; }
  if (Number(Platform.Version) < 33) { return 'granted'; }
  try { return (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)) === PermissionsAndroid.RESULTS.GRANTED ? 'granted' : 'denied'; } catch { return 'denied'; }
}

/** Asks for notification permission one time, and only once Q actually has an alert to send. */
export async function ensurePermissionOnce(plan: PlannedNotification[], d: Deps = defaultDeps()): Promise<void> {
  if (!d.native || plan.length === 0) { return; }
  if (await d.storage.load(KEYS.asked)) { return; }
  await d.storage.save(KEYS.asked, '1');
  await requestNotificationPermission();
}

export interface Status { available: boolean; permission: boolean | null; exactAlarms: boolean | null; }
export async function getStatus(d: Deps = defaultDeps()): Promise<Status> {
  if (!d.native) { return { available: false, permission: null, exactAlarms: null }; }
  let permission: boolean | null = null;
  if (Platform.OS === 'android') { permission = Number(Platform.Version) < 33 ? true : await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(() => null); }
  let exactAlarms: boolean | null = null;
  try { exactAlarms = await d.native.canScheduleExact(); } catch { /* unknown */ }
  return { available: true, permission, exactAlarms };
}

/** Shows a notification right now. */
export async function sendTest(d: Deps = defaultDeps()): Promise<boolean> {
  if (!d.native) { return false; }
  try { return await d.native.showNow('Q test', 'If you can read this, your alerts are working.'); } catch { return false; }
}

/** Schedules a real heads-up a few minutes ahead, so the whole path (alarm, notification, buttons, feedback) can be checked. */
export async function scheduleTestIn(minutes: number, d: Deps = defaultDeps()): Promise<boolean> {
  if (!d.native) { return false; }
  const at = d.now().getTime() + minutes * 60000;
  try { return await d.native.scheduleAt(`test:${at}`, at, 'Your spending hours start soon', 'This is how a real heads-up looks. Try the buttons below.', 'risk_window', 'test', 'You asked Q to send a test.'); } catch { return false; }
}

/** On log out: forget the last user's data and cancel everything scheduled for them. */
export async function clearNotificationState(d: Deps = defaultDeps()): Promise<void> {
  lastInput = null;
  try { await d.native?.cancelAll(); } catch { /* nothing scheduled */ }
  await d.storage.save(KEYS.plan, '[]');
  await d.storage.save(KEYS.feedback, '{}');
  await d.storage.save(KEYS.nudges, '[]');
  await d.storage.save(KEYS.weights, JSON.stringify(DEFAULT_WEIGHTS));
  await d.storage.save(KEYS.learned, '0');
}

/**
 * Called right after a new purchase is recorded. If this moment is high-risk for the user (their busy hour, early in the
 * month, a second purchase in a row, spending ahead of pace), shows one short, calm nudge. Quiet if alerts are off,
 * in quiet hours, or the profile is still learning. At most one per two hours.
 */
let lastLiveNudge = 0;
export async function maybeLiveNudge(transactions: ParsedTransaction[], labels: { [id: string]: 'impulse' | 'worth_it' } = {}, d: Deps = defaultDeps()): Promise<boolean> {
  if (!d.native) { return false; }
  const now = d.now();
  if (now.getTime() - lastLiveNudge < 2 * 3600000) { return false; }
  const prefs = await loadPrefs(d);
  if (!prefs.enabled || !prefs.kinds.risk_window || prefs.maxPerDay === 0) { return false; }
  if (prefs.snoozeUntil && now.getTime() < prefs.snoozeUntil) { return false; }
  const h = now.getHours();
  const { startHour, endHour } = prefs.quiet;
  if (startHour > endHour ? (h >= startHour || h < endHour) : (h >= startHour && h < endHour)) { return false; }
  const payday = detectPayday(transactions);
  const profile = buildRiskProfile(transactions, { now, labels, paydayDay: payday ? payday.day : null });
  if (profile.coldStart) { return false; }
  const r = liveRisk(profile, transactions, now, await loadWeights(d));
  if (r.level !== 'high' || r.reasons.length === 0) { return false; }
  lastLiveNudge = now.getTime();
  try {
    const shown = await d.native.showNow('A good moment to pause', `${r.reasons[0]} If another purchase is coming, wait 10 minutes and see if you still want it.`);
    if (shown) {
      const rec: NudgeRecord = { id: `live:${now.getTime()}`, at: now.getTime(), kind: 'live', features: r.parts ? { ...r.parts, index: r.index } : undefined };
      await d.storage.save(KEYS.nudges, JSON.stringify(appendNudge(await loadNudgeLog(d), rec)));
    }
    return shown;
  } catch { return false; }
}
