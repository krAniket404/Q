import { ParsedTransaction } from '../lib/smsParser';

/**
 * A private, on-device record of every "pause" nudge Q sends, and whether the user bought something soon after.
 * It is the only honest way to find out if nudges do anything. It does not prove cause (people also buy less at
 * quiet hours anyway), so every nudge is compared with the same time of day on the days before it.
 */
export interface NudgeFeatures { score: number; phase: number; burst: number; pace: number; index: number; }
export interface NudgeRecord {
  id: string; at: number; kind: 'live' | 'planned';
  features?: NudgeFeatures;
  /** What the user did with it, if the phone told us. */
  outcome?: 'opened' | 'acted' | 'dismissed' | 'snoozed' | 'not_helpful';
  /** Filled in once the follow-up window has passed. */
  spentAfter?: boolean; amountAfter?: number; baseline?: number;
}

export const FOLLOW_UP_MIN = 120;
export const MAX_LOG = 300;
const MIN = 60000, DAY = 86400000;

export function appendNudge(log: NudgeRecord[], rec: NudgeRecord): NudgeRecord[] {
  return [...log.filter(r => r.id !== rec.id), rec].sort((a, b) => a.at - b.at).slice(-MAX_LOG);
}

export function setOutcome(log: NudgeRecord[], id: string, outcome: NonNullable<NudgeRecord['outcome']>): NudgeRecord[] {
  return log.map(r => (r.id === id ? { ...r, outcome } : r));
}

const debitsOf = (tx: ParsedTransaction[]) =>
  (Array.isArray(tx) ? tx : []).map(t => ({ amount: t.amount, at: new Date(t.date as any).getTime(), type: t.type })).filter(t => t.type === 'debit' && !isNaN(t.at));

/**
 * For every nudge whose follow-up window is over: did any purchase land in the next two hours, how much,
 * and how often does a purchase land in that same two-hour slot on the 28 days before? (the baseline).
 */
export function resolveNudges(log: NudgeRecord[], transactions: ParsedTransaction[], now: number): NudgeRecord[] {
  const d = debitsOf(transactions);
  const win = FOLLOW_UP_MIN * MIN;
  const hit = (from: number) => d.some(t => t.at > from && t.at <= from + win);
  return log.map(r => {
    if (r.spentAfter !== undefined || now < r.at + win) { return r; }
    const after = d.filter(t => t.at > r.at && t.at <= r.at + win);
    let days = 0, hits = 0;
    for (let i = 1; i <= 28; i++) {
      const s = r.at - i * DAY;
      if (d.some(t => t.at < s)) { days++; if (hit(s)) { hits++; } }   // only count days Q could have known the user
    }
    return { ...r, spentAfter: after.length > 0, amountAfter: after.reduce((s, t) => s + t.amount, 0), baseline: days >= 7 ? hits / days : undefined };
  });
}

export interface NudgeStats { n: number; measured: number; spentAfterRate: number | null; baselineRate: number | null; difference: number | null; enough: boolean; byOutcome: { [k: string]: { n: number; spentAfterRate: number } }; }

/** Need 20 measured nudges before saying anything at all. */
export function nudgeStats(log: NudgeRecord[]): NudgeStats {
  const done = log.filter(r => r.spentAfter !== undefined);
  const withBase = done.filter(r => r.baseline !== undefined);
  const rate = (a: NudgeRecord[]) => (a.length ? a.filter(r => r.spentAfter).length / a.length : 0);
  const byOutcome: NudgeStats['byOutcome'] = {};
  done.forEach(r => { const k = r.outcome ?? 'no_response'; (byOutcome[k] = byOutcome[k] || { n: 0, spentAfterRate: 0 }).n++; });
  Object.keys(byOutcome).forEach(k => { byOutcome[k].spentAfterRate = rate(done.filter(r => (r.outcome ?? 'no_response') === k)); });
  const spent = done.length ? rate(done) : null;
  const base = withBase.length ? withBase.reduce((s, r) => s + (r.baseline as number), 0) / withBase.length : null;
  const enough = withBase.length >= 20;
  return { n: log.length, measured: done.length, spentAfterRate: spent, baselineRate: base, difference: enough && spent !== null && base !== null ? spent - base : null, enough, byOutcome };
}
