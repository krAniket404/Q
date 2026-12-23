-- Crash reports and a remote kill switch. Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

-- 1. Remote switches. A row with enabled = false turns that feature off in every installed app, without a new release.
--    No row means "on". The app can read this table and never change it. Change a switch in Table Editor -> app_flags.
create table if not exists public.app_flags (
  key text primary key,
  enabled boolean not null default true,
  message text,
  updated_at timestamptz not null default now()
);
alter table public.app_flags enable row level security;
drop policy if exists flags_read on public.app_flags;
create policy flags_read on public.app_flags for select to anon, authenticated using (true);
revoke insert, update, delete on public.app_flags from anon, authenticated;

insert into public.app_flags (key, enabled, message) values
  ('friend_challenge', true, 'Friend challenges are paused for a moment.'),
  ('ai_coach', true, 'The coach is paused for a moment.'),
  ('cloud_sync', true, null)
on conflict (key) do nothing;

-- 2. Crash reports: what failed, which app version, which phone. Never messages, amounts or merchants.
--    The app can write through log_app_error() only, a few per hour, and can never read them back. You read them in Table Editor.
create table if not exists public.app_errors (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid,
  app_version text,
  platform text,
  message text not null,
  stack text,
  context text
);
alter table public.app_errors enable row level security;
revoke all on public.app_errors from anon, authenticated;

create or replace function public.log_app_error(p_message text, p_stack text, p_version text, p_platform text, p_context text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then return; end if;
  if (select count(*) from app_errors where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 20 then return; end if;
  insert into app_errors (user_id, app_version, platform, message, stack, context)
  values (auth.uid(), left(p_version, 20), left(p_platform, 20), left(coalesce(p_message, ''), 500), left(p_stack, 4000), left(p_context, 100));
end;
$$;
revoke all on function public.log_app_error(text, text, text, text, text) from public, anon;
grant execute on function public.log_app_error(text, text, text, text, text) to authenticated;
