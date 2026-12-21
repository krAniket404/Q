import { ParsedTransaction } from '../lib/smsParser';
import { buildRiskProfile } from './riskProfile';
import { burstMultiplier, paceMultiplier, phaseOf } from './signals';

/**
 * Learns how much to trust each signal behind the "high-risk moment" index (usual hour, part of month, back-to-back
 * purchases, month pace) from the user's own answers. Today every signal counts equally; this checks whether the data
 * disagrees. The learned numbers are used ONLY if they beat the equal weights on days the model never saw.
 *
 * Unit of learning: one two-hour slot. y = 1 if an unplanned purchase landed in it.
 * Features are the logs of the four multipliers, so "index = product of signals" becomes "sum of weights times logs".
 */
export interface Weights { score: number; phase: number; burst: number; pace: number; }
export const DEFAULT_WEIGHTS: Weights = { score: 1, phase: 1, burst: 1, pace: 1 };
export const MIN_WEIGHT = 0, MAX_WEIGHT = 2, SCORE_FLOOR = 0.02;
const KEYS: (keyof Weights)[] = ['score', 'phase', 'burst', 'pace'];

export type Feature = [number, number, number, number];
export interface Sample { x: Feature; y: 0 | 1; t: number; }
export type LabelOf = (t: ParsedTransaction) => 'impulse' | 'worth_it' | undefined;

const SLOT = 2 * 3600000, DAY = 86400000;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Slots from walk-forward weekly cut-offs: every feature uses only what Q knew before that slot. */
export function buildSamples(transactions: ParsedTransaction[], labelOf: LabelOf, opts: { until: Date; days?: number; paydayDay?: number | null; labels?: { [id: string]: 'impulse' | 'worth_it' } }): Sample[] {
  const all = (Array.isArray(transactions) ? transactions : []).map(t => ({ ...t, date: new Date(t.date as any) })).filter(t => !isNaN(t.date.getTime()));
  const debits = all.filter(t => t.type === 'debit').sort((a, b) => a.date.getTime() - b.date.getTime());
  if (!debits.length) { return []; }
  const end = opts.until.getTime();
  const start = Math.max(debits[0].date.getTime() + 28 * DAY, end - (opts.days ?? 150) * DAY);
  const out: Sample[] = [];
  for (let cut = start; cut + SLOT <= end; cut += 7 * DAY) {
    const cutDate = new Date(cut);
    const known = all.filter(t => t.date.getTime() < cut);
    const profile = buildRiskProfile(known, { now: cutDate, labels: opts.labels, paydayDay: opts.paydayDay ?? null });
    if (profile.coldStart) { continue; }
    const burstBase = burstMultiplier(known, cutDate);
    const paceByDay: { [k: number]: number } = {};
    const first = Math.floor(cut / SLOT) * SLOT + SLOT;
    for (let s = first; s < Math.min(cut + 7 * DAY, end); s += SLOT) {
      const d = new Date(s);
      const cell = profile.cells.find(c => c.weekday === d.getDay() && c.block === Math.floor(d.getHours() / 2));
      if (!cell) { continue; }
      const inSlot = debits.filter(t => t.date.getTime() >= s && t.date.getTime() < s + SLOT);
      const marks = inSlot.map(labelOf);
      if (marks.some(m => m === undefined)) { continue; }                 // a purchase we cannot judge: skip the slot rather than guess
      const dayKey = Math.floor(s / DAY);
      if (paceByDay[dayKey] === undefined) { paceByDay[dayKey] = paceMultiplier(debits.filter(t => t.date.getTime() < s), d); }
      const justBought = debits.some(t => { const dt = s - t.date.getTime(); return dt > 0 && dt <= 90 * 60000; });
      const phaseM = profile.phase ? profile.phase.multipliers[phaseOf(d, profile.phase.paydayDay)] : 1;
      out.push({
        x: [Math.log(Math.max(cell.score, SCORE_FLOOR)), Math.log(phaseM), Math.log(justBought ? burstBase : 1), Math.log(paceByDay[dayKey])],
        y: marks.some(m => m === 'impulse') ? 1 : 0, t: s,
      });
    }
  }
  return out;
}

const dot = (w: number[], x: number[]) => w.reduce((s, v, i) => s + v * x[i], 0);
const sigmoid = (z: number) => 1 / (1 + Math.exp(-clamp(z, -30, 30)));

/** Solves A x = b (small dense, Gaussian elimination with partial pivoting). */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) { if (Math.abs(M[r][c]) > Math.abs(M[p][c])) { p = r; } }
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) { if (r !== c) { const f = M[r][c] / d; for (let k = c; k <= n; k++) { M[r][k] -= f * M[c][k]; } } }
  }
  return M.map((r, i) => r[n] / (r[i] || 1e-12));
}

/**
 * Logistic regression (Newton steps) pulled toward the equal-weights model: ridge on (w - 1), so with little data
 * the answer stays at "all signals count equally" and only moves as far as the evidence pushes it.
 */
