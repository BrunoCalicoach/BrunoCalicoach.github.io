-- 9-week challenge: member access and saved progress.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- Needs supabase/coaching.sql (it uses is_coach()). It does not touch the coaching tables,
-- and it replaces the old 12-week example in supabase/schema.sql.
--
-- To let someone in, by the email they will log in with (before or after they create the account):
--   insert into public.challenge_access (email, source) values ('name@example.com', 'tester');

-- Who may use the challenge. Members can never write here: only the coach, and later the payment service.
create table if not exists public.challenge_access (
  email text primary key check (email = lower(btrim(email)) and email like '%_@_%'),
  source text not null default 'tester' check (char_length(source) <= 40),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

-- One row per member: everything the app needs to continue on any device.
-- revision goes up by 1 with every save, so an old device cannot overwrite newer training.
create table if not exists public.challenge_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object' and pg_column_size(state) < 400000),
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);

-- Copies kept when a plan is started again or one device's version replaces another's (last 10 per member)
create table if not exists public.challenge_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  state jsonb not null,
  reason text not null,
  saved_at timestamptz not null default now()
);
create index if not exists challenge_history_user on public.challenge_history (user_id, id desc);

-- True when the logged-in member's confirmed email is on the access list
create or replace function public.has_challenge_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    join public.challenge_access a on a.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

-- The only way to save. p_base is the revision this device last saw (0 = none).
-- If another device saved in between, nothing is written and the app asks the member which to keep.
create or replace function public.save_challenge_progress(p_state jsonb, p_base integer, p_replace boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  old public.challenge_progress;
  next_revision integer;
begin
  if uid is null then raise exception 'Not logged in'; end if;
  if not public.has_challenge_access() then raise exception 'No challenge access'; end if;

  insert into public.challenge_progress (user_id, state) values (uid, p_state)
    on conflict (user_id) do nothing;
  if found then return jsonb_build_object('ok', true, 'revision', 1); end if;

  select * into old from public.challenge_progress where user_id = uid for update;
  if old.revision <> p_base and not p_replace then
    return jsonb_build_object('ok', false, 'revision', old.revision);
  end if;

  if old.revision <> p_base
     or (jsonb_typeof(old.state -> 'results') = 'object' and old.state -> 'results' is distinct from p_state -> 'results') then
    insert into public.challenge_history (user_id, state, reason)
      values (uid, old.state, case when old.revision <> p_base then 'replaced by another device' else 'new test results' end);
    delete from public.challenge_history h where h.user_id = uid and h.id not in (
      select k.id from public.challenge_history k where k.user_id = uid order by k.id desc limit 10);
  end if;

  update public.challenge_progress set state = p_state, revision = old.revision + 1, updated_at = now()
    where user_id = uid returning revision into next_revision;
  return jsonb_build_object('ok', true, 'revision', next_revision);
end $$;

alter table public.challenge_access enable row level security;
alter table public.challenge_progress enable row level security;
alter table public.challenge_history enable row level security;

revoke all on public.challenge_access, public.challenge_progress, public.challenge_history from anon, authenticated;
grant select, insert, update, delete on public.challenge_access to authenticated;
grant select on public.challenge_progress, public.challenge_history to authenticated;

revoke execute on function public.has_challenge_access(), public.save_challenge_progress(jsonb, integer, boolean) from public, anon;
grant execute on function public.has_challenge_access(), public.save_challenge_progress(jsonb, integer, boolean) to authenticated;

drop policy if exists "Coach manages challenge access" on public.challenge_access;
create policy "Coach manages challenge access" on public.challenge_access for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

drop policy if exists "Read own challenge progress" on public.challenge_progress;
create policy "Read own challenge progress" on public.challenge_progress for select to authenticated
  using ((user_id = (select auth.uid()) and public.has_challenge_access()) or public.is_coach());

drop policy if exists "Read own challenge history" on public.challenge_history;
create policy "Read own challenge history" on public.challenge_history for select to authenticated
  using ((user_id = (select auth.uid()) and public.has_challenge_access()) or public.is_coach());
