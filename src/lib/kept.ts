import type { ParsedTransaction } from './smsParser';

export interface Kept {
  income: number;
  spent: number;
  /** Income minus spend so far this month. Negative when more went out than came in. */
  kept: number;
  hasIncome: boolean;
  /** Kept now minus kept at this point last month. Null when last month has nothing to compare with. */
  delta: number | null;
}

const upTo = (txns: ParsedTransaction[], year: number, month: number, day: number) => {
  let income = 0, spent = 0, any = false;
  for (const t of txns) {
    const d = t.date;
    if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() > day) continue;
    any = true;
    const a = Number(t.amount) || 0;
    if (t.type === 'credit') income += a; else spent += a;
  }
  return { income, spent, any };
};

/** What the person kept this month, and how that compares with the same point last month. Pure, so Home can draw it on the first frame. */
export function keptSummary(txns: ParsedTransaction[], now: Date): Kept {
  const cur = upTo(txns, now.getFullYear(), now.getMonth(), now.getDate());
  const py = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  const pm = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
  const day = Math.min(now.getDate(), new Date(py, pm + 1, 0).getDate());
  const prev = upTo(txns, py, pm, day);
  const kept = cur.income - cur.spent;
  const hasIncome = cur.income > 0;
  const delta = hasIncome && prev.any && prev.income > 0 ? Math.round(kept - (prev.income - prev.spent)) : null;
  return { income: cur.income, spent: cur.spent, kept: Math.round(kept), hasIncome, delta };
}
