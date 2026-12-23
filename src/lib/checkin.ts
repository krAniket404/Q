/**
 * The daily check-in streak. A day counts when you have looked at that day's purchases: every one is labelled, or there were none.
 * Nothing about *what* you answered matters, so it never rewards a particular answer.
 * One free freeze each week (Monday to Sunday) covers one missed day automatically. It is worked out from the check-in
 * dates alone, so there is nothing extra to store.
 */
export const MAX_KEPT = 400;
export const MILESTONES = [7, 30, 100, 365];
const DAY = 86400000;

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** The Monday that starts this date's week. */
const weekOf = (d: Date) => dayKey(addDays(d, -((d.getDay() + 6) % 7)));

/** Reads saved dates, dropping anything damaged or in the future. */
export function sanitizeCheckins(raw: any, now = new Date()): string[] {
  if (!Array.isArray(raw)) { return []; }
  const today = dayKey(now);
  const ok = raw.filter(k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && k <= today);
  return Array.from(new Set(ok)).sort().slice(-MAX_KEPT);
}

export interface Purchase { id?: string; type: string; date: Date | string | number }

/** How many of today's purchases still need a look. */
export function pendingToday(transactions: Purchase[], labeledIds: string[], now = new Date()): number {
  const key = dayKey(now), done = new Set(labeledIds);
  return (Array.isArray(transactions) ? transactions : []).filter(t => t.type === 'debit' && dayKey(new Date(t.date as any)) === key && !(t.id && done.has(t.id))).length;
}

export interface CheckinStatus {
  streak: number; best: number;
  checkedToday: boolean;
  /** Days a free freeze covered. */
  frozen: string[];
  /** A freeze is still free this week. */
  freezeFree: boolean;
  next: number;
  /** Yesterday was missed and nothing covered it, so today is the last chance to keep going. */
  lastChance: boolean;
}

export function evaluateCheckins(checkins: string[], now = new Date()): CheckinStatus {
  const set = new Set(checkins);
  const todayKey = dayKey(now);
  const sorted = Array.from(set).sort();
  const empty: CheckinStatus = { streak: 0, best: 0, checkedToday: false, frozen: [], freezeFree: true, next: MILESTONES[0], lastChance: false };
  if (sorted.length === 0) { return empty; }

  const frozen: string[] = [], usedWeek = new Set<string>();
  let streak = 0, best = 0;
  for (let d = fromKey(sorted[0]); dayKey(d) <= todayKey; d = addDays(d, 1)) {
    const k = dayKey(d);
    if (set.has(k)) { streak++; best = Math.max(best, streak); }
    else if (k === todayKey) { /* today is still open */ }
    else if (streak > 0 && !usedWeek.has(weekOf(d))) { usedWeek.add(weekOf(d)); frozen.push(k); }
    else { streak = 0; }
  }
  const checkedToday = set.has(todayKey);
  const yesterday = dayKey(addDays(now, -1));
  const lastChance = !checkedToday && streak > 0 && frozen[frozen.length - 1] === yesterday && usedWeek.has(weekOf(now)) && !set.has(yesterday);
  return { streak, best, checkedToday, frozen, freezeFree: !usedWeek.has(weekOf(now)), next: MILESTONES.find(m => m > streak) ?? streak + 100, lastChance };
}

export function addCheckin(checkins: string[], now = new Date()): string[] {
  return sanitizeCheckins([...checkins, dayKey(now)], now);
}

/** The line shown under the streak. */
export function checkinLine(s: CheckinStatus, pending: number): string {
  if (s.checkedToday) { return s.freezeFree ? 'Done for today. A free freeze is ready this week.' : 'Done for today.'; }
  if (pending > 0) { return `Look at today's ${pending} ${pending === 1 ? 'purchase' : 'purchases'} to check in.`; }
  if (s.lastChance) { return 'Check in today to keep your streak going.'; }
  return s.streak > 0 ? 'Nothing to review. Check in to keep your streak.' : 'Nothing to review today. Check in to start.';
}
