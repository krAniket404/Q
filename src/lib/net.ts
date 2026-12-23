/**
 * Calls to the server can be slow, drop, or fail for a moment. Two rules for every one of them:
 *  - never wait forever (a timeout), and
 *  - if it failed for a reason that may pass (no signal, server busy), try again a little later, then later still (exponential backoff with jitter).
 * Only use this for calls that are safe to repeat (reads, upserts). Never wrap something that must happen once, like deleting an account.
 */
export const TIMEOUT_MS = 10000;

export function withTimeout<T>(p: PromiseLike<T>, ms: number = TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    Promise.resolve(p).then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
  });
}

/** Is this the kind of failure that may go away by itself? */
export function isTransient(e: any): boolean {
  if (!e) return false;
  const status = Number(e.status ?? e.code);
  if (status === 429 || (status >= 500 && status < 600)) return true;
  return /timeout|network|fetch|failed to|connection|temporar|unavailable|overloaded/i.test(String(e.message || e));
}

export const backoff = (attempt: number, base = 500, cap = 8000, rand: () => number = Math.random) =>
  Math.round(Math.min(cap, base * 2 ** attempt) * (0.5 + rand() / 2));

interface Opts { tries?: number; timeoutMs?: number; base?: number; sleep?: (ms: number) => Promise<void> }
const nap = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/**
 * Runs `fn` with a timeout on each attempt. Works for functions that throw and for Supabase-style results ({ data, error }).
 * Returns the last result (or throws the last error) when the tries run out or the failure is not transient.
 */
export async function resilient<T>(fn: () => PromiseLike<T>, { tries = 3, timeoutMs = TIMEOUT_MS, base = 500, sleep = nap }: Opts = {}): Promise<T> {
  let last: any;
  for (let attempt = 0; attempt < tries; attempt++) {
    try {
      const res: any = await withTimeout(fn(), timeoutMs);
      if (res && typeof res === 'object' && 'error' in res && res.error && isTransient(res.error) && attempt < tries - 1) { last = res; await sleep(backoff(attempt, base)); continue; }
      return res as T;
    } catch (e) {
      if (!isTransient(e) || attempt === tries - 1) throw e;
      last = e;
      await sleep(backoff(attempt, base));
    }
  }
  return last as T;
}
