-- =====================================================================
-- MateIQ · migration 0011 · staff permissions, moderation and platform settings
--
--   Roles (public.staff_roles) hold a list of permissions; every staff member can also get
--   permissions added or removed individually (public.staff_overrides). The owner role has every
--   permission ('*'). Rank decides who may act on whom: nobody can act on someone of the same or a
--   higher rank, and nobody can hand out a permission or a role they don't have themselves.
--
--   Staff actions run in the Edge Function "admin-action", which checks the permission again on
--   the server, requires a reason for serious actions, rate-limits staff and writes public.admin_log.
--   Rules that must always hold (mutes, bans, chat settings, word filter, reports) are enforced
--   here in the database as well.
--
-- Run once in Supabase → SQL Editor (after 0010). Safe to re-run.
--
-- Make yourself the owner (replace YourName with your MateIQ username):
--   update public.profiles set role = 'owner' where lower(username) = lower('YourName');
-- =====================================================================

-- ---------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------
create table if not exists public.staff_roles (
  name     text primary key check (name ~ '^[a-z][a-z0-9_]{1,23}$'),
  label    text not null check (char_length(label) between 1 and 24),
  rank     int  not null check (rank between 1 and 100),
  perms    text[] not null default '{}',
  color    text not null default '#2f7fd6' check (color ~ '^#[0-9a-fA-F]{6}$'),
  builtin  boolean not null default false
);
insert into public.staff_roles (name, label, rank, perms, color, builtin) values
 ('owner', 'Owner', 100, '{*}', '#c2368f', true),
 ('helper', 'Helper', 50, '{users.view,ban.temp,ban.lift,match.view,match.spectators,match.remove_player,match.cancel,chat.delete,chat.bulk_delete,chat.mute,chat.lock,reports.view,reports.handle,notes.write,warn.issue,analytics.view}', '#2f7fd6', true),
 ('moderator', 'Moderator', 20, '{users.view,match.view,match.spectators,chat.delete,chat.mute,reports.view,warn.issue,notes.write}', '#2a9d68', true)
on conflict (name) do nothing;

alter table public.staff_roles enable row level security;
revoke all on public.staff_roles from anon, authenticated;
grant select on public.staff_roles to anon, authenticated;            -- labels/colours are shown as badges
grant all on public.staff_roles to service_role;
drop policy if exists "roles are public" on public.staff_roles;
create policy "roles are public" on public.staff_roles for select using (true);

-- profiles.role now points at a role (0009 used 'dev'/'helper')
alter table public.profiles add column if not exists role text;
alter table public.chat_messages add column if not exists sender_role text;
alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles set role = 'owner' where role = 'dev';
update public.profiles set role = null where role is not null and role not in (select name from public.staff_roles);
alter table public.profiles drop constraint if exists profiles_role_fkey;
alter table public.profiles add constraint profiles_role_fkey foreign key (role) references public.staff_roles (name) on update cascade on delete set null;

-- per-person changes on top of the role
create table if not exists public.staff_overrides (
  user_id      uuid primary key references public.profiles (id) on delete cascade,
  perm_add     text[] not null default '{}',
  perm_remove  text[] not null default '{}',
  suspended    boolean not null default false,          -- all staff powers switched off at once
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Sanctions (one row per player who has ever been sanctioned)
-- ---------------------------------------------------------------------
create table if not exists public.user_sanctions (
  user_id             uuid primary key references public.profiles (id) on delete cascade,
  banned_until        timestamptz,          -- 'infinity' = permanent
  ban_reason          text,
  chat_muted_until    timestamptz,          -- 'infinity' = permanent chat ban
  mute_reason         text,
  play_blocked_until  timestamptz,          -- no new online games
  play_reason         text,
  updated_at          timestamptz not null default now()
);
-- move 0009's chat mutes over
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'chat_muted_until') then
    insert into public.user_sanctions (user_id, chat_muted_until)
      select id, chat_muted_until from public.profiles where chat_muted_until > now()
      on conflict (user_id) do update set chat_muted_until = excluded.chat_muted_until;
    alter table public.profiles drop column chat_muted_until;
  end if;
end $$;
drop function if exists public.staff_delete_message(bigint);
drop function if exists public.staff_mute(uuid, int);
drop function if exists public.staff_set_role(uuid, text);

