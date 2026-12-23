import { ParsedTransaction } from './smsParser';

/**
 * A streak you set yourself: one rule, checked against your own purchases, one day at a time.
 * A day is "clean" if no purchase broke the rule. Purchases marked as an emergency never break it, and neither do bills,
 * subscriptions or medical spending in the "no spend" and "daily limit" rules.
 * You earn one free pass for every 7 clean days (hold at most one). A pass covers one broken day so the streak is not lost.
 */
export type RuleKind = 'merchant' | 'category' | 'window' | 'cap' | 'nospend';

export interface CustomStreak {
  id: string; name: string; kind: RuleKind;
  keywords?: string[]; category?: string; startHour?: number; endHour?: number; cap?: number;
  goalDays?: number;
  /** Start of the first day it counts, in ms. */
  start: number;
}

export const CATEGORIES = ['Dining & Delivery', 'Groceries', 'Shopping', 'Travel', 'Entertainment', 'Bills', 'Health', 'Personal Care'];
export const EXEMPT_CATEGORIES = ['Bills', 'Subscriptions', 'Health', 'Income'];
export const GOALS = [7, 14, 30];
export const MILESTONES = [3, 7, 14, 30, 60, 100, 365];
export const PASS_EVERY = 7, MAX_PASSES = 1, MAX_CUSTOM = 8;
const DAY = 86400000;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const hour12 = (h: number) => `${(h % 12) || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`;
const list = (a: string[]) => (a.length <= 1 ? a[0] || '' : `${a.slice(0, -1).join(', ')} or ${a[a.length - 1]}`);

export function cleanKeywords(raw: string | string[]): string[] {
  const parts = Array.isArray(raw) ? raw : String(raw || '').split(/[,\n;]+/);
  return Array.from(new Set(parts.map(s => s.trim()).filter(s => s.length >= 2))).slice(0, 8);
}

/** The rule in plain words, for the list and the sheet. */
export function describeRule(s: CustomStreak): string {
  switch (s.kind) {
    case 'merchant': return `No ${list((s.keywords || []).map(k => k.replace(/\b\w/g, c => c.toUpperCase())))}`;
    case 'category': return `No ${s.category} purchases`;
    case 'window': return `Nothing from ${hour12(s.startHour ?? 22)} to ${hour12(s.endHour ?? 6)}`;
    case 'cap': return `Spend under ₹${Math.round(s.cap || 0).toLocaleString('en-IN')} a day`;
    default: return 'No spending (bills and medical aside)';
  }
}

/** Returns a message when the streak cannot be saved, otherwise null. */
export function validateStreak(s: Partial<CustomStreak>): string | null {
  switch (s.kind) {
    case 'merchant': return cleanKeywords(s.keywords || []).length ? null : 'Type at least one shop or app name, like Swiggy.';
    case 'category': return s.category && CATEGORIES.includes(s.category) ? null : 'Pick a category.';
    case 'window': return s.startHour !== undefined && s.endHour !== undefined && s.startHour !== s.endHour ? null : 'Pick two different hours.';
    case 'cap': return s.cap && s.cap >= 10 ? null : 'Enter a daily limit of at least ₹10.';
    case 'nospend': return null;
    default: return 'Pick what the streak is about.';
  }
}

export function newStreak(input: Omit<CustomStreak, 'id' | 'start' | 'name'> & { name?: string }, now = new Date()): CustomStreak {
  const base: CustomStreak = { ...input, id: `custom:${now.getTime()}`, name: '', start: startOfDay(now) };
  if (base.kind === 'merchant') { base.keywords = cleanKeywords(base.keywords || []); }
  const name = (input.name || '').trim() || describeRule(base);
  return { ...base, name: name.slice(0, 40) };
}

/** Reads what was saved, dropping anything damaged so one bad entry never hides the rest. */
export function sanitizeStreaks(raw: any): CustomStreak[] {
  if (!Array.isArray(raw)) { return []; }
  return raw.filter(s => s && typeof s.id === 'string' && typeof s.start === 'number' && validateStreak(s) === null).slice(0, MAX_CUSTOM) as CustomStreak[];
}

type Txn = { type: string; amount: number; merchant?: string; category?: string; date: Date; id?: string };
const normal = (tx: ParsedTransaction[]): Txn[] =>
  (Array.isArray(tx) ? tx : []).map(t => ({ type: t.type, amount: t.amount, merchant: t.merchant, category: t.category, id: t.id, date: new Date(t.date as any) })).filter(t => t.type === 'debit' && !isNaN(t.date.getTime()));

function broken(s: CustomStreak, day: Txn[]): boolean {
  switch (s.kind) {
    case 'merchant': { const ks = (s.keywords || []).map(k => k.toUpperCase()); return day.some(t => { const m = (t.merchant || '').toUpperCase(); return ks.some(k => m.includes(k)); }); }
    case 'category': return day.some(t => t.category === s.category);
    case 'window': {
      const a = s.startHour ?? 22, b = s.endHour ?? 6;
      return day.some(t => { const h = t.date.getHours(); return a < b ? h >= a && h < b : h >= a || h < b; });
    }
    case 'cap': return day.filter(t => !EXEMPT_CATEGORIES.includes(t.category || '')).reduce((n, t) => n + t.amount, 0) > (s.cap || 0);
    default: return day.some(t => !EXEMPT_CATEGORIES.includes(t.category || ''));
  }
}

export interface StreakStatus {
  /** Finished clean days in a row (a pass-covered day keeps the count but does not add to it). */
  days: number; best: number;
  passes: number; passesUsed: number;
  /** Today is clean so far. Today only counts once it is over. */
  todayOk: boolean;
  goalDays?: number; reached: boolean;
  /** The next milestone to aim for. */
  next: number;
}

export function evaluateStreak(s: CustomStreak, transactions: ParsedTransaction[], opts: { now?: Date; emergencyIds?: string[] } = {}): StreakStatus {
  const now = opts.now ?? new Date();
  const skip = new Set(opts.emergencyIds || []);
  const byDay = new Map<number, Txn[]>();
  normal(transactions).filter(t => !(t.id && skip.has(t.id))).forEach(t => { const k = startOfDay(t.date); (byDay.get(k) || byDay.set(k, []).get(k)!).push(t); });

  const today = startOfDay(now);
  let days = 0, best = 0, passes = 1, used = 0, cleanRun = 0;
  for (let d = s.start; d < today; d += DAY) {
    if (!broken(s, byDay.get(d) || [])) {
      days++; cleanRun++;
      if (cleanRun % PASS_EVERY === 0) { passes = Math.min(MAX_PASSES, passes + 1); }
    } else if (passes > 0) {
      passes--; used++;
    } else {
      days = 0; cleanRun = 0;
    }
    best = Math.max(best, days);
  }
  const todayDay = byDay.get(today) || [];
  const todayOk = !broken(s, todayDay);
  // A purchase today that breaks the rule is final, so it is applied right away.
  if (!todayOk && s.start <= today) {
    if (passes > 0) { passes--; used++; } else { days = 0; cleanRun = 0; }
  }
  const next = MILESTONES.find(m => m > days) ?? days + 100;
  return { days, best, passes, passesUsed: used, todayOk, goalDays: s.goalDays, reached: !!s.goalDays && days >= s.goalDays, next };
}
