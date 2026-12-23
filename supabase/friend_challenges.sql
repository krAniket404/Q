-- Friend challenges and Qoins. Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- A friend sees only "made it" or "missed it". No amounts, no shops. Qoins are earned only; there is no way to buy, send or withdraw them.

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  creator uuid not null default auth.uid(),
  friend uuid,
  creator_name text not null,
  friend_name text,
  window_hours int not null check (window_hours between 3 and 48),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.challenge_results (
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null,
  result text not null check (result in ('made','missed')),
  reported_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

create table if not exists public.qoin_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  delta int not null,
  reason text not null,
  challenge_id uuid references public.challenges(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, challenge_id, reason)
);

alter table public.challenges enable row level security;
alter table public.challenge_results enable row level security;
alter table public.qoin_ledger enable row level security;

-- Read only what is yours. All writes go through the functions below.
drop policy if exists challenges_read on public.challenges;
create policy challenges_read on public.challenges for select to authenticated
  using (auth.uid() = creator or auth.uid() = friend);
drop policy if exists results_read on public.challenge_results;
create policy results_read on public.challenge_results for select to authenticated
  using (exists (select 1 from public.challenges c where c.id = challenge_id and (auth.uid() = c.creator or auth.uid() = c.friend)));
drop policy if exists ledger_read on public.qoin_ledger;
create policy ledger_read on public.qoin_ledger for select to authenticated
  using (auth.uid() = user_id);
revoke insert, update, delete on public.challenges, public.challenge_results, public.qoin_ledger from anon, authenticated;

create or replace function public.create_challenge(p_name text, p_hours int)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_code text; v_try int := 0;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if (select count(*) from challenges where creator = auth.uid() and friend is null and created_at > now() - interval '1 day') >= 5 then
    raise exception 'too many open invites';
  end if;
  loop
    v_code := upper(substr(md5(gen_random_uuid()::text), 1, 6));
    exit when not exists (select 1 from challenges where code = v_code);
    v_try := v_try + 1; if v_try > 20 then raise exception 'try again'; end if;
  end loop;
  insert into challenges(code, creator_name, window_hours) values (v_code, left(trim(p_name), 24), p_hours);
  return v_code;
end $$;

create or replace function public.join_challenge(p_code text, p_name text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare c challenges;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select * into c from challenges where code = upper(trim(p_code)) for update;
  if not found then raise exception 'no such code'; end if;
  if c.creator = auth.uid() then raise exception 'that is your own invite'; end if;
  if c.friend is not null then raise exception 'already taken'; end if;
  if c.created_at < now() - interval '2 days' then raise exception 'invite expired'; end if;
  update challenges set friend = auth.uid(), friend_name = left(trim(p_name), 24),
    starts_at = now(), ends_at = now() + make_interval(hours => c.window_hours) where id = c.id;
  return c.id;
end $$;

create or replace function public.report_result(p_id uuid, p_result text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare c challenges;
begin
  select * into c from challenges where id = p_id;
  if not found or auth.uid() not in (c.creator, c.friend) then raise exception 'not yours'; end if;
  if c.ends_at is null or now() < c.ends_at then raise exception 'not finished yet'; end if;
  if p_result not in ('made','missed') then raise exception 'bad result'; end if;
  insert into challenge_results(challenge_id, user_id, result) values (p_id, auth.uid(), p_result) on conflict do nothing;
end $$;

-- 10 Qoins each when both made it, at most 3 rewarded challenges a week.
create or replace function public.claim_qoins(p_id uuid)
returns int language plpgsql security definer set search_path = public, pg_temp as $$
declare c challenges; v_made int; v_week int;
begin
  select * into c from challenges where id = p_id;
  if not found or auth.uid() not in (c.creator, c.friend) then raise exception 'not yours'; end if;
  select count(*) into v_made from challenge_results where challenge_id = p_id and result = 'made';
  if v_made < 2 then return 0; end if;
  select count(*) into v_week from qoin_ledger where user_id = auth.uid() and reason = 'friend_challenge' and created_at > now() - interval '7 days';
  if v_week >= 3 then return 0; end if;
  insert into qoin_ledger(user_id, delta, reason, challenge_id) values (auth.uid(), 10, 'friend_challenge', p_id) on conflict do nothing;
  return 10;
end $$;

create or replace function public.qoin_balance() returns int language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(delta), 0)::int from qoin_ledger where user_id = auth.uid();
$$;

revoke execute on function public.create_challenge(text,int), public.join_challenge(text,text), public.report_result(uuid,text), public.claim_qoins(uuid), public.qoin_balance() from public, anon;
grant execute on function public.create_challenge(text,int), public.join_challenge(text,text), public.report_result(uuid,text), public.claim_qoins(uuid), public.qoin_balance() to authenticated;