-- ---------------------------------------------------------------------
-- Permission helpers
-- ---------------------------------------------------------------------
create or replace function private.staff_rank(uid uuid)
returns int
language sql stable security definer set search_path = ''
as $$
  select coalesce((select r.rank from public.profiles p join public.staff_roles r on r.name = p.role
                    where p.id = uid and not coalesce((select o.suspended from public.staff_overrides o where o.user_id = uid), false)), 0)
$$;

create or replace function private.has_perm(uid uuid, perm text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select case
      when coalesce(o.suspended, false) then false
      when '*' = any(r.perms) then true
      when perm = any(coalesce(o.perm_remove, '{}')) then false
      else perm = any(r.perms) or perm = any(coalesce(o.perm_add, '{}'))
    end
    from public.profiles p join public.staff_roles r on r.name = p.role
    left join public.staff_overrides o on o.user_id = p.id
    where p.id = uid), false)
$$;
revoke execute on function private.staff_rank(uuid) from public, anon, authenticated;
revoke execute on function private.has_perm(uuid, text) from public, anon, authenticated;

-- "may I do this?" — only ever about the signed-in user; used by the row-level security policies
create or replace function public.i_can(perm text)
returns boolean
language sql stable security definer set search_path = ''
as $$ select private.has_perm(auth.uid(), perm) $$;
revoke execute on function public.i_can(text) from public, anon;
grant execute on function public.i_can(text) to authenticated;

-- What a staff member can do (for the website and the Edge Function).
create or replace function public.staff_info(p_user uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'role', p.role, 'label', r.label, 'color', r.color, 'rank', private.staff_rank(p.id),
    'suspended', coalesce(o.suspended, false), 'owner', coalesce('*' = any(r.perms), false),
    'perms', case when coalesce(o.suspended, false) or r.name is null then '[]'::jsonb
                  else to_jsonb(array(select distinct x from unnest(r.perms || coalesce(o.perm_add, '{}')) x
                                      where '*' = any(r.perms) or not x = any(coalesce(o.perm_remove, '{}')))) end,
    'perm_add', to_jsonb(coalesce(o.perm_add, '{}')), 'perm_remove', to_jsonb(coalesce(o.perm_remove, '{}')))
  from public.profiles p left join public.staff_roles r on r.name = p.role
  left join public.staff_overrides o on o.user_id = p.id
  where p.id = p_user
$$;
create or replace function public.my_staff()
returns jsonb
language sql stable security definer set search_path = ''
as $$ select public.staff_info(auth.uid()) $$;
revoke execute on function public.staff_info(uuid) from public, anon, authenticated;
grant execute on function public.staff_info(uuid) to service_role;
revoke execute on function public.my_staff() from public, anon;
grant execute on function public.my_staff() to authenticated;

alter table public.staff_overrides enable row level security;
revoke all on public.staff_overrides from anon, authenticated;
grant select on public.staff_overrides to authenticated;
grant all on public.staff_overrides to service_role;
drop policy if exists "own overrides or staff managers" on public.staff_overrides;
create policy "own overrides or staff managers" on public.staff_overrides for select to authenticated
  using (user_id = (select auth.uid()) or (select public.i_can('staff.manage')));

alter table public.user_sanctions enable row level security;
revoke all on public.user_sanctions from anon, authenticated;
grant select on public.user_sanctions to authenticated;
grant all on public.user_sanctions to service_role;
drop policy if exists "own sanctions or staff" on public.user_sanctions;
create policy "own sanctions or staff" on public.user_sanctions for select to authenticated
  using (user_id = (select auth.uid()) or (select public.i_can('users.view')));

-- ---------------------------------------------------------------------
-- Platform settings (readable by everyone, even before logging in)
-- ---------------------------------------------------------------------
create table if not exists public.app_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid
);
insert into public.app_settings (key, value) values
 ('maintenance',  '{"on": false, "msg": "MateIQ is being updated. Please come back in a few minutes."}'),
 ('features',     '{"online": true, "creatures": true, "chess960": true, "four_player": false}'),
 ('announcement', '{"text": "", "level": "info", "id": 0}'),
 ('featured',     '{"mode": "", "text": ""}'),
 ('defaults',     '{"tc": "600,0"}'),
 ('rating',       '{"k_new": 40, "k": 20, "new_games": 10}'),
 ('chat',         '{"enabled": true, "locked_until": null, "lock_reason": "", "cooldown_s": 0, "per10s": 5, "max_len": 300}')
