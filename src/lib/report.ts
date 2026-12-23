import { Platform } from 'react-native';
import { supabase } from './supabase';

/**
 * Tells you when the app breaks. A failure sends a short report: the error text, where it was, the app version and the phone type.
 * Never messages, amounts, merchants or names. Reporting itself must never cause a problem, so it swallows every error,
 * sends at most 5 reports per run, and sends the same error only once a minute.
 */
const MAX_PER_RUN = 5;
const SAME_ERROR_MS = 60_000;
let sent = 0;
const recent = new Map<string, number>();

const VERSION: string = (() => { try { return require('../../package.json').version; } catch { return 'unknown'; } })();

/** Removes anything that looks like a rupee amount, a long number (account or phone) or an email, in case an error message carried one. */
export function scrub(text: string | undefined | null): string {
  return String(text ?? '')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/(?:₹|Rs\.?|INR)\s?[\d,]+(?:\.\d+)?/gi, '[amount]')
    .replace(/\b\d{6,}\b/g, '[number]');
}

export function resetReporting() { sent = 0; recent.clear(); }

export async function reportError(error: unknown, context = '', now: number = Date.now()): Promise<boolean> {
  try {
    const e: any = error;
    const message = scrub(e?.message ?? String(error));
    const key = `${context}|${message}`;
    if (sent >= MAX_PER_RUN) return false;
    const last = recent.get(key);
    if (last !== undefined && now - last < SAME_ERROR_MS) return false;
    recent.set(key, now); sent++;
    const { error: err } = await supabase.rpc('log_app_error', { p_message: message, p_stack: scrub(e?.stack), p_version: VERSION, p_platform: `${Platform.OS} ${Platform.Version}`, p_context: scrub(context) });
    return !err;
  } catch {
    return false;
  }
}

/** Catches errors nobody else caught, reports them, then lets the normal handling carry on. */
export function installCrashReporting() {
  try {
    const EU = (global as any).ErrorUtils;
    if (!EU?.setGlobalHandler) return;
    const previous = EU.getGlobalHandler?.();
    EU.setGlobalHandler((e: unknown, isFatal?: boolean) => {
      reportError(e, isFatal ? 'fatal' : 'uncaught');
      previous?.(e, isFatal);
    });
  } catch { /* never let the safety net fail */ }
}
