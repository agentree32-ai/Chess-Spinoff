-- =====================================================================
-- MateIQ · migration 0006 · chat (lobby + in-game)
--   * lobby chat (game_id is null): every signed-in player can read;
--     registered accounts can post (guests read only)
--   * game chat: only the two players of that game can read and post
--   * the server stamps the sender's id and name — nobody can post as someone else
--   * max 300 characters, max 5 messages per 10 seconds per player
-- Run once in Supabase → SQL Editor (after 0005). Safe to re-run.
-- =====================================================================

create table if not exists public.chat_messages (
  id           bigint generated always as identity primary key,
  game_id      uuid references public.games (id) on delete cascade,   -- null = lobby
  sender_id    uuid references public.profiles (id) on delete set null,
  sender_name  text not null,
  sender_kind  text not null default 'email',
  body         text not null check (char_length(body) between 1 and 300),
  created_at   timestamptz not null default now()
);
create index if not exists chat_lobby_idx  on public.chat_messages (created_at desc) where game_id is null;
create index if not exists chat_game_idx   on public.chat_messages (game_id, created_at);
create index if not exists chat_sender_idx on public.chat_messages (sender_id, created_at);

alter table public.chat_messages enable row level security;
revoke all on public.chat_messages from anon, authenticated;
grant select on public.chat_messages to authenticated;
grant insert (game_id, body) on public.chat_messages to authenticated;   -- everything else is set by the server
grant select, insert, delete on public.chat_messages to service_role;

drop policy if exists "read lobby and own game chat" on public.chat_messages;
create policy "read lobby and own game chat" on public.chat_messages
  for select to authenticated
  using (game_id is null
         or exists (select 1 from public.games g where g.id = game_id and (select auth.uid()) in (g.white_id, g.black_id)));

drop policy if exists "post as yourself" on public.chat_messages;
create policy "post as yourself" on public.chat_messages
  for insert to authenticated
  with check (sender_id = (select auth.uid())
              and (game_id is null
                   or exists (select 1 from public.games g where g.id = game_id and (select auth.uid()) in (g.white_id, g.black_id))));

-- Stamp the sender, clean the text, enforce the rules.
create or replace function public.chat_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p  record;
begin
  if me is null then raise exception 'Please log in to chat' using errcode = '42501'; end if;
  select username, kind into p from public.profiles where id = me;
  if not found then raise exception 'Profile not found' using errcode = '42501'; end if;
  if new.game_id is null and p.kind = 'guest' then
    raise exception 'Create an account to post in the live chat' using errcode = '42501';
  end if;
  new.sender_id   := me;
  new.sender_name := p.username;
  new.sender_kind := p.kind;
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
drop trigger if exists chat_before_insert on public.chat_messages;
create trigger chat_before_insert before insert on public.chat_messages
  for each row execute function public.chat_before_insert();

-- Live delivery (RLS decides who receives what).
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;

-- Nightly cleanup now also trims old lobby chat (7 days) and old game chat (30 days).
create or replace function public.cleanup_mateiq()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  n_inv int; n_stale int; n_guest int; n_chat int;
begin
  update public.games set status = 'aborted', reason = 'cancelled'
   where status = 'waiting' and created_at < now() - interval '24 hours';
  get diagnostics n_inv = row_count;

  update public.games set status = 'aborted', reason = 'aborted', draw_offer = null
   where status = 'active' and coalesce(last_move_at, started_at, created_at) < now() - interval '3 days';
  get diagnostics n_stale = row_count;

  delete from auth.users u
   where u.is_anonymous
     and coalesce(u.last_sign_in_at, u.created_at) < now() - interval '7 days'
     and not exists (select 1 from public.profiles p where p.id = u.id and p.last_seen > now() - interval '7 days')
     and not exists (select 1 from public.games g where g.status in ('active', 'waiting') and u.id in (g.white_id, g.black_id, g.creator_id));
  get diagnostics n_guest = row_count;

  delete from public.chat_messages
   where (game_id is null and created_at < now() - interval '7 days')
      or (game_id is not null and created_at < now() - interval '30 days');
  get diagnostics n_chat = row_count;

  delete from private.login_attempts  where at < now() - interval '1 day';
  delete from private.signup_attempts where at < now() - interval '1 day';
  delete from private.username_signups where created_at < now() - interval '1 hour';

  return jsonb_build_object('invitations_expired', n_inv, 'stale_games_aborted', n_stale,
                            'guests_removed', n_guest, 'chat_messages_removed', n_chat, 'at', now());
end $$;
revoke execute on function public.cleanup_mateiq() from public, anon, authenticated;
grant  execute on function public.cleanup_mateiq() to service_role;

notify pgrst, 'reload schema';