on conflict (key) do nothing;
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to anon, authenticated;
grant all on public.app_settings to service_role;
drop policy if exists "settings are public" on public.app_settings;
create policy "settings are public" on public.app_settings for select using (true);

create or replace function private.setting(k text)
returns jsonb
language sql stable security definer set search_path = ''
as $$ select coalesce((select value from public.app_settings where key = k), '{}'::jsonb) $$;
revoke execute on function private.setting(text) from public, anon, authenticated;

-- banned words (only staff with chat.settings can see the list)
create table if not exists public.chat_filter (
  word  text primary key check (word ~ '^[a-z0-9][a-z0-9 _''-]{1,39}$')
);
alter table public.chat_filter enable row level security;
revoke all on public.chat_filter from anon, authenticated;
grant select on public.chat_filter to authenticated;
grant all on public.chat_filter to service_role;
drop policy if exists "filter for chat managers" on public.chat_filter;
create policy "filter for chat managers" on public.chat_filter for select to authenticated
  using ((select public.i_can('chat.settings')));

-- ---------------------------------------------------------------------
-- Reports, notes, notices, audit log, spectator removals
-- ---------------------------------------------------------------------
create table if not exists public.reports (
  id            bigint generated always as identity primary key,
  reporter_id   uuid references public.profiles (id) on delete set null,
  reporter_name text,
  target_id     uuid references public.profiles (id) on delete set null,
  target_name   text,
  game_id       uuid references public.games (id) on delete set null,
  message_id    bigint,
  message_body  text,
  kind          text not null check (kind in ('chat', 'cheating', 'behaviour', 'username', 'bug', 'other')),
  details       text not null default '' check (char_length(details) <= 500),
  status        text not null default 'open' check (status in ('open', 'escalated', 'closed')),
  handled_by    uuid,
  resolution    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists reports_status_idx on public.reports (status, created_at desc);
create index if not exists reports_target_idx on public.reports (target_id, created_at desc);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant select on public.reports to authenticated;
grant insert (target_id, game_id, message_id, kind, details) on public.reports to authenticated;
grant all on public.reports to service_role;
drop policy if exists "staff read reports" on public.reports;
create policy "staff read reports" on public.reports for select to authenticated
  using ((select public.i_can('reports.view')));
drop policy if exists "anyone signed in can report" on public.reports;
create policy "anyone signed in can report" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));

