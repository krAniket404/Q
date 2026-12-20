/**
 * Decides which text messages Q is allowed to look at.
 * Rule of thumb: only messages from bank-style sender names (never ordinary phone numbers) that look like a
 * money movement. One-time passwords, failed payments, reminders and offers are dropped before anything is parsed.
 * The same rules are mirrored in android/.../SmsFilter.kt so messages are discarded on the phone, before they reach the app.
 */

/** Indian bank / UPI senders look like "AX-HDFCBK-S", "VM-SBIUPI", "HDFCBK". A personal number never does. */
export function isBankSender(address?: string | null): boolean {
  const a = (address || '').trim();
  if (!a) { return false; }
  if (/^\+?[\d\s()-]{6,}$/.test(a)) { return false; }                       // an ordinary phone number
  if (/^[A-Za-z0-9]{2}-[A-Za-z0-9&]{3,10}(-[A-Za-z0-9])?$/.test(a)) { return true; }   // "AX-HDFCBK-S"
  return /^[A-Za-z][A-Za-z0-9&]{4,10}$/.test(a);                           // "HDFCBK"
}

/** A code sent to log in or approve something. Looks for the code sitting next to the OTP wording. */
export function looksLikeOtp(body: string): boolean {
  return /(otp|one[- ]?time (password|pin)|verification code|passcode)[^.]{0,40}\b\d{4,8}\b/i.test(body)
      || /\b\d{4,8}\b[^.]{0,30}\b(is|as) (your|the) (otp|one[- ]?time|verification|passcode)/i.test(body)
      || /^\s*(otp|your otp)\b/i.test(body);
}

/** Payments that did not happen, reminders and requests: they mention money but nothing moved. */
export function looksLikeNonTransaction(body: string): boolean {
  return /\b(declined|failed|unsuccessful|not processed|insufficient (funds|balance)|could not be processed)\b/i.test(body)
      || /\b(minimum amount due|total amount due|payment (is )?due|overdue|statement|kindly pay|please pay|bill (generated|of))\b/i.test(body)
      || /\b(requested|requesting) (money|payment|rs|inr)\b|\bcollect request\b|\bpayment request\b/i.test(body);
}

export function hasAmount(body: string): boolean {
  return /(?:rs\.?|inr|₹)\s?[\d,]+(?:\.\d+)?/i.test(body) || /\b(?:debited|credited|spent|paid|sent|withdrawn|received)\s+(?:by|with|for|of)?\s*[\d,]+(?:\.\d+)?/i.test(body);
}

export function hasMovementWord(body: string): boolean {
  return /\b(debited|credited|spent|paid|sent|withdrawn|received|purchase|deducted|refund(ed)?|deposited|reversal|dr|cr)\b/i.test(body);
}

/** The cheap first pass used on the phone. The parser does the precise reading afterwards. */
export function isTransactionSms(address: string | null | undefined, body: string | null | undefined): boolean {
  const b = body || '';
  if (!isBankSender(address) || !b) { return false; }
  if (looksLikeOtp(b) || looksLikeNonTransaction(b)) { return false; }
  return hasAmount(b) && hasMovementWord(b);
}
