-- =====================================================================
-- MateIQ · migration 0001 · profiles, statistics, username rules, RLS
-- Run once in Supabase → SQL Editor. Safe to re-run.
-- =====================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Username rules (shared by sign-up checks and the auth trigger)
--   3–20 characters, letters / digits / underscore, case-insensitive unique,
--   "guest…" and a few system names are reserved.
-- ---------------------------------------------------------------------
create or replace function public.username_problem(name text)
returns text
language plpgsql stable security definer set search_path = ''
as $$
begin
  if name is null or name = '' then return 'Choose a username'; end if;
  if char_length(name) < 3 then return 'Username must be at least 3 characters'; end if;
  if char_length(name) > 20 then return 'Username must be at most 20 characters'; end if;
  if name !~ '^[A-Za-z0-9_]+$' then return 'Use only letters, numbers and underscores'; end if;
  if lower(name) ~ '^(guest|admin|administrator|mateiq|stockfish|system|moderator|support|root)' then
    return 'That username is reserved';
  end if;
  if exists (select 1 from public.profiles where lower(username) = lower(name)) then
    return 'That username is already taken';
  end if;
  return null;
end $$;

-- Public check used by the sign-up form ("ok" or a reason).
create or replace function public.check_username(name text)
returns text
language sql stable security definer set search_path = ''
as $$ select coalesce(public.username_problem(name), 'ok') $$;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null,
  kind        text not null check (kind in ('email', 'username', 'guest')),
  avatar      text not null default '🙂' check (char_length(avatar) <= 16),
  country     text not null default '' check (country ~ '^([A-Z]{2})?$'),
  bio         text not null default '' check (char_length(bio) <= 200),
  created_at  timestamptz not null default now(),
  last_seen   timestamptz not null default now()
);
create unique index if not exists profiles_username_lower_idx on public.profiles (lower(username));

create table if not exists public.player_stats (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  games       integer not null default 0 check (games >= 0),
  wins        integer not null default 0 check (wins >= 0),
  losses      integer not null default 0 check (losses >= 0),
  draws       integer not null default 0 check (draws >= 0),
  rating      integer not null default 1200,
  win_rate    numeric(5,1) generated always as
                (case when games > 0 then round(100.0 * wins / games, 1) else 0 end) stored,
  updated_at  timestamptz not null default now()
);

-- One-time tickets that allow the auth-username Edge Function (and nothing else)
-- to create an account on the reserved internal email domain.
create table if not exists private.username_signups (
  email       text primary key,
  username    text not null,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Row Level Security
--   * any signed-in user (including guests) may read public profiles/stats
--   * a user may update only avatar/country/bio of their own profile
--   * nobody may insert/delete/update stats from the client
-- ---------------------------------------------------------------------
alter table public.profiles     enable row level security;
alter table public.player_stats enable row level security;

revoke all on public.profiles, public.player_stats from anon, authenticated;
grant select on public.profiles, public.player_stats to authenticated;
grant update (avatar, country, bio) on public.profiles to authenticated;

drop policy if exists "profiles are readable by signed-in users" on public.profiles;
create policy "profiles are readable by signed-in users" on public.profiles
  for select to authenticated using (true);

drop policy if exists "users update their own profile" on public.profiles;
create policy "users update their own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "stats are readable by signed-in users" on public.player_stats;
create policy "stats are readable by signed-in users" on public.player_stats
  for select to authenticated using (true);

-- ---------------------------------------------------------------------
-- New auth user → profile + stats
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  k text;
  uname text;
  prob text;
  tries int := 0;
begin
  if coalesce(new.is_anonymous, false) then
    k := 'guest';
    loop
      uname := 'Guest_' || substr(md5(gen_random_uuid()::text), 1, 6);
      exit when not exists (select 1 from public.profiles where lower(username) = lower(uname));
      tries := tries + 1;
      if tries > 20 then raise exception 'Could not allocate a guest name'; end if;
    end loop;

  elsif lower(new.email) like '%@users.mateiq.invalid' then
    -- username-only account: only valid with a fresh ticket from the Edge Function
    delete from private.username_signups t
      where t.email = lower(new.email) and t.created_at > now() - interval '10 minutes'
      returning t.username into uname;
    if uname is null then
      raise exception 'This email address is reserved' using errcode = '42501';
    end if;
    k := 'username';

  else
    k := 'email';
    uname := new.raw_user_meta_data ->> 'username';
  end if;

  if k <> 'guest' then
    prob := public.username_problem(uname);
    if prob is not null then
      raise exception 'USERNAME: %', prob using errcode = '23505';
    end if;
  end if;

  insert into public.profiles (id, username, kind) values (new.id, uname, k);
  insert into public.player_stats (user_id) values (new.id);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Nobody may move an existing account onto the reserved internal domain.
create or replace function public.guard_reserved_email()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (new.email is distinct from old.email and lower(coalesce(new.email, '')) like '%@users.mateiq.invalid')
     or (new.email_change is distinct from old.email_change and lower(coalesce(new.email_change, '')) like '%@users.mateiq.invalid') then
    raise exception 'This email address is reserved' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists guard_reserved_email on auth.users;
create trigger guard_reserved_email
  before update of email, email_change on auth.users
  for each row execute function public.guard_reserved_email();

-- ---------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------
-- Called by the auth-username Edge Function only (service role).
create or replace function public.issue_username_ticket(name text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  prob text := public.username_problem(name);
  em text := lower(name) || '@users.mateiq.invalid';
begin
  if prob is not null then return prob; end if;
  delete from private.username_signups where created_at < now() - interval '10 minutes';
  insert into private.username_signups (email, username) values (em, name)
    on conflict (email) do update set username = excluded.username, created_at = now();
  return 'ok';
end $$;

-- Marks the caller as online.
create or replace function public.touch_presence()
returns void
language sql security definer set search_path = ''
as $$ update public.profiles set last_seen = now() where id = (select auth.uid()) $$;

-- Lock down function execution (Supabase grants EXECUTE to anon/authenticated by default).
revoke execute on function public.username_problem(text)       from public, anon, authenticated;
revoke execute on function public.handle_new_user()            from public, anon, authenticated;
revoke execute on function public.guard_reserved_email()       from public, anon, authenticated;
revoke execute on function public.issue_username_ticket(text)  from public, anon, authenticated;
revoke execute on function public.check_username(text)         from public;
revoke execute on function public.touch_presence()             from public, anon;
grant  execute on function public.check_username(text)         to anon, authenticated;
grant  execute on function public.touch_presence()             to authenticated;
grant  execute on function public.issue_username_ticket(text)  to service_role;
