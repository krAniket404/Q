# Supabase setup for the alpha (do this once, before friends sign up)

Supabase is now the only account system. Firebase is no longer used for sign-in or data.

## 1. Email confirmation (keep it ON) and make the links work
The app now handles the confirmation and reset-password links itself. Three settings in the dashboard make them arrive and open the app.

**a) Email → Confirm email ON**
Authentication → Sign In / Providers → Email → **Confirm email ON** → Save.

**b) Tell Supabase the app's link is allowed**
Authentication → URL Configuration:
- **Site URL**: `https://q-marketing-website.vercel.app`
- **Redirect URLs** → Add URL → `centiq://login-callback` → Save.
Without this, Supabase ignores the app link and sends people to the Site URL instead, and the link never opens Q.

**c) Use your own email sender (needed, or friends hit "email rate limit exceeded")**
Supabase's built-in sender allows only a few emails per hour for the whole project. Use a Gmail account for the alpha:
1. In that Google account: Security → turn on **2-Step Verification**, then search "**App passwords**", create one called `Q`, and copy the 16 letters.
2. Supabase → Authentication → **Emails → SMTP Settings** → turn on **Enable custom SMTP** and fill in:
   - Sender email: the Gmail address; Sender name: `Q`
   - Host: `smtp.gmail.com`; Port: `465`
   - Username: the full Gmail address; Password: the 16-letter app password
3. Save. (Gmail allows about 500 emails a day, plenty for an alpha. Move to your own domain before a public launch.)

**d) Test it on your phone**
1. Sign up in the app with a real email you can open **on that same phone**.
2. The app shows "Check your email". Open the email and tap the link.
3. Q opens and says "Email confirmed". If the link opens inside the email app's own browser and nothing happens, choose "Open in Chrome" from its menu.
4. Try **Forgot password?** the same way: tap the link, choose a new password, and you are in.
The built-in templates already use the right link, so you do not need to edit them.

## 2. Start clean
- **Authentication → Users**: select all, delete.
- **Table Editor**: empty `transactions`, `ml_labels`, `profiles`, `user_models`.

## 3. Make each account see only its own rows
Dashboard → **SQL Editor** → paste and run. This matters: the app's Supabase key is public, so these rules are the only thing keeping one person's data away from another.

```sql
alter table public.transactions enable row level security;
alter table public.ml_labels    enable row level security;
alter table public.user_models  enable row level security;
alter table public.profiles     enable row level security;

create policy "own rows" on public.transactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows" on public.ml_labels    for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own rows" on public.user_models  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own row"  on public.profiles     for all using (auth.uid() = id)      with check (auth.uid() = id);
```
If it answers `operator does not exist: uuid = text`, the column is text: change `auth.uid()` to `auth.uid()::text` in that line only.

## 4. Check it worked
Create an account in the app, then **Authentication → Users** shows it. Try signing up again with the same email: the app must say "An account with this email already exists".
