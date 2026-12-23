-- Lets a signed-in person delete their own account and everything stored for it. Run once in the Supabase dashboard:
-- SQL Editor -> New query -> paste -> Run.
-- It removes: every row in any public table that has a user_id column, the profile, friend challenges made by this person
-- (and so the results attached to them), this person from challenges they joined, and finally the sign-in account itself.

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  t record;
begin
  if uid is null then raise exception 'sign in first'; end if;

  -- Every table with a user_id column (transactions, ml_labels, challenge_results, qoin_ledger, ...).
  for t in
    select c.table_name
    from information_schema.columns c
    join information_schema.tables x on x.table_schema = c.table_schema and x.table_name = c.table_name and x.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'user_id'
  loop
    execute format('delete from public.%I where user_id = $1', t.table_name) using uid;
  end loop;

  -- A challenge this person started goes with them. One they only joined stays for the friend, without them.
  delete from public.challenges where creator = uid;
  update public.challenges set friend = null, friend_name = null where friend = uid;

  delete from public.profiles where id = uid;

  -- The account itself.
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
