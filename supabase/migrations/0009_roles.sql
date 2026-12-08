-- =====================================================================
-- MateIQ · migration 0009 · staff roles (Dev / Helper)
--   * profiles.role: null (normal player), 'helper' or 'dev'. Players can't change it themselves:
--     only the staff_set_role() function below (devs only) or you in the SQL Editor can.
--   * Helpers: badge, delete live-chat messages, chat-mute players (up to 7 days).
--   * Devs:    everything helpers can do, plus give/remove roles and act on helpers.
--   * Nobody can act on someone of the same or a higher rank. Every staff action is logged
--     in private.staff_log (only visible to you in Supabase).
-- Run once in Supabase → SQL Editor (after 0008). Safe to re-run.
--
-- Make yourself the first dev (replace YourName with your MateIQ username):
--   update public.profiles set role = 'dev' where lower(username) = lower('YourName');
-- =====================================================================

alter table public.profiles add column if not exists role text;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role is null or role in ('helper', 'dev'));
alter table public.profiles add column if not exists chat_muted_until timestamptz;

alter table public.chat_messages add column if not exists sender_role text;

-- players still may only update avatar/country/bio (role and mutes are not in this list)
revoke update on public.profiles from authenticated;
grant update (avatar, country, bio) on public.profiles to authenticated;

create table if not exists private.staff_log (
  id      bigint generated always as identity primary key,
  actor   uuid,
  action  text not null,
  target  uuid,
  detail  text,
  at      timestamptz not null default now()
);

-- 0 = player, 1 = helper, 2 = dev
create or replace function private.staff_rank(uid uuid)
returns int
language sql stable security definer set search_path = ''
as $$
  select coalesce((select case role when 'dev' then 2 when 'helper' then 1 else 0 end
                   from public.profiles where id = uid), 0)
$$;
revoke execute on function private.staff_rank(uuid) from public, anon, authenticated;

-- Delete a live-chat message (yours, or one from someone of a lower rank).
create or replace function public.staff_delete_message(p_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  m  record;
begin
  if private.staff_rank(me) < 1 then raise exception 'Only helpers and devs can do that' using errcode = '42501'; end if;
  select id, game_id, sender_id, body into m from public.chat_messages where id = p_id;
  if not found then return; end if;
  if m.game_id is not null then raise exception 'Game chats are private' using errcode = '42501'; end if;
  if m.sender_id is distinct from me and private.staff_rank(m.sender_id) >= private.staff_rank(me) then
    raise exception 'You can’t remove messages from staff of your rank or higher' using errcode = '42501';
  end if;
  delete from public.chat_messages where id = p_id;
  insert into private.staff_log (actor, action, target, detail) values (me, 'delete_message', m.sender_id, left(m.body, 300));
end $$;

-- Chat-mute a player for p_minutes (0 = unmute, max 7 days). Muted players can't post in any chat.
create or replace function public.staff_mute(p_user uuid, p_minutes int)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  until timestamptz;
begin
  if private.staff_rank(me) < 1 then raise exception 'Only helpers and devs can do that' using errcode = '42501'; end if;
  if p_user = me then raise exception 'You can’t mute yourself' using errcode = '22023'; end if;
  if private.staff_rank(p_user) >= private.staff_rank(me) then
    raise exception 'You can’t mute staff of your rank or higher' using errcode = '42501';
  end if;
  if p_minutes is null or p_minutes < 0 or p_minutes > 10080 then raise exception 'Mutes last 0 to 10080 minutes' using errcode = '22023'; end if;
  until := case when p_minutes = 0 then null else now() + make_interval(mins => p_minutes) end;
  update public.profiles set chat_muted_until = until where id = p_user;
  if not found then raise exception 'Player not found' using errcode = '22023'; end if;
  insert into private.staff_log (actor, action, target, detail)
  values (me, case when p_minutes = 0 then 'unmute' else 'mute' end, p_user, p_minutes || ' min');
  return until;
end $$;

-- Give or remove a role (devs only; not on yourself, so there is always at least one dev).
create or replace function public.staff_set_role(p_user uuid, p_role text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if private.staff_rank(me) < 2 then raise exception 'Only devs can change roles' using errcode = '42501'; end if;
  if p_user = me then raise exception 'You can’t change your own role' using errcode = '22023'; end if;
  if p_role is not null and p_role not in ('helper', 'dev') then raise exception 'Unknown role' using errcode = '22023'; end if;
  if exists (select 1 from public.profiles where id = p_user and kind = 'guest') and p_role is not null then
    raise exception 'Guests can’t get a role — they need an account first' using errcode = '22023';
  end if;
  update public.profiles set role = p_role where id = p_user;
  if not found then raise exception 'Player not found' using errcode = '22023'; end if;
  insert into private.staff_log (actor, action, target, detail) values (me, 'set_role', p_user, coalesce(p_role, 'none'));
end $$;

revoke execute on function public.staff_delete_message(bigint) from public, anon;
revoke execute on function public.staff_mute(uuid, int) from public, anon;
revoke execute on function public.staff_set_role(uuid, text) from public, anon;
grant execute on function public.staff_delete_message(bigint) to authenticated;
grant execute on function public.staff_mute(uuid, int) to authenticated;
grant execute on function public.staff_set_role(uuid, text) to authenticated;

-- Chat: same rules as 0006, plus muted players can't post and messages carry the sender's role (for the badge).
create or replace function public.chat_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p  record;
begin
  if me is null then raise exception 'Please log in to chat' using errcode = '42501'; end if;
  select username, kind, role, chat_muted_until into p from public.profiles where id = me;
  if not found then raise exception 'Profile not found' using errcode = '42501'; end if;
  if p.chat_muted_until is not null and p.chat_muted_until > now() then
    raise exception 'You’re muted in chat until % (UTC)', to_char(p.chat_muted_until at time zone 'UTC', 'DD Mon HH24:MI') using errcode = '42501';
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
  if char_length(new.body) > 300 then raise exception 'Messages can be at most 300 characters' using errcode = '22023'; end if;
  if (select count(*) from public.chat_messages c where c.sender_id = me and c.created_at > now() - interval '10 seconds') >= 5 then
    raise exception 'You''re sending messages too fast — wait a few seconds' using errcode = '54000';
  end if;
  return new;
end $$;
revoke execute on function public.chat_before_insert() from public, anon, authenticated;

notify pgrst, 'reload schema';
