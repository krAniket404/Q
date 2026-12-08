# Sign in, sign up, log out

## What was wrong (found by reading the code)
1. There was no log out anywhere. "Reset app data" cleared local data but left the account signed in, so the old account came back on the next launch and nobody could switch accounts or try a fresh sign-up on the same phone.
2. Sign-up fell back to Supabase on almost any Firebase error, silently creating an account in the second system with no trial profile.
3. Sign-in always tried the second system after any failure, even for a plain wrong password or no internet.
4. The Supabase email-confirmation redirect was placed where the library ignores it, and the app does not handle that link, so confirmation links went nowhere.
5. Supabase answers "success" for an email that already exists (when confirmation is on), so the user believed they had signed up.
6. No password reset, no confirm-password field, no show/hide, no keyboard handling, errors only in a pop-up.
7. The Firebase listener never noticed a sign-out.

## What changed
- `src/lib/auth.ts`: one set of rules. Firebase is the account system. Supabase takes over only when Firebase cannot run on the phone
  (`auth/internal-error`, `auth/app-not-authorized`, `auth/api-key-not-valid`, `auth/unknown`, or no Firebase at all).
  Mistakes (wrong password, weak password, existing email, no internet, too many attempts) stop immediately with a clear message.
- `src/screens/AuthScreen.tsx`: new screen. Log in, sign up (with confirm password), reset password, show/hide, inline errors with a
  `Details: <code>` line you can read out when something fails.
- Settings now shows "Signed in as ..." and a Log out button (with a confirmation). Logging out signs out of both systems, cancels
  scheduled alerts, and clears this phone's data so the next person never sees it.
- Password reset always answers the same way, so it cannot be used to discover which emails have accounts.

## What the app cannot fix: check these in the consoles
Firebase console > Authentication > Sign-in method: **Email/Password must be enabled**. If it is off, sign-up shows
"Creating accounts is switched off on the server" with `Details: auth/operation-not-allowed`.

Supabase dashboard > Authentication:
- Providers > Email > **Confirm email**: while testing, switch it off. If it stays on, new users must click a link, and that link currently opens a web page, not the app.
- Emails: Supabase's built-in sender is limited to a few emails an hour. If sign-ups show "Too many attempts", set up your own SMTP.
- URL Configuration: add `centiq://login-callback` to Redirect URLs. (The app does not yet register that link, so tapping it in an email will not open Q.)
- **Row Level Security must be on** for `transactions`, `profiles`, `user_models` and `ml_labels`, because the anon key is inside the app.

## Reading an error
The message is for the user. The line under it, `Details: auth/...`, is for you:
`auth/operation-not-allowed` = a console setting. `auth/network-request-failed` = phone offline. `auth/internal-error` = Firebase cannot run on that phone.
`auth/invalid-credential` = wrong email or password (Firebase no longer says which). `429` or "rate limit" = Supabase email limit.

## Known gaps
- Settings stored only on the phone (streak habits, 24-hour list, pinned cards) are cleared on log out. Only transactions, labels and some preferences are synced.
- The trial and the paywall are not enforced: `PaywallScreen` is imported but never shown, and every Supabase profile is written with `subscription_status: 'active'`.
