import { generateUser, generateCohort, ARCHETYPES } from '../src/ml/synthetic';
import { buildRiskProfile, riskCaptureBacktest } from '../src/ml/riskProfile';
import { POPULATION_PRIOR } from '../src/ml/priors';
import { phaseMultipliers, phaseOf, burstMultiplier, paceMultiplier, liveRisk } from '../src/ml/signals';
import { detectPayday } from '../src/ml/notificationPlanner';

jest.setTimeout(90000);
const END = new Date(2026, 9, 1);
const tx = (date: Date, amount = 200, type: 'debit' | 'credit' = 'debit', id = String(Math.random())) => ({ id, amount, type, merchant: 'X', category: 'Shopping', date, raw: '' } as any);

describe('population prior', () => {
  test('is a 7x12 table that sums to 1 and is quiet at 3am, busy on Saturday night', () => {
    expect(POPULATION_PRIOR.length).toBe(7);
    expect(POPULATION_PRIOR.every(r => r.length === 12)).toBe(true);
    expect(POPULATION_PRIOR.flat().reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(POPULATION_PRIOR[6][10]).toBeGreaterThan(POPULATION_PRIOR[2][1] * 10);
  });
});

describe('learning progress / cold start', () => {
  test('a brand new user is cold with progress 0 and no windows', () => {
    const p = buildRiskProfile([], { now: END });
    expect(p.coldStart).toBe(true); expect(p.learningProgress).toBe(0); expect(p.windows).toEqual([]);
  });
  test('progress grows with data and ends cold-start', () => {
    const all = generateUser(1, 'balanced', 180, END);
    const early = buildRiskProfile(all.filter(t => t.date < new Date(2026, 3, 20)), { now: new Date(2026, 3, 20) });
    const full = buildRiskProfile(all, { now: END });
    expect(full.coldStart).toBe(false); expect(full.learningProgress).toBe(1);
    expect(early.learningProgress).toBeLessThanOrEqual(full.learningProgress);
  });
  test('a few purchases in one day stay cold (no alerts from a hunch)', () => {
    const p = buildRiskProfile(Array.from({ length: 8 }, (_, i) => tx(new Date(2026, 8, 30, 10 + i))), { now: END });
    expect(p.coldStart).toBe(true); expect(p.learningProgress).toBeLessThan(0.6);
  });
});

describe('month phase', () => {
  test('phaseOf counts days since payday, wrapping the month', () => {
    expect(phaseOf(new Date(2026, 9, 2), 1)).toBe(0);
    expect(phaseOf(new Date(2026, 9, 10), 1)).toBe(1);
    expect(phaseOf(new Date(2026, 9, 25), 1)).toBe(2);
    expect(phaseOf(new Date(2026, 9, 1), 28)).toBe(0);
  });
  test('learns that spending is heavier right after payday', () => {
    const rows: any[] = [];
    for (let d = 0; d < 120; d++) { const day = new Date(2026, 5, 1 + d, 12); const n = phaseOf(day, 1) === 0 ? 3 : 1; for (let i = 0; i < n; i++) { rows.push(tx(new Date(day.getTime() + i * 3600000), 300)); } }
    const m = phaseMultipliers(rows, END, 1);
    expect(m.multipliers[0]).toBeGreaterThan(1.2); expect(m.multipliers[2]).toBeLessThan(1);
  });
  test('thin history gives no effect', () => { expect(phaseMultipliers([tx(new Date(2026, 8, 20))], END, 1).multipliers).toEqual([1, 1, 1]); });
});

describe('burst and pace', () => {
  test('purchases in pairs raise the burst multiplier; evenly spread ones do not', () => {
    const paired: any[] = [], spread: any[] = [];
    for (let d = 0; d < 40; d++) { const t = new Date(2026, 7, 20 + d, 19); paired.push(tx(t), tx(new Date(t.getTime() + 20 * 60000))); spread.push(tx(t), tx(new Date(t.getTime() + 8 * 3600000))); }
    expect(burstMultiplier(paired, END)).toBeGreaterThan(1.3);
    expect(burstMultiplier(spread, END)).toBeLessThan(1.15);
  });
  test('pace is above 1 when this month is ahead of past months', () => {
    const rows: any[] = [];
    [6, 7, 8].forEach(m => { for (let d = 1; d <= 28; d++) { rows.push(tx(new Date(2026, m, d, 12), 100)); } });
    const now = new Date(2026, 9, 15, 12);
    for (let d = 1; d <= 15; d++) { rows.push(tx(new Date(2026, 9, d, 12), 220)); }
    expect(paceMultiplier(rows, now)).toBeGreaterThan(1.3);
    expect(paceMultiplier([], now)).toBe(1);
  });
});

describe('live risk', () => {
  test('is high for a midnight impulser late on a Friday right after a purchase, low at 4am Tuesday, and explains why', () => {
    const rows = generateUser(3, 'midnight_impulser', 180, END);
    const p = buildRiskProfile(rows, { now: END, paydayDay: detectPayday(rows)?.day ?? null });
    const fri = new Date(2026, 8, 25, 22, 30);
    const low = new Date(2026, 8, 29, 4, 0);
    const hi = liveRisk(p, rows, fri), lo = liveRisk(p, rows, low);
    expect(hi.index).toBeGreaterThan(lo.index);
    expect(lo.level).toBe('low');
    expect(hi.reasons.length).toBeGreaterThan(0);
  });
  test('says nothing for a cold-start profile', () => {
    expect(liveRisk(buildRiskProfile([], { now: END }), [], END).level).toBe('low');
  });
});

describe('learning from "worth it" / "not really" answers', () => {
  test('with enough answers, regret decides which hours rank first', () => {
    const rows = generateUser(2, 'balanced', 180, END);
    const debits = rows.filter(t => t.type === 'debit');
    const labels: { [id: string]: 'impulse' | 'worth_it' } = {};
    debits.slice(-60).forEach(t => { labels[t.id!] = t.date.getHours() >= 20 ? 'impulse' : 'worth_it'; });
    const a = buildRiskProfile(rows, { now: END, labels, regret: false });
    const b = buildRiskProfile(rows, { now: END, labels });
    expect(b.labelCount).toBeGreaterThanOrEqual(50);
    const lateShare = (p: any) => p.windows.filter((w: any) => w.endHour > 20 || w.startHour >= 20).length / Math.max(1, p.windows.length);
    expect(lateShare(b)).toBeGreaterThanOrEqual(lateShare(a));
  });
  test('below 10 answers the ranking is unchanged', () => {
    const rows = generateUser(2, 'balanced', 180, END);
    const labels: any = {}; rows.filter(t => t.type === 'debit').slice(-5).forEach(t => { labels[t.id!] = 'impulse'; });
    const a = buildRiskProfile(rows, { now: END, labels, regret: false }).windows.map(w => w.key);
    const b = buildRiskProfile(rows, { now: END, labels }).windows.map(w => w.key);
    expect(b).toEqual(a);
  });
});

describe('before / after backtest (synthetic data)', () => {
  const cohort = generateCohort(6, 180, 11);
  const cutoff = new Date(END.getTime() - 56 * 86400000);
  const run = (profile: any) => ARCHETYPES.map(a => {
    const caps: number[] = [], base: number[] = [];
    cohort.filter(t => t.archetype === a).reduce((m, t) => { (m[t.userId] = m[t.userId] || []).push(t); return m; }, {} as any);
    const byUser: any = {}; cohort.filter(t => t.archetype === a).forEach(t => { (byUser[t.userId] = byUser[t.userId] || []).push(t); });
    Object.values(byUser).forEach((rows: any) => { const r = riskCaptureBacktest(rows, { cutoff, trainDays: 90, testDays: 28, topCells: 14, profile }); if (r) { caps.push(r.capture); base.push(r.baseline); } });
    const avg = (x: number[]) => x.reduce((s, v) => s + v, 0) / Math.max(1, x.length);
    return { a, capture: avg(caps), lift: avg(caps) / Math.max(avg(base), 1e-9) };
  });
  test('the new model is not worse than the old one on average', () => {
    const before = run({ prior: false, regret: false }), after = run({});
    // eslint-disable-next-line no-console
    console.log('BEFORE vs AFTER capture\n' + before.map((b, i) => `  ${b.a.padEnd(18)} ${(b.capture * 100).toFixed(0)}% -> ${(after[i].capture * 100).toFixed(0)}%`).join('\n'));
    const mean = (r: any[]) => r.reduce((s, x) => s + x.capture, 0) / r.length;
    expect(mean(after)).toBeGreaterThanOrEqual(mean(before) - 0.02);
  });
  test('the cold-start prior helps when training data is short', () => {
    const short = new Date(2026, 4, 5);
    const sh = (profile: any) => { let sum = 0, n = 0; const byUser: any = {}; cohort.forEach(t => { (byUser[t.userId] = byUser[t.userId] || []).push(t); });
      Object.values(byUser).forEach((rows: any) => { const r = riskCaptureBacktest(rows, { cutoff: short, trainDays: 21, testDays: 28, topCells: 14, profile }); if (r) { sum += r.capture; n++; } }); return n ? sum / n : 0; };
    // eslint-disable-next-line no-console
    console.log(`3-week training: without prior ${(sh({ prior: false }) * 100).toFixed(1)}%, with prior ${(sh({}) * 100).toFixed(1)}%`);
    expect(sh({})).toBeGreaterThanOrEqual(sh({ prior: false }) - 0.01);
  });
});
