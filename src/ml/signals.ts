import { ParsedTransaction } from '../lib/smsParser';
import type { RiskProfile } from './riskProfile';

/**
 * Signals beyond "which weekday and hour": where we are in the month, how the month is going, and whether the
 * user has just bought something. Each one is shrunk toward "no effect" so thin data never produces a loud claim.
 */
const DAY = 86400000;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const toDebits = (tx: ParsedTransaction[]) =>
  (Array.isArray(tx) ? tx : []).map(t => ({ ...t, date: new Date(t.date as any) })).filter(t => t.type === 'debit' && !isNaN(t.date.getTime()));
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

// ── part of the month ───────────────────────────────────────────
export type Phase = 0 | 1 | 2;
export interface PhaseInfo { multipliers: [number, number, number]; days: [number, number, number]; current: Phase; paydayDay: number | null; }

/** 0 = the first 5 days after payday (or after the 1st if payday is unknown), 1 = the next 10 days, 2 = the rest. */
export function phaseOf(date: Date, paydayDay: number | null): Phase {
  const since = (date.getDate() - (paydayDay ?? 1) + 31) % 31;
  return since < 5 ? 0 : since < 15 ? 1 : 2;
}

export function phaseLabel(p: Phase, paydayDay: number | null): string {
  if (p === 0) { return paydayDay ? 'the days right after payday' : 'the start of the month'; }
  return p === 1 ? 'the middle of the month' : 'the end of the month';
}

export function phaseMultipliers(transactions: ParsedTransaction[], now: Date, paydayDay: number | null, K = 10): PhaseInfo {
  const neutral: PhaseInfo = { multipliers: [1, 1, 1], days: [0, 0, 0], current: phaseOf(now, paydayDay), paydayDay };
  const debits = toDebits(transactions).filter(t => t.date.getTime() <= now.getTime());
  if (debits.length < 15) { return neutral; }
  const first = startOfDay(new Date(Math.min(...debits.map(t => t.date.getTime()))));
  const today = startOfDay(now);
  const totalDays = Math.round((today - first) / DAY) + 1;
  if (totalDays < 21) { return neutral; }
  const perDay: { [k: number]: number } = {};
  debits.forEach(t => { const k = startOfDay(t.date); perDay[k] = (perDay[k] || 0) + t.amount; });
  const sum: [number, number, number] = [0, 0, 0];
  const days: [number, number, number] = [0, 0, 0];
  for (let k = first; k <= today; k += DAY) { const p = phaseOf(new Date(k), paydayDay); days[p]++; sum[p] += perDay[k] || 0; }
  const overall = (sum[0] + sum[1] + sum[2]) / totalDays;
  if (overall <= 0) { return neutral; }
  const m = [0, 1, 2].map(p => {
    const raw = days[p] > 0 ? sum[p] / days[p] / overall : 1;
    return clamp((raw * days[p] + K) / (days[p] + K), 0.6, 1.8);
  }) as [number, number, number];
  return { multipliers: m, days, current: phaseOf(now, paydayDay), paydayDay };
}

// ── "I just bought something" ───────────────────────────────────
/** How much more likely another purchase is within 90 minutes of one, compared with purchases scattered at random. */
export function burstMultiplier(transactions: ParsedTransaction[], now: Date, k = 20): number {
  const since = now.getTime() - 60 * DAY;
  const d = toDebits(transactions).filter(t => t.date.getTime() >= since && t.date.getTime() <= now.getTime()).sort((a, b) => a.date.getTime() - b.date.getTime());
  if (d.length < 20) { return 1; }
  const span = Math.max(7, (d[d.length - 1].date.getTime() - d[0].date.getTime()) / DAY);
  let followed = 0;
  d.forEach((t, i) => { const nxt = d[i + 1]; if (nxt && nxt.date.getTime() - t.date.getTime() <= 90 * 60000) { followed++; } });
  const observed = followed / d.length;
  const expected = 1 - Math.exp(-((d.length / span) / 16) * 1.5);
  if (expected <= 0.01) { return 1; }
  return clamp(((observed / expected) * d.length + k) / (d.length + k), 0.8, 2.5);
}