export function fitWeights(samples: Sample[], lambda = 15): { weights: Weights; bias: number } {
  const P = 5;
  const prior = [0, 1, 1, 1, 1];                     // [bias, score, phase, burst, pace]
  let w = [...prior];
  for (let it = 0; it < 25; it++) {
    const g = new Array(P).fill(0), H = Array.from({ length: P }, () => new Array(P).fill(0));
    samples.forEach(s => {
      const z = [1, ...s.x];
      const p = sigmoid(dot(w, z)), r = p * (1 - p);
      for (let i = 0; i < P; i++) { g[i] += (p - s.y) * z[i]; for (let j = 0; j < P; j++) { H[i][j] += r * z[i] * z[j]; } }
    });
    for (let i = 1; i < P; i++) { g[i] += lambda * (w[i] - prior[i]); H[i][i] += lambda; }
    H[0][0] += 1e-6;
    const step = solve(H, g);
    const move = Math.max(...step.map(Math.abs));
    w = w.map((v, i) => v - clamp(step[i], -1, 1));
    if (move < 1e-6) { break; }
  }
  const weights = { score: w[1], phase: w[2], burst: w[3], pace: w[4] } as Weights;
  KEYS.forEach(k => { weights[k] = clamp(weights[k], MIN_WEIGHT, MAX_WEIGHT); });
  return { weights, bias: w[0] };
}

export const scoreOf = (x: Feature, w: Weights) => KEYS.reduce((s, k, i) => s + w[k] * x[i], 0);

/** Chance that a random impulse slot is scored higher than a random calm slot (0.5 = coin flip, 1 = perfect). */
export function auc(scores: number[], y: number[]): number | null {
  const pos = y.filter(v => v === 1).length, neg = y.length - pos;
  if (!pos || !neg) { return null; }
  const order = scores.map((s, i) => [s, y[i]] as [number, number]).sort((a, b) => a[0] - b[0]);
  let rankSum = 0;
  for (let i = 0; i < order.length;) {
    let j = i; while (j + 1 < order.length && order[j + 1][0] === order[i][0]) { j++; }
    const rank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) { if (order[k][1] === 1) { rankSum += rank; } }
    i = j + 1;
  }
  return (rankSum - (pos * (pos + 1)) / 2) / (pos * neg);
}

/** Share of impulse slots that fall in the model's top 20% riskiest slots. Random would be 20%. */
export function captureTop(scores: number[], y: number[], frac = 0.2): number | null {
  const pos = y.reduce((s, v) => s + v, 0);
  if (!pos) { return null; }
  const idx = scores.map((s, i) => i).sort((a, b) => scores[b] - scores[a]).slice(0, Math.max(1, Math.round(scores.length * frac)));
  return idx.reduce((s, i) => s + y[i], 0) / pos;
}

export interface LearnReport {
  adopted: boolean; reason: string; weights: Weights;
  n: number; positives: number; testN: number; testPositives: number;
  baselineAuc: number | null; learnedAuc: number | null; baselineCapture: number | null; learnedCapture: number | null;
}

export const MIN_SAMPLES = 300, MIN_POSITIVES = 40, MIN_TEST_POSITIVES = 12, MIN_GAIN = 0.02;

/** Fits on the older 70% of slots and checks on the newest 30%. Adopts only if it is clearly better on that unseen part. */
export function learnWeights(samples: Sample[]): LearnReport {
  const sorted = [...samples].sort((a, b) => a.t - b.t);
  const positives = sorted.filter(s => s.y === 1).length;
  const base: LearnReport = { adopted: false, reason: '', weights: DEFAULT_WEIGHTS, n: sorted.length, positives, testN: 0, testPositives: 0, baselineAuc: null, learnedAuc: null, baselineCapture: null, learnedCapture: null };
  if (sorted.length < MIN_SAMPLES || positives < MIN_POSITIVES) { return { ...base, reason: `Not enough answers yet (${positives} unplanned purchases, need ${MIN_POSITIVES}).` }; }
  const cut = Math.floor(sorted.length * 0.7);
  const train = sorted.slice(0, cut), test = sorted.slice(cut);
  const testPos = test.filter(s => s.y === 1).length;
  const fit = fitWeights(train);
  const ty = test.map(s => s.y);
  const b = test.map(s => scoreOf(s.x, DEFAULT_WEIGHTS)), l = test.map(s => scoreOf(s.x, fit.weights));
  const res = { ...base, testN: test.length, testPositives: testPos, baselineAuc: auc(b, ty), learnedAuc: auc(l, ty), baselineCapture: captureTop(b, ty), learnedCapture: captureTop(l, ty) };
  if (testPos < MIN_TEST_POSITIVES || res.baselineAuc === null || res.learnedAuc === null) { return { ...res, reason: 'Too few unplanned purchases in the recent period to check the new weights.' }; }
  if (res.learnedAuc < res.baselineAuc + MIN_GAIN || (res.learnedCapture ?? 0) < (res.baselineCapture ?? 0)) { return { ...res, reason: 'Learned weights were not clearly better on unseen days, so the equal weights stay.' }; }
  return { ...res, adopted: true, reason: 'Learned weights beat the equal weights on unseen days.', weights: fitWeights(sorted).weights };
}

export const sanitizeWeights = (raw: any): Weights => {
  const out = { ...DEFAULT_WEIGHTS };
  KEYS.forEach(k => { const v = Number(raw?.[k]); if (isFinite(v)) { out[k] = clamp(v, MIN_WEIGHT, MAX_WEIGHT); } });
  return out;
};
