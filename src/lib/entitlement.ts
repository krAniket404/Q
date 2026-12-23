import { supabase } from './supabase';
import { resilient } from './net';

/**
 * Who gets Q Pro (AI Coach, Liberal mode, deeper insights).
 *
 * ENFORCE_PAYWALL is OFF. Charging needs Google Play Billing, which is not wired up yet, so locking features now would shut people
 * out with no way to pay. While it is off everybody gets Pro, and trial days are still counted so the switch can be flipped
 * (set it true) the moment payments work.
 *
 * The server owns the status: the app can read it but not change it (see supabase/entitlement.sql).
 */
export const ENFORCE_PAYWALL = false;
export const TRIAL_DAYS = 7;

export type PlanStatus = 'trialing' | 'active' | 'expired' | 'unknown';
export interface Entitlement { pro: boolean; status: PlanStatus; daysLeft: number }
export interface ProfileRow { subscription_status?: string | null; trial_end_date?: string | null }

const DAY = 24 * 60 * 60 * 1000;

/** What a profile row means. A missing or unreadable row never locks anyone out (offline, first launch). */
export function entitlementFrom(profile: ProfileRow | null, now: Date = new Date(), enforce: boolean = ENFORCE_PAYWALL): Entitlement {
  if (!profile || !profile.subscription_status) return { pro: true, status: 'unknown', daysLeft: 0 };
  const s = profile.subscription_status;
  if (s === 'active') return { pro: true, status: 'active', daysLeft: 0 };
  if (s === 'trialing') {
    const end = profile.trial_end_date ? new Date(profile.trial_end_date).getTime() : NaN;
    if (Number.isNaN(end)) return { pro: true, status: 'trialing', daysLeft: TRIAL_DAYS };
    const left = Math.ceil((end - now.getTime()) / DAY);
    if (left > 0) return { pro: true, status: 'trialing', daysLeft: left };
  }
  return { pro: !enforce, status: 'expired', daysLeft: 0 };
}

export async function loadEntitlement(userId: string): Promise<Entitlement> {
  try {
    const { data, error } = await resilient(() => supabase.from('profiles').select('subscription_status,trial_end_date').eq('id', userId).maybeSingle());
    if (error) return entitlementFrom(null);
    return entitlementFrom(data as ProfileRow | null);
  } catch {
    return entitlementFrom(null);
  }
}
