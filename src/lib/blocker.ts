/**
 * App Blocker: the user picks apps (shopping, food delivery...) and hours. During those hours, opening one of
 * the apps shows a calm "Q paused this" screen instead. The same rules are read by the Android service, which
 * has a copy of `ruleActive` in Kotlin (Blocker.kt): keep the two in step.
 */
export interface BlockApp { pkg: string; label: string; }
export interface BlockRule {
  id: string; name: string;
  days: number[];          // 0 = Sunday ... 6 = Saturday, the day the rule STARTS
  startMin: number;        // minutes after midnight, 0..1439
  endMin: number;          // 1..1440; smaller than startMin means it runs past midnight
}
export interface RiskSlot { weekday: number; startMin: number; endMin: number; }
export interface BlockerConfig {
  version: 1;
  enabled: boolean;
  apps: BlockApp[];
  rules: BlockRule[];
  /** Also block during the hours Q has learned are risky for this user. */
  useRiskWindows: boolean;
  riskList: RiskSlot[];
  /** Locks the rules while one is running, so a weak moment cannot switch it off. */
  strict: boolean;
  /** "I really need it": seconds to wait, minutes granted, and how many times a day. 0 passes = a hard block. */
  waitSeconds: number;
  passMinutes: number;
  maxPasses: number;
}

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const defaultBlockerConfig = (): BlockerConfig => ({
  version: 1, enabled: false, apps: [], rules: [], useRiskWindows: false, riskList: [],
  strict: false, waitSeconds: 60, passMinutes: 10, maxPasses: 2,
});

