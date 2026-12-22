import { ParsedTransaction } from './smsParser';

/** Where this month is heading. Home and Coach both read this, so they always give the same figure. */
export interface MonthForecast {
  today: number; daysInMonth: number; monthStart: Date;
  spent: number;
  projected: number; low: number; high: number; // likely total at month end, and the range around it
  actual: number[];                             // running total at the end of day 0 (always 0), 1, 2 ... today
  last: number[];                               // the same for the whole of last month; empty if nothing was spent
}

const WARM_DAYS = 7;    // a week in, this month speaks for itself; before that, last month's total is mixed in
const RECENT_DAYS = 14;
const SWING_DAYS = 28;

function runningTotal(debits: ParsedTransaction[], year: number, month: number, days: number): number[] {
  const byDay = new Array(days + 1).fill(0);
  debits.forEach(t => { if (t.date.getFullYear() === year && t.date.getMonth() === month && t.date.getDate() <= days) { byDay[t.date.getDate()] += t.amount; } });
  let sum = 0;
  return byDay.map(v => (sum += v));
}

/** How far a normal day strays from the average one, over the last four weeks. One big bill moves this less than it would a standard deviation. */
function dailySwing(debits: ParsedTransaction[], now: Date): number {
  const days = Array.from({ length: SWING_DAYS }, (_, i) => {
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i), to = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1);
    return debits.reduce((s, t) => (t.date >= from && t.date < to ? s + t.amount : s), 0);
  });
  const mean = days.reduce((a, b) => a + b, 0) / SWING_DAYS;
  return days.reduce((s, v) => s + Math.abs(v - mean), 0) / SWING_DAYS;
}

/**
 * Carries on midway between two paces: the month so far and the last 14 days. The range covers both paces, and is never
 * narrower than ordinary day-to-day swings allow. (Around day 14 the two paces are the same, which alone would look like certainty.)
 */
export function forecastMonth(transactions: ParsedTransaction[], now: Date = new Date()): MonthForecast {
  const y = now.getFullYear(), m = now.getMonth(), today = now.getDate();
  const daysInMonth = new Date(y, m + 1, 0).getDate(), left = daysInMonth - today;
  const debits = transactions.filter(t => t.type === 'debit');
  const actual = runningTotal(debits, y, m, today), spent = actual[today];
  const prev = new Date(y, m - 1, 1);
  const lastRun = runningTotal(debits, prev.getFullYear(), prev.getMonth(), new Date(y, m, 0).getDate());
  const lastTotal = lastRun[lastRun.length - 1];

  const from = new Date(y, m, today - RECENT_DAYS + 1), to = new Date(y, m, today + 1);
  const recent = debits.reduce((s, t) => (t.date >= from && t.date < to ? s + t.amount : s), 0) / RECENT_DAYS;
  const pace = spent / today;
  const weight = lastTotal > 0 ? Math.min(1, today / WARM_DAYS) : 1;
  const total = (perDay: number) => Math.max(spent, (spent + perDay * left) * weight + lastTotal * (1 - weight));
  const projected = total((pace + recent) / 2);
  const spread = Math.max((Math.abs(pace - recent) / 2) * left * weight, dailySwing(debits, now) * Math.sqrt(left));
  return {
    today, daysInMonth, monthStart: new Date(y, m, 1), spent, actual, last: lastTotal > 0 ? lastRun : [],
    projected, low: Math.max(spent, projected - spread), high: projected + spread,
  };
}

/** The forecast for one day still to come, on a straight line from today's total to the month-end one. */
export function forecastOn(f: MonthForecast, day: number): { mid: number; low: number; high: number } {
  const t = f.daysInMonth > f.today ? (day - f.today) / (f.daysInMonth - f.today) : 1;
  const on = (end: number) => f.spent + (end - f.spent) * t;
  return { mid: on(f.projected), low: on(f.low), high: on(f.high) };
}

export interface Point { x: number; y: number }
export interface Segment { left: number; top: number; width: number; angle: number }
/** A line through points as thin boxes to rotate about their middle, so no SVG module is needed. Ends overlap by `thick` for round joins. */
export function lineSegments(points: Point[], thick: number): Segment[] {
  return points.slice(1).map((b, i) => {
    const a = points[i], width = Math.hypot(b.x - a.x, b.y - a.y) + thick;
    return { left: (a.x + b.x - width) / 2, top: (a.y + b.y - thick) / 2, width, angle: Math.atan2(b.y - a.y, b.x - a.x) };
  });
}
