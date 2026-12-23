import { supabase } from './supabase';
import { EXEMPT_CATEGORIES } from './streaks';

export const HOURS = [6, 12, 24];
export const REWARD = 10;
export type Outcome = 'waiting' | 'running' | 'made' | 'missed';

export interface Challenge {
  id: string; code: string; creator: string; friend: string | null;
  creator_name: string; friend_name: string | null; window_hours: number;
  starts_at: string | null; ends_at: string | null;
}
export interface ResultRow { challenge_id: string; user_id: string; result: 'made' | 'missed' }
type Txn = { id?: string; type: string; amount: number; category?: string; date: Date | string | number };

/**
 * Did I stay under the window? Only my own phone looks at my purchases. Emergency purchases, bills, subscriptions and medical spending never count against me.
 */
export function myOutcome(c: Pick<Challenge, 'starts_at' | 'ends_at'>, transactions: Txn[], emergencyIds: string[], now = new Date()): Outcome {
  if (!c.starts_at || !c.ends_at) { return 'waiting'; }
  const a = new Date(c.starts_at).getTime(), b = new Date(c.ends_at).getTime();
  const skip = new Set(emergencyIds);
  const broke = (Array.isArray(transactions) ? transactions : []).some(t => {
    const at = new Date(t.date as any).getTime();
    return t.type === 'debit' && at >= a && at < b && !(t.id && skip.has(t.id)) && !EXEMPT_CATEGORIES.includes(t.category || '');
  });
  if (broke) { return 'missed'; }   // a slip is final right away
  return now.getTime() >= b ? 'made' : 'running';
}

/** What to show for the friend: only whether they made it. */
export function friendOutcome(c: Challenge, me: string, results: ResultRow[], now = new Date()): Outcome {
  if (!c.starts_at || !c.ends_at) { return 'waiting'; }
  const other = c.creator === me ? c.friend : c.creator;
  const r = results.find(x => x.challenge_id === c.id && x.user_id === other);
  if (r) { return r.result; }
  return 'running';
}

export function bothMade(c: Challenge, results: ResultRow[]): boolean {
  return results.filter(r => r.challenge_id === c.id && r.result === 'made').length >= 2;
}

export function timeLeft(c: Pick<Challenge, 'ends_at'>, now = new Date()): string {
  if (!c.ends_at) { return ''; }
  const m = Math.max(0, Math.round((new Date(c.ends_at).getTime() - now.getTime()) / 60000));
  if (m <= 0) { return 'ended'; }
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m left` : `${m}m left`;
}

export const inviteText = (code: string, name: string, hours: number) =>
  `${name || 'A friend'} dared you: don't spend for ${hours} hours. Open Q, tap Streaks, then Friend challenge, and enter code ${code}. Both of you make it and you both earn Qoins.`;

const friendly = (e: any) => String(e?.message || 'Something went wrong. Try again.').replace(/^.*?: /, '');

export async function createChallenge(name: string, hours: number): Promise<{ code?: string; error?: string }> {
  const { data, error } = await supabase.rpc('create_challenge', { p_name: name, p_hours: hours });
  return error ? { error: friendly(error) } : { code: String(data) };
}
export async function joinChallenge(code: string, name: string): Promise<{ error?: string }> {
  const { error } = await supabase.rpc('join_challenge', { p_code: code, p_name: name });
  return error ? { error: friendly(error) } : {};
}
export async function loadChallenges(): Promise<{ challenges: Challenge[]; results: ResultRow[]; balance: number; error?: string }> {
  try {
    const [c, r, b] = await Promise.all([
      supabase.from('challenges').select('*').order('created_at', { ascending: false }).limit(20),
      supabase.from('challenge_results').select('challenge_id,user_id,result'),
      supabase.rpc('qoin_balance'),
    ]);
    if (c.error) { return { challenges: [], results: [], balance: 0, error: friendly(c.error) }; }
    return { challenges: (c.data || []) as Challenge[], results: (r.data || []) as ResultRow[], balance: Number(b.data) || 0 };
  } catch (e) { return { challenges: [], results: [], balance: 0, error: 'Could not reach Q. Check your connection.' }; }
}
export async function reportResult(id: string, result: 'made' | 'missed') { return supabase.rpc('report_result', { p_id: id, p_result: result }); }
export async function claimQoins(id: string): Promise<number> { const { data } = await supabase.rpc('claim_qoins', { p_id: id }); return Number(data) || 0; }

/** Reports my result for every finished challenge, then claims Qoins where both made it. Returns Qoins newly earned. */
export async function settleAll(me: string, transactions: Txn[], emergencyIds: string[], now = new Date()): Promise<number> {
  let state = await loadChallenges();
  let earned = 0, changed = false;
  for (const c of state.challenges) {
    if (!c.friend || !c.ends_at || new Date(c.ends_at) > now) { continue; }
    if (!state.results.some(r => r.challenge_id === c.id && r.user_id === me)) {
      const o = myOutcome(c, transactions, emergencyIds, now);
      if (o === 'made' || o === 'missed') { const { error } = await reportResult(c.id, o); if (!error) { changed = true; } }
    }
  }
  if (changed) { state = await loadChallenges(); }
  for (const c of state.challenges) {
    if (bothMade(c, state.results)) { earned += await claimQoins(c.id); }
  }
  return earned;
}