create or replace function public.reports_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Please log in to report' using errcode = '42501'; end if;
  if (select count(*) from public.reports where reporter_id = me and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'You’ve sent a lot of reports — please wait a while' using errcode = '54000';
  end if;
  new.reporter_id := me;
  new.reporter_name := (select username from public.profiles where id = me);
  new.target_name := (select username from public.profiles where id = new.target_id);
  new.details := btrim(regexp_replace(coalesce(new.details, ''), '[[:cntrl:]]+', ' ', 'g'));
  new.status := 'open'; new.handled_by := null; new.resolution := null; new.created_at := now(); new.updated_at := now();
  if new.message_id is not null then      -- keep a copy: the message may be deleted later
    select body, sender_id, sender_name into new.message_body, new.target_id, new.target_name
      from public.chat_messages where id = new.message_id
       and (game_id is null or exists (select 1 from public.games g where g.id = game_id and me in (g.white_id, g.black_id)));
    if new.message_body is null then raise exception 'That message can’t be reported' using errcode = '22023'; end if;
  end if;
  if new.game_id is not null and not exists (select 1 from public.games g where g.id = new.game_id) then new.game_id := null; end if;
  if new.target_id = me then raise exception 'You can’t report yourself' using errcode = '22023'; end if;
  return new;
end $$;
revoke execute on function public.reports_before_insert() from public, anon, authenticated;
drop trigger if exists reports_before_insert on public.reports;
create trigger reports_before_insert before insert on public.reports for each row execute function public.reports_before_insert();

create table if not exists public.mod_notes (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  author_id   uuid,
  author_name text,
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now()
);
create index if not exists mod_notes_user_idx on public.mod_notes (user_id, created_at desc);
alter table public.mod_notes enable row level security;
revoke all on public.mod_notes from anon, authenticated;
grant select on public.mod_notes to authenticated;
grant all on public.mod_notes to service_role;
drop policy if exists "staff read notes" on public.mod_notes;
create policy "staff read notes" on public.mod_notes for select to authenticated
  using ((select public.i_can('users.view')));

-- messages from staff to one player (warnings, explanations, forced logout signal)
create table if not exists public.user_notices (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('warning', 'notice', 'sanction', 'logout', 'kick')),
  body        text not null,
  game_id     uuid,
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);
create index if not exists user_notices_user_idx on public.user_notices (user_id, created_at desc);
alter table public.user_notices enable row level security;
revoke all on public.user_notices from anon, authenticated;
grant select on public.user_notices to authenticated;
grant update (read_at) on public.user_notices to authenticated;
grant all on public.user_notices to service_role;
drop policy if exists "own notices" on public.user_notices;
create policy "own notices" on public.user_notices for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "mark own notices read" on public.user_notices;
create policy "mark own notices read" on public.user_notices for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table if not exists public.admin_log (
  id           bigint generated always as identity primary key,
  actor_id     uuid,
  actor_name   text,
  action       text not null,
  target_id    uuid,
  target_name  text,
  game_id      uuid,
  reason       text,
  detail       jsonb,
  outcome      text not null default 'ok',
  created_at   timestamptz not null default now()
);
create index if not exists admin_log_time_idx  on public.admin_log (created_at desc);
create index if not exists admin_log_actor_idx on public.admin_log (actor_id, created_at desc);
create index if not exists admin_log_target_idx on public.admin_log (target_id, created_at desc);
alter table public.admin_log enable row level security;
revoke all on public.admin_log from anon, authenticated;
grant select on public.admin_log to authenticated;
grant all on public.admin_log to service_role;
drop policy if exists "own actions or auditors" on public.admin_log;
create policy "own actions or auditors" on public.admin_log for select to authenticated
  using (actor_id = (select auth.uid()) or (select public.i_can('audit.view_all')));
-- carry over 0009's log
do $$
begin
  if to_regclass('private.staff_log') is not null then
    insert into public.admin_log (actor_id, action, target_id, detail, created_at)
      select actor, action, target, jsonb_build_object('detail', detail), at from private.staff_log;
    drop table private.staff_log;
  end if;
end $$;

create table if not exists public.spectate_bans (
  game_id  uuid not null references public.games (id) on delete cascade,
  user_id  uuid not null references public.profiles (id) on delete cascade,
  primary key (game_id, user_id)
);
alter table public.spectate_bans enable row level security;
revoke all on public.spectate_bans from anon, authenticated;
grant all on public.spectate_bans to service_role;
grant select on public.spectate_bans to authenticated;      -- needed by the games policy below; you only see your own rows
drop policy if exists "own spectate bans" on public.spectate_bans;
create policy "own spectate bans" on public.spectate_bans for select to authenticated using (user_id = (select auth.uid()));

