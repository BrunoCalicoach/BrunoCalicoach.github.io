-- 9-week challenge: two challenges side by side, free test before buying, invoice requests and activation.
-- Run once in Supabase after challenge.sql: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- Existing members and their training stay as they are and belong to the original challenge.
--
-- How buying works: anyone with an account can do the test of the 3-level challenge and see a preview.
-- They ask for an invoice, Bruno sends it, and after the payment he activates them on the coach page.

begin;

-- ---------- Two challenges ----------
alter table public.challenge_access add column if not exists challenge text not null default 'original'
  check (challenge in ('original', 'levels'));
alter table public.challenge_progress add column if not exists challenge text not null default 'original'
  check (challenge in ('original', 'levels'));
alter table public.challenge_history add column if not exists challenge text not null default 'original'
  check (challenge in ('original', 'levels'));

alter table public.challenge_access drop constraint if exists challenge_access_pkey;
alter table public.challenge_access add constraint challenge_access_pkey primary key (email, challenge);
alter table public.challenge_progress drop constraint if exists challenge_progress_pkey;
alter table public.challenge_progress add constraint challenge_progress_pkey primary key (user_id, challenge);

-- ---------- Price and whether the challenge is for sale ----------
-- Closed until Bruno opens it on the coach page
create table if not exists public.challenge_offers (
  challenge text primary key check (challenge in ('original', 'levels')),
  price_eur numeric(6,2) not null check (price_eur between 1 and 1000),
  is_open boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.challenge_offers (challenge, price_eur) values ('levels', 40) on conflict (challenge) do nothing;

-- ---------- Invoice requests ----------
create table if not exists public.challenge_orders (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  challenge text not null check (challenge in ('original', 'levels')),
  status text not null default 'requested' check (status in ('requested', 'invoiced', 'active', 'cancelled')),
  email text not null,
  full_name text not null check (char_length(btrim(full_name)) between 3 and 120),
  street text not null check (char_length(btrim(street)) between 3 and 160),
  postcode text not null check (char_length(btrim(postcode)) between 2 and 20),
  city text not null check (char_length(btrim(city)) between 2 and 80),
  country text not null check (char_length(btrim(country)) between 2 and 60),
  price_eur numeric(6,2) not null,
  requested_at timestamptz not null default now(),
  invoiced_at timestamptz,
  activated_at timestamptz,
  unique (user_id, challenge)
);

-- ---------- Who may do what ----------
drop policy if exists "Read own challenge progress" on public.challenge_progress;
drop policy if exists "Read own challenge history" on public.challenge_history;
drop function if exists public.save_challenge_progress(jsonb, integer, boolean);
drop function if exists public.has_challenge_access();

create or replace function public.has_challenge_access(p_challenge text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    join public.challenge_access a on a.email = lower(u.email) and a.challenge = p_challenge
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

-- Everything the app asks for when it opens: what this member has and started, what is for sale, their own requests
create or replace function public.my_challenges() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'access', coalesce((select jsonb_agg(a.challenge) from auth.users u
      join public.challenge_access a on a.email = lower(u.email)
      where u.id = auth.uid() and u.email_confirmed_at is not null), '[]'),
    'started', coalesce((select jsonb_agg(p.challenge) from public.challenge_progress p where p.user_id = auth.uid()), '[]'),
    'offers', coalesce((select jsonb_object_agg(o.challenge, jsonb_build_object('price', o.price_eur, 'open', o.is_open))
      from public.challenge_offers o), '{}'),
    'orders', coalesce((select jsonb_object_agg(r.challenge, jsonb_build_object('status', r.status, 'price', r.price_eur,
      'full_name', r.full_name, 'street', r.street, 'postcode', r.postcode, 'city', r.city, 'country', r.country))
      from public.challenge_orders r where r.user_id = auth.uid()), '{}'));
$$;

-- The only way to save. p_base is the revision this device last saw (0 = none).
-- If another device saved in between, nothing is written and the app asks the member which to keep.
-- Without access, only test results of the 3-level challenge can be saved, never training.
create or replace function public.save_challenge_progress(p_state jsonb, p_base integer, p_replace boolean default false, p_challenge text default 'original')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  old public.challenge_progress;
  next_revision integer;
begin
  if uid is null then raise exception 'Not logged in'; end if;
  if not public.has_challenge_access(p_challenge) then
    if p_challenge <> 'levels'
       or coalesce(p_state -> 'logs', '{}') <> '{}'::jsonb
       or coalesce(p_state #> '{draft,daysDone}', '{}') <> '{}'::jsonb
       or coalesce(p_state -> 'cycles', '[]') <> '[]'::jsonb
       or pg_column_size(p_state) > 100000
       or not exists (select 1 from auth.users u where u.id = uid and u.email_confirmed_at is not null) then
      raise exception 'No challenge access';
    end if;
  end if;

  insert into public.challenge_progress (user_id, challenge, state) values (uid, p_challenge, p_state)
    on conflict (user_id, challenge) do nothing;
  if found then return jsonb_build_object('ok', true, 'revision', 1); end if;

  select * into old from public.challenge_progress where user_id = uid and challenge = p_challenge for update;
  if old.revision <> p_base and not p_replace then
    return jsonb_build_object('ok', false, 'revision', old.revision);
  end if;

  if old.revision <> p_base
     or (jsonb_typeof(old.state -> 'results') = 'object' and old.state -> 'results' is distinct from p_state -> 'results') then
    insert into public.challenge_history (user_id, challenge, state, reason)
      values (uid, p_challenge, old.state, case when old.revision <> p_base then 'replaced by another device' else 'new test results' end);
    delete from public.challenge_history h where h.user_id = uid and h.challenge = p_challenge and h.id not in (
      select k.id from public.challenge_history k where k.user_id = uid and k.challenge = p_challenge order by k.id desc limit 10);
  end if;

  update public.challenge_progress set state = p_state, revision = old.revision + 1, updated_at = now()
    where user_id = uid and challenge = p_challenge returning revision into next_revision;
  return jsonb_build_object('ok', true, 'revision', next_revision);
end $$;

-- The member asks for an invoice, or corrects the details until the invoice is sent. The price comes from the offer.
create or replace function public.request_challenge_invoice(p_challenge text, p_name text, p_street text, p_postcode text, p_city text, p_country text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  account auth.users;
  offer public.challenge_offers;
begin
  select * into account from auth.users where id = auth.uid();
  if account.id is null then raise exception 'Not logged in'; end if;
  if account.email_confirmed_at is null then raise exception 'Email not confirmed'; end if;
  if public.has_challenge_access(p_challenge) then raise exception 'Already active'; end if;
  select * into offer from public.challenge_offers where challenge = p_challenge and is_open;
  if offer.challenge is null then raise exception 'Not for sale'; end if;

  insert into public.challenge_orders as o (user_id, challenge, email, full_name, street, postcode, city, country, price_eur)
    values (account.id, p_challenge, lower(account.email), btrim(p_name), btrim(p_street), btrim(p_postcode), btrim(p_city), btrim(p_country), offer.price_eur)
  on conflict (user_id, challenge) do update set
    status = 'requested', email = excluded.email, full_name = excluded.full_name, street = excluded.street,
    postcode = excluded.postcode, city = excluded.city, country = excluded.country,
    -- Someone correcting their address keeps the price they were shown first
    price_eur = case when o.status = 'requested' then o.price_eur else excluded.price_eur end,
    requested_at = case when o.status = 'requested' then o.requested_at else now() end,
    invoiced_at = null, activated_at = null
    where o.status in ('requested', 'cancelled');
  if not found then raise exception 'Invoice already sent'; end if;
end $$;

-- Coach page: moves a request forward or back. Only 'active' opens the challenge, and moving back closes it again.
create or replace function public.coach_set_challenge_order(p_id bigint, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  o public.challenge_orders;
  login text;
begin
  if not public.is_coach() then raise exception 'Only the coach can do this'; end if;
  select * into o from public.challenge_orders where id = p_id for update;
  if o.id is null then raise exception 'This request no longer exists'; end if;
  select lower(email) into login from auth.users where id = o.user_id;

  update public.challenge_orders set status = p_status,
    invoiced_at = case when p_status in ('invoiced', 'active') then coalesce(invoiced_at, now()) end,
    activated_at = case when p_status = 'active' then coalesce(activated_at, now()) end
    where id = p_id;

  if p_status = 'active' then
    insert into public.challenge_access (email, challenge, source) values (login, o.challenge, 'order')
      on conflict (email, challenge) do nothing;
  else
    -- Free access given by hand (source 'tester') stays
    delete from public.challenge_access where email = login and challenge = o.challenge and source = 'order';
  end if;
end $$;

-- ---------- Row level security ----------
alter table public.challenge_offers enable row level security;
alter table public.challenge_orders enable row level security;
revoke all on public.challenge_offers, public.challenge_orders from anon, authenticated;
-- Requests change only through the two functions above
grant select, delete on public.challenge_orders to authenticated;
grant select, insert, update on public.challenge_offers to authenticated;

drop policy if exists "Coach manages challenge offers" on public.challenge_offers;
create policy "Coach manages challenge offers" on public.challenge_offers for all to authenticated
  using (public.is_coach()) with check (public.is_coach());
drop policy if exists "Coach reads challenge orders" on public.challenge_orders;
create policy "Coach reads challenge orders" on public.challenge_orders for select to authenticated using (public.is_coach());
drop policy if exists "Coach deletes challenge orders" on public.challenge_orders;
create policy "Coach deletes challenge orders" on public.challenge_orders for delete to authenticated using (public.is_coach());

create policy "Read own challenge progress" on public.challenge_progress for select to authenticated
  using ((user_id = (select auth.uid()) and (challenge = 'levels' or public.has_challenge_access(challenge))) or public.is_coach());
create policy "Read own challenge history" on public.challenge_history for select to authenticated
  using ((user_id = (select auth.uid()) and public.has_challenge_access(challenge)) or public.is_coach());

revoke execute on function public.has_challenge_access(text), public.my_challenges(),
  public.save_challenge_progress(jsonb, integer, boolean, text),
  public.request_challenge_invoice(text, text, text, text, text, text),
  public.coach_set_challenge_order(bigint, text) from public, anon;
grant execute on function public.has_challenge_access(text), public.my_challenges(),
  public.save_challenge_progress(jsonb, integer, boolean, text),
  public.request_challenge_invoice(text, text, text, text, text, text),
  public.coach_set_challenge_order(bigint, text) to authenticated;

commit;
