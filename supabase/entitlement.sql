-- Makes the server, not the phone, the owner of who has Q Pro. Run once in the Supabase dashboard:
-- SQL Editor -> New query -> paste -> Run.
--
-- Before this, the app itself wrote subscription_status = 'active' for everybody. After this:
--  * a new account starts as 'trialing' with a 7-day trial,
--  * the phone can read its status but can never change it (only you, in the dashboard, or a payment webhook later),
--  * people who are already 'active' stay 'active'.

alter table public.profiles add column if not exists subscription_status text;
alter table public.profiles add column if not exists trial_end_date timestamptz;

alter table public.profiles alter column subscription_status set default 'trialing';
alter table public.profiles alter column trial_end_date set default (now() + interval '7 days');

update public.profiles set subscription_status = 'trialing' where subscription_status is null;
update public.profiles set trial_end_date = now() + interval '7 days' where subscription_status = 'trialing' and trial_end_date is null;

-- The phone may write only the columns it needs. (Revoking one column is not enough while the whole table is granted.)
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, mode) on public.profiles to authenticated;
grant update (mode) on public.profiles to authenticated;
