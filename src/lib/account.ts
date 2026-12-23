import { supabase } from './supabase';

export interface DeleteResult { ok: boolean; message?: string }

/** Deletes the signed-in person's account and cloud data on the server. The phone's own data is cleared by the caller afterwards. */
export async function deleteAccount(): Promise<DeleteResult> {
  try {
    const { error } = await supabase.rpc('delete_my_account');
    if (error) {
      const text = String(error.message || '');
      if (/function .*delete_my_account|schema cache|could not find/i.test(text)) return { ok: false, message: 'Account deletion is not switched on yet on the server. Nothing was deleted.' };
      if (/network|fetch/i.test(text)) return { ok: false, message: 'Could not reach the server. Nothing was deleted. Try again with a connection.' };
      return { ok: false, message: 'Could not delete the account. Nothing was deleted. Please try again.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: 'Could not reach the server. Nothing was deleted. Try again with a connection.' };
  }
}