const int = (v: any, lo: number, hi: number, d: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

export function sanitizeConfig(raw: any): BlockerConfig {
  const d = defaultBlockerConfig();
  if (!raw || typeof raw !== 'object') { return d; }
  const apps: BlockApp[] = [];
  (Array.isArray(raw.apps) ? raw.apps : []).forEach((a: any) => {
    if (a && typeof a.pkg === 'string' && a.pkg.length > 0 && a.pkg.length < 200 && !apps.some(x => x.pkg === a.pkg)) { apps.push({ pkg: a.pkg, label: String(a.label || a.pkg).slice(0, 60) }); }
  });
  const rules: BlockRule[] = (Array.isArray(raw.rules) ? raw.rules : []).slice(0, 20).map((r: any, i: number) => ({
    id: String(r?.id ?? `r${i}`).slice(0, 40), name: String(r?.name ?? 'Block').slice(0, 40),
    days: Array.from(new Set((Array.isArray(r?.days) ? r.days : []).map((x: any) => Number(x)).filter((x: number) => Number.isInteger(x) && x >= 0 && x <= 6))).sort() as number[],
    startMin: int(r?.startMin, 0, 1439, 0), endMin: int(r?.endMin, 1, 1440, 1),
  })).filter((r: BlockRule) => r.days.length > 0 && r.startMin !== r.endMin);
  const riskList: RiskSlot[] = (Array.isArray(raw.riskList) ? raw.riskList : []).slice(0, 30).map((r: any) => ({ weekday: int(r?.weekday, 0, 6, 0), startMin: int(r?.startMin, 0, 1439, 0), endMin: int(r?.endMin, 1, 1440, 1) })).filter((r: RiskSlot) => r.startMin < r.endMin);
  return {
    version: 1, enabled: !!raw.enabled, apps, rules, useRiskWindows: !!raw.useRiskWindows, riskList, strict: !!raw.strict,
    waitSeconds: int(raw.waitSeconds, 0, 300, d.waitSeconds), passMinutes: int(raw.passMinutes, 1, 60, d.passMinutes), maxPasses: int(raw.maxPasses, 0, 5, d.maxPasses),
  };
}

/** True if the rule is running at this moment. A rule that crosses midnight belongs to the day it started on. */
export function ruleActive(days: number[], startMin: number, endMin: number, now: Date): boolean {
  const dow = now.getDay(), m = now.getHours() * 60 + now.getMinutes();
  if (startMin < endMin) { return days.includes(dow) && m >= startMin && m < endMin; }
  if (startMin > endMin) { return (days.includes(dow) && m >= startMin) || (days.includes((dow + 6) % 7) && m < endMin); }
  return false;
}

export function activeRules(c: BlockerConfig, now: Date): BlockRule[] {
  const out = c.rules.filter(r => ruleActive(r.days, r.startMin, r.endMin, now));
  if (c.useRiskWindows) {
    c.riskList.forEach((w, i) => { if (ruleActive([w.weekday], w.startMin, w.endMin, now)) { out.push({ id: `risk${i}`, name: 'Your risky hours', days: [w.weekday], startMin: w.startMin, endMin: w.endMin }); } });
  }
  return out;
}

/** Would opening this app right now be stopped? (Passes are handled on the phone, not here.) */
export const isBlockedNow = (c: BlockerConfig, pkg: string, now: Date): boolean =>
  c.enabled && c.apps.some(a => a.pkg === pkg) && activeRules(c, now).length > 0;

/** In strict mode nothing can be edited or switched off while a block is running. */
export const isLocked = (c: BlockerConfig, now: Date): boolean => c.enabled && c.strict && c.apps.length > 0 && activeRules(c, now).length > 0;

export const fmtMin = (m: number): string => { const h = Math.floor((m % 1440) / 60), mm = m % 60; return `${h % 12 || 12}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
export function ruleSummary(r: BlockRule): string {
  const days = r.days.length === 7 ? 'Every day' : r.days.length === 5 && [1, 2, 3, 4, 5].every(d => r.days.includes(d)) ? 'Weekdays' : r.days.length === 2 && r.days.includes(0) && r.days.includes(6) ? 'Weekends' : r.days.map(d => DAY_NAMES[d]).join(', ');
  return `${days}, ${fmtMin(r.startMin)} to ${fmtMin(r.endMin)}`;
}

export const PRESETS: { name: string; days: number[]; startMin: number; endMin: number }[] = [
  { name: 'Late night', days: [0, 1, 2, 3, 4, 5, 6], startMin: 22 * 60, endMin: 6 * 60 },
  { name: 'Study hours', days: [1, 2, 3, 4, 5], startMin: 9 * 60, endMin: 17 * 60 },
  { name: 'Weekend evenings', days: [5, 6], startMin: 19 * 60, endMin: 24 * 60 },
];

/**
 * UPI and wallet apps. When a shopping app asks to pay by UPI, Android opens one of these apps, so pausing them
 * stops the payment wherever it started. It cannot stop card payments or a payment made fully inside another app.
 */
const PAYMENT_PACKAGES = [
  'com.google.android.apps.nbu.paisa.user', // Google Pay
  'com.phonepe.app', 'net.one97.paytm', 'in.org.npci.upiapp', // PhonePe, Paytm, BHIM
  'com.dreamplug.androidapp', 'com.mobikwik_new', 'com.freecharge.android', // CRED, MobiKwik, Freecharge
];
const PAYMENT_WORDS = ['google pay', 'gpay', 'phonepe', 'paytm', 'bhim', 'cred', 'mobikwik', 'freecharge', 'amazon pay', 'super.money', 'supermoney', 'navi', 'slice', 'jupiter', 'fampay', 'payzapp', 'airtel thanks', 'jio finance', 'upi', 'wallet'];
export const looksLikePayment = (label: string, pkg = ''): boolean => {
  if (PAYMENT_PACKAGES.includes(pkg)) { return true; }
  const l = label.toLowerCase();
  return PAYMENT_WORDS.some(k => (k.length <= 4 ? new RegExp(`(^|[^a-z])${k}([^a-z]|$)`).test(l) : l.includes(k)));
};

export const withRiskWindows = (c: BlockerConfig, windows: { weekday: number; startHour: number; endHour: number }[]): BlockerConfig => ({
  ...c, riskList: windows.filter(w => w.endHour > w.startHour).map(w => ({ weekday: w.weekday, startMin: w.startHour * 60, endMin: Math.min(1440, w.endHour * 60) })),
});

export interface BlockLogEntry { t: number; pkg: string; kind: 'block' | 'pass' | 'home'; }
/** Last-7-days numbers for the screen, from the log the phone keeps. */
export function summariseLog(log: BlockLogEntry[], now: number) {
  const since = now - 7 * 86400000;
  const recent = (Array.isArray(log) ? log : []).filter(e => e && e.t >= since);
  return { blocks: recent.filter(e => e.kind === 'block').length, passes: recent.filter(e => e.kind === 'pass').length, wentHome: recent.filter(e => e.kind === 'home').length };
}