-- spectating (0007) now skips games you were removed from
drop policy if exists "signed-in players watch live games" on public.games;
create policy "signed-in players watch live games" on public.games
  for select to authenticated
  using ((status = 'active' or (status = 'finished' and ended_at > now() - interval '1 hour'))
         and not exists (select 1 from public.spectate_bans b where b.game_id = games.id and b.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------
-- Chat: settings, lock, mutes, bans and the word filter are enforced here
-- ---------------------------------------------------------------------
create or replace function public.chat_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p  record;
  s  public.user_sanctions%rowtype;
  c  jsonb := private.setting('chat');
  staff boolean;
  w  text;
begin
  -- announcements posted by the server (Edge Function, service role)
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role' then
    new.created_at := now(); return new;
  end if;
  if me is null then raise exception 'Please log in to chat' using errcode = '42501'; end if;
  select username, kind, role into p from public.profiles where id = me;
  if not found then raise exception 'Profile not found' using errcode = '42501'; end if;
  staff := private.has_perm(me, 'chat.delete');
  select * into s from public.user_sanctions where user_id = me;
  if s.banned_until is not null and s.banned_until > now() then raise exception 'Your account is suspended' using errcode = '42501'; end if;
  if s.chat_muted_until is not null and s.chat_muted_until > now() then
    if s.chat_muted_until = 'infinity' then raise exception 'You’re banned from chat' using errcode = '42501'; end if;
    raise exception 'You’re muted in chat until % (UTC)', to_char(s.chat_muted_until at time zone 'UTC', 'DD Mon HH24:MI') using errcode = '42501';
  end if;
  if not staff and coalesce((c ->> 'enabled')::boolean, true) = false then
    raise exception 'Chat is turned off right now' using errcode = '42501';
  end if;
  if new.game_id is null and not staff and (c ->> 'locked_until') is not null and (c ->> 'locked_until')::timestamptz > now() then
    raise exception 'The live chat is locked for now%', coalesce(nullif(': ' || (c ->> 'lock_reason'), ': '), '') using errcode = '42501';
  end if;
  if new.game_id is null and p.kind = 'guest' then
    raise exception 'Create an account to post in the live chat' using errcode = '42501';
  end if;
  new.sender_id   := me;
  new.sender_name := p.username;
  new.sender_kind := p.kind;
  new.sender_role := p.role;
  new.created_at  := now();
  new.body := btrim(regexp_replace(coalesce(new.body, ''), '[[:cntrl:]]+', ' ', 'g'));
  if new.body = '' then raise exception 'Message is empty' using errcode = '22023'; end if;
  if char_length(new.body) > least(300, greatest(20, coalesce((c ->> 'max_len')::int, 300))) then
    raise exception 'Messages can be at most % characters', least(300, greatest(20, coalesce((c ->> 'max_len')::int, 300))) using errcode = '22023';
  end if;
  if not staff then
    if (select count(*) from public.chat_messages m where m.sender_id = me and m.created_at > now() - interval '10 seconds')
       >= greatest(1, coalesce((c ->> 'per10s')::int, 5)) then
      raise exception 'You''re sending messages too fast — wait a few seconds' using errcode = '54000';
    end if;
    if coalesce((c ->> 'cooldown_s')::int, 0) > 0 and exists (select 1 from public.chat_messages m where m.sender_id = me
         and m.created_at > now() - make_interval(secs => (c ->> 'cooldown_s')::int)) then
      raise exception 'Slow mode is on: one message every % seconds', (c ->> 'cooldown_s') using errcode = '54000';
    end if;
  end if;
  -- banned words (whole words, any case) are replaced with asterisks; GIF links are left alone
  if new.body !~ '^gif:' then
    for w in select word from public.chat_filter loop
      new.body := regexp_replace(new.body, '\m' || w || '\M', repeat('*', char_length(w)), 'gi');
    end loop;
  end if;
  return new;
end $$;
revoke execute on function public.chat_before_insert() from public, anon, authenticated;

-- games can now end by a staff decision (shown as "decided by MateIQ staff")
alter table public.games drop constraint if exists games_reason_check;
alter table public.games add constraint games_reason_check check (reason in ('checkmate', 'resign', 'timeout', 'stalemate',
  'agreement', 'repetition', 'insufficient', 'fifty', 'abandoned', 'aborted', 'cancelled', 'staff'));

-- ---------------------------------------------------------------------
-- Ratings follow the settings ('rating': k_new, k, new_games)
-- ---------------------------------------------------------------------
create or replace function public.games_on_finish()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  wk text; bk text; wr int; br int; wg int; bg int; ws numeric; e numeric;
  rs jsonb := private.setting('rating');
  kn int := least(100, greatest(1, coalesce((rs ->> 'k_new')::int, 40)));
  k  int := least(100, greatest(1, coalesce((rs ->> 'k')::int, 20)));
  ng int := least(100, greatest(0, coalesce((rs ->> 'new_games')::int, 10)));
begin
  new.updated_at := now();
  if new.status <> 'finished' or old.status = 'finished' or new.result is null then return new; end if;
  new.ended_at := coalesce(new.ended_at, now());
  select kind into wk from public.profiles where id = new.white_id;
  select kind into bk from public.profiles where id = new.black_id;
  ws := case new.result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
  new.rated := coalesce(wk, 'guest') <> 'guest' and coalesce(bk, 'guest') <> 'guest' and new.creature is null;
  if new.rated then
    select rating, games into wr, wg from public.player_stats where user_id = new.white_id;
    select rating, games into br, bg from public.player_stats where user_id = new.black_id;
    e := 1 / (1 + power(10, (br - wr) / 400.0));
    new.white_rating := wr;  new.black_rating := br;
    new.white_delta := round((case when wg < ng then kn else k end) * (ws - e));
    new.black_delta := round((case when bg < ng then kn else k end) * (e - ws));
  end if;
  if coalesce(wk, 'guest') <> 'guest' then
    update public.player_stats set games = games + 1, wins = wins + (ws = 1)::int, losses = losses + (ws = 0)::int,
      draws = draws + (ws = 0.5)::int, rating = greatest(100, rating + coalesce(new.white_delta, 0)), updated_at = now()
    where user_id = new.white_id;
  end if;
  if coalesce(bk, 'guest') <> 'guest' then
    update public.player_stats set games = games + 1, wins = wins + (ws = 0)::int, losses = losses + (ws = 1)::int,
      draws = draws + (ws = 0.5)::int, rating = greatest(100, rating + coalesce(new.black_delta, 0)), updated_at = now()
    where user_id = new.black_id;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Server-only helpers for the admin-action Edge Function
-- ---------------------------------------------------------------------
-- search by email (only the Edge Function can call this; it checks users.view_private first)
create or replace function public.admin_find_users(p_q text)
returns table (id uuid, email text, last_sign_in_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select u.id, u.email::text, u.last_sign_in_at, u.created_at from auth.users u
   where u.email ilike '%' || p_q || '%' and u.email not like '%@users.mateiq.invalid' limit 25
$$;
create or replace function public.admin_user_auth(p_user uuid)
returns table (email text, last_sign_in_at timestamptz, created_at timestamptz, is_anonymous boolean)
language sql stable security definer set search_path = ''
as $$ select u.email::text, u.last_sign_in_at, u.created_at, u.is_anonymous from auth.users u where u.id = p_user $$;
-- end every session of a player (their refresh tokens stop working at once)
create or replace function public.admin_kill_sessions(p_user uuid)
returns int
language plpgsql security definer set search_path = ''
as $$
declare n int;
begin
  delete from auth.sessions where user_id = p_user;
  get diagnostics n = row_count;
  return n;
exception when others then
  return -1;   -- the auth schema isn't writable here: the ban/notice still signs them out
end $$;
create or replace function public.admin_stats()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'users', (select count(*) from public.profiles where kind <> 'guest'),
    'guests', (select count(*) from public.profiles where kind = 'guest'),
    'new_users_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days' and kind <> 'guest'),
    'active_24h', (select count(*) from public.profiles where last_seen > now() - interval '1 day'),
    'active_games', (select count(*) from public.games where status = 'active'),
    'waiting_games', (select count(*) from public.games where status = 'waiting'),
    'games_24h', (select count(*) from public.games where status = 'finished' and ended_at > now() - interval '1 day'),
    'games_7d', (select count(*) from public.games where status = 'finished' and ended_at > now() - interval '7 days'),
    'messages_24h', (select count(*) from public.chat_messages where created_at > now() - interval '1 day'),
    'open_reports', (select count(*) from public.reports where status in ('open', 'escalated')),
    'escalated', (select count(*) from public.reports where status = 'escalated'),
    'staff', (select count(*) from public.profiles where role is not null),
    'banned', (select count(*) from public.user_sanctions where banned_until > now()))
$$;
revoke execute on function public.admin_find_users(text) from public, anon, authenticated;
revoke execute on function public.admin_user_auth(uuid) from public, anon, authenticated;
revoke execute on function public.admin_kill_sessions(uuid) from public, anon, authenticated;
revoke execute on function public.admin_stats() from public, anon, authenticated;
grant execute on function public.admin_find_users(text) to service_role;
grant execute on function public.admin_user_auth(uuid) to service_role;
grant execute on function public.admin_kill_sessions(uuid) to service_role;
grant execute on function public.admin_stats() to service_role;

-- live updates for settings and notices
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'app_settings') then
    alter publication supabase_realtime add table public.app_settings;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_notices') then
    alter publication supabase_realtime add table public.user_notices;
  end if;
end $$;

notify pgrst, 'reload schema';
