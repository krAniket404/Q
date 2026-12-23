import { NativeModules } from 'react-native';
import { supabase } from './supabase';
import { resilient } from './net';

/**
 * Remote switches (the app_flags table in Supabase). If a feature breaks after release, turn its row off and every phone stops
 * offering it, with no new build. A missing flag means "on", and so does a failed lookup: the app must work offline.
 * The last answer is kept on the phone, so a switch you turned off stays off without internet.
 */
export type FlagKey = 'friend_challenge' | 'ai_coach' | 'cloud_sync';
export interface Flag { enabled: boolean; message?: string | null }
export type Flags = Record<string, Flag>;

const CACHE_KEY = 'flags:v1';
const store = () => NativeModules.SmsModule;   // read when used, not when imported

export const flagOn = (flags: Flags, key: FlagKey): boolean => flags[key]?.enabled !== false;
export const flagMessage = (flags: Flags, key: FlagKey): string => flags[key]?.message || 'This is switched off for a moment. Try again later.';

export async function cachedFlags(): Promise<Flags> {
  try { const raw = await store()?.loadData(CACHE_KEY); return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}

/** Fresh flags if the server answers, otherwise the last ones seen. */
export async function loadFlags(): Promise<Flags> {
  try {
    const { data, error } = await resilient(() => supabase.from('app_flags').select('key,enabled,message'), { tries: 2, timeoutMs: 6000 }) as any;
    if (error || !Array.isArray(data)) return cachedFlags();
    const flags: Flags = {};
    data.forEach((r: any) => { flags[r.key] = { enabled: r.enabled !== false, message: r.message }; });
    try { await store()?.saveData(CACHE_KEY, JSON.stringify(flags)); } catch { /* the cache is a bonus */ }
    return flags;
  } catch {
    return cachedFlags();
  }
}
