# Accounts (Supabase only)

- **Sign up / log in / log out / reset password**: `src/lib/auth.ts`, screen `src/screens/AuthScreen.tsx`. One account system, so "this email already has an account" has one source of truth.
- **Existing email on sign-up**: Supabase answers either with an error ("User already registered") or, when *Confirm email* is on, with a fake success that has no identities. Both are caught and shown as "An account with this email already exists", with **Log in with this email** and **Reset password** buttons that keep the typed email.
- **Errors** are shown in plain words with a `Details: <code>` line for support.
- **Log out** signs out on the phone, clears alerts and Q's local data.
- Firebase is no longer used for sign-in or data. Setup steps: `docs/SUPABASE_SETUP.md`.

## Email links (confirm email, reset password)
- Both emails link back to `centiq://login-callback`. `src/lib/authLink.ts` reads the link (tokens, a one-time code, or a token hash), signs the person in, and reports expired or reused links in plain words.
- **Sign-up** with Confirm email ON shows "Check your email" with a Resend button (locked for 60 seconds) and "I have confirmed, log in". Logging in before confirming offers the same Resend button.
- **Reset password**: the link signs the person in and the app shows "Choose a new password" (`NewPasswordScreen`) before anything else. Cancel logs them out again.
- Links are handled when the app is closed (opened by the link) and when it is already running. The same link arriving twice is used once.