// ── how this month is going ─────────────────────────────────────
/** Above 1 means spending is running ahead of the usual pace for this date; below 1, behind. */
export function paceMultiplier(transactions: ParsedTransaction[], now: Date): number {
  const debits = toDebits(transactions);
  const dom = now.getDate();
  const through = (year: number, month: number) => debits.filter(t => t.date.getFullYear() === year && t.date.getMonth() === month && t.date.getDate() <= dom).reduce((s, t) => s + t.amount, 0);
  const history: number[] = [];
  for (let i = 1; i <= 3; i++) {
    const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const hasData = debits.some(t => t.date.getFullYear() === m.getFullYear() && t.date.getMonth() === m.getMonth());
    if (hasData) { history.push(through(m.getFullYear(), m.getMonth())); }
  }
  if (history.length === 0) { return 1; }
  const typical = history.reduce((s, v) => s + v, 0) / history.length;
  if (typical <= 0) { return 1; }
  const ratio = through(now.getFullYear(), now.getMonth()) / typical;
  const trust = Math.min(dom / 10, 1);                      // the first days of a month say little
  return clamp(1 + (ratio - 1) * trust, 0.8, 1.6);
}

// ── right now ───────────────────────────────────────────────────
export interface LiveRisk { index: number; level: 'low' | 'elevated' | 'high'; reasons: string[]; windowLabel?: string; parts?: { score: number; phase: number; burst: number; pace: number }; }
const pct = (m: number) => Math.round((m - 1) * 100);

/** How risky is THIS moment for this user, and why. Used right after a purchase arrives. */
export function liveRisk(profile: RiskProfile, transactions: ParsedTransaction[], now: Date, weights?: { score: number; phase: number; burst: number; pace: number }): LiveRisk {
  const cell = profile.cells.find(c => c.weekday === now.getDay() && c.block === Math.floor(now.getHours() / 2));
  if (!cell || cell.confidence < 0.25) { return { index: 0, level: 'low', reasons: [] }; }
  const reasons: string[] = [];
  const phaseM = profile.phase ? profile.phase.multipliers[phaseOf(now, profile.phase.paydayDay)] : 1;
  const justBought = toDebits(transactions).some(t => { const dt = now.getTime() - t.date.getTime(); return dt >= 0 && dt <= 90 * 60000; });
  const burstM = justBought ? burstMultiplier(transactions, now) : 1;
  const paceM = paceMultiplier(transactions, now);
  // Equal weights (all 1) give the original product. Learned weights (see learn.ts) change how much each signal counts.
  const index = weights
    ? clamp(Math.pow(Math.max(cell.score, 0.02), weights.score) * Math.pow(phaseM, weights.phase) * Math.pow(burstM, weights.burst) * Math.pow(paceM, weights.pace), 0, 1.5)
    : clamp(cell.score * phaseM * burstM * paceM, 0, 1.5);
  if (cell.score >= 0.5) { reasons.push('This is one of your highest-spending hours.'); }
  if (phaseM >= 1.2 && profile.phase) { reasons.push(`You spend about ${pct(phaseM)}% more during ${phaseLabel(phaseOf(now, profile.phase.paydayDay), profile.phase.paydayDay)}.`); }
  if (burstM >= 1.3) { reasons.push('Purchases tend to come in pairs for you.'); }
  if (paceM >= 1.2) { reasons.push(`This month is running ${pct(paceM)}% above your usual pace.`); }
  const win = profile.windows.find(w => w.weekday === now.getDay() && now.getHours() >= w.startHour && now.getHours() < w.endHour);
  return { index, level: index >= 0.6 ? 'high' : index >= 0.35 ? 'elevated' : 'low', reasons, windowLabel: win?.label, parts: { score: cell.score, phase: phaseM, burst: burstM, pace: paceM } };
}
