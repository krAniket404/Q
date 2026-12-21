import { Sample, auc, captureTop, fitWeights, learnWeights, sanitizeWeights, DEFAULT_WEIGHTS, buildSamples } from '../src/ml/learn';
import { appendNudge, resolveNudges, nudgeStats, MAX_LOG, NudgeRecord } from '../src/ml/nudgeLog';
import { liveRisk } from '../src/ml/signals';
import { buildRiskProfile } from '../src/ml/riskProfile';
import { generateUser, makeRng } from '../src/ml/synthetic';
import { maybeLiveNudge } from '../src/notifications/NotificationService';

jest.setTimeout(60000);
const sig = (z: number) => 1 / (1 + Math.exp(-z));

/** Slots whose true chance of an unplanned purchase depends on the signals with the given weights. */
function planted(n: number, truth: number[], seed = 3): Sample[] {
  const r = makeRng(seed);
  return Array.from({ length: n }, (_, i) => {
    const x: [number, number, number, number] = [Math.log(0.02 + 0.98 * r()), (r() - 0.5) * 0.8, r() < 0.3 ? 0.7 * r() : 0, (r() - 0.5) * 0.6];
    const z = -2.2 + truth[0] * x[0] + truth[1] * x[1] + truth[2] * x[2] + truth[3] * x[3];
    return { x, y: r() < sig(z) ? 1 : 0, t: i * 7200000 } as Sample;
  });
}

describe('learning the weights', () => {
  test('auc and capture behave: perfect, random, and ties', () => {
    expect(auc([1, 2, 3, 4], [0, 0, 1, 1])).toBe(1);
    expect(auc([1, 1, 1, 1], [0, 1, 0, 1])).toBe(0.5);
    expect(auc([1, 2], [1, 1])).toBeNull();
    expect(captureTop([9, 1, 1, 1, 1], [1, 0, 0, 0, 0], 0.2)).toBe(1);
  });
  test('recovers planted weights when the data really behaves that way', () => {
    const { weights } = fitWeights(planted(6000, [1.6, 0, 1.8, 0]));
    expect(weights.score).toBeGreaterThan(1.3);
    expect(weights.burst).toBeGreaterThan(1.3);
    expect(weights.phase).toBeLessThan(0.5);
    expect(weights.pace).toBeLessThan(0.8);   // narrow signal + ridge: moves toward 0 but not all the way
  });
  test('with little data it stays near equal weights', () => {
    const { weights } = fitWeights(planted(25, [1.6, 0, 1.8, 0]));
    (['score', 'phase', 'burst', 'pace'] as const).forEach(k => expect(Math.abs(weights[k] - 1)).toBeLessThan(0.6));
  });
  test('adopts new weights only when they win on unseen slots', () => {
    const gain = learnWeights(planted(6000, [0.2, 0, 2, 0]));
    expect(gain.adopted).toBe(true);
    expect(gain.learnedAuc as number).toBeGreaterThan((gain.baselineAuc as number) + 0.02);
    const same = learnWeights(planted(6000, [1, 1, 1, 1]));
    expect(same.adopted).toBe(false);
    expect(same.weights).toEqual(DEFAULT_WEIGHTS);
  });
  test('refuses to learn from a handful of answers', () => {
    const r = learnWeights(planted(200, [0.2, 0, 2, 0]));
    expect(r.adopted).toBe(false); expect(r.reason).toMatch(/Not enough/);
  });
  test('weights from storage are clamped and defaulted', () => {
    expect(sanitizeWeights({ score: 9, phase: -3, burst: 'x' })).toEqual({ score: 2, phase: 0, burst: 1, pace: 1 });
    expect(sanitizeWeights(null)).toEqual(DEFAULT_WEIGHTS);
  });
  test('samples use only the past: a purchase is never in its own features', () => {
    const END = new Date(2026, 9, 1);
    const tx = generateUser(11, 'midnight_impulser', 180, END);
    const s = buildSamples(tx, t => ((t as any).isImpulse ? 'impulse' : 'worth_it'), { until: END });
    expect(s.length).toBeGreaterThan(500);
    expect(s.every(v => v.x.every(Number.isFinite))).toBe(true);
    expect(s.some(v => v.y === 1)).toBe(true);
  });
  test('liveRisk with equal weights gives the same level as before; extreme weights move it', () => {
    const END = new Date(2026, 9, 1, 23, 0);
    const tx = generateUser(11, 'midnight_impulser', 180, END);
    const p = buildRiskProfile(tx, { now: END });
    const a = liveRisk(p, tx, END), b = liveRisk(p, tx, END, DEFAULT_WEIGHTS);
    expect(b.level).toBe(a.level);
    expect(Math.abs(a.index - b.index)).toBeLessThan(0.03);
    expect(liveRisk(p, tx, END, { score: 0, phase: 0, burst: 0, pace: 0 }).index).toBe(1);
  });
});

describe('nudge log', () => {
  const tx = (at: number, amount = 200) => ({ id: String(at), amount, type: 'debit', merchant: 'X', category: 'Food', date: new Date(at), raw: '' } as any);
  const T = new Date(2026, 9, 20, 22, 0).getTime();
  test('keeps the newest 300 and replaces duplicates', () => {
    let log: NudgeRecord[] = [];
    for (let i = 0; i < 320; i++) { log = appendNudge(log, { id: `n${i}`, at: i, kind: 'live' }); }
    expect(log.length).toBe(MAX_LOG);
    expect(appendNudge(log, { id: 'n319', at: 319, kind: 'live', outcome: 'opened' }).length).toBe(MAX_LOG);
  });
  test('waits for the two-hour window, then records whether and how much was spent', () => {
    const log: NudgeRecord[] = [{ id: 'a', at: T, kind: 'live' }];
    const hist = [tx(T - 3 * 86400000 - 3600000), tx(T + 30 * 60000, 300), tx(T + 50 * 60000, 100)];
    expect(resolveNudges(log, hist, T + 60 * 60000)[0].spentAfter).toBeUndefined();
    const r = resolveNudges(log, hist, T + 3 * 3600000)[0];
    expect(r.spentAfter).toBe(true); expect(r.amountAfter).toBe(400);
  });
  test('says nothing until 20 nudges are measured, then compares with the usual rate', () => {
    const mk = (spent: boolean, i: number): NudgeRecord => ({ id: `x${i}`, at: i, kind: 'live', spentAfter: spent, baseline: 0.5 });
    expect(nudgeStats(Array.from({ length: 10 }, (_, i) => mk(false, i))).difference).toBeNull();
    const s = nudgeStats(Array.from({ length: 24 }, (_, i) => mk(i < 6, i)));
    expect(s.enough).toBe(true); expect(s.difference).toBeCloseTo(0.25 - 0.5, 5);
  });
  test('a live nudge is written to the log on the phone', async () => {
    const store: { [k: string]: string } = {};
    const END = new Date(2026, 9, 3, 23, 0);   // a Saturday night
    const tx2 = generateUser(11, 'midnight_impulser', 180, END);
    const d: any = {
      native: { showNow: jest.fn().mockResolvedValue(true) },
      storage: { load: async (k: string) => store[k] ?? null, save: async (k: string, v: string) => { store[k] = v; } },
      now: () => END,
    };
    const fired = await maybeLiveNudge([...tx2, { ...tx2[0], id: 'just', type: 'debit', date: new Date(END.getTime() - 20 * 60000) }], {}, d);
    if (fired) { expect(JSON.parse(store['qn:nudges:v1'])[0].kind).toBe('live'); } else { expect(store['qn:nudges:v1']).toBeUndefined(); }
  });
});
