-- =====================================================================
-- MateIQ · migration 0004 · online multiplayer
--   games, move history, RLS (players read only their own games),
--   atomic move commits, statistics + Elo when a game finishes, Realtime.
-- All writes go through the game-action Edge Function (service role).
-- Run once in Supabase → SQL Editor. Safe to re-run.
-- =====================================================================

create table if not exists public.games (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  status         text not null default 'waiting' check (status in ('waiting', 'active', 'finished', 'aborted')),
  creator_id     uuid not null references public.profiles (id) on delete cascade,
  creator_color  text not null check (creator_color in ('w', 'b', 'r')),
  white_id       uuid references public.profiles (id) on delete set null,
  black_id       uuid references public.profiles (id) on delete set null,
  white_name     text,
  black_name     text,
  start_fen      text not null default 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  fen            text not null default 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  moves          text[] not null default '{}',   -- UCI, e.g. e2e4, e7e8q
  sans           text[] not null default '{}',   -- SAN, e.g. e4, e8=Q+
  ply            integer not null default 0 check (ply >= 0),
  time_base      integer check (time_base is null or time_base between 30 and 10800),  -- seconds, null = no clock
  time_inc       integer not null default 0 check (time_inc between 0 and 180),
  white_ms       bigint,
  black_ms       bigint,
  last_move_at   timestamptz,
  draw_offer     text check (draw_offer in ('w', 'b')),
  rematch_offer  text check (rematch_offer in ('w', 'b')),
  rematch_id     uuid references public.games (id) on delete set null,
  rematch_of     uuid references public.games (id) on delete set null,
  result         text check (result in ('1-0', '0-1', '1/2-1/2')),
  reason         text check (reason in ('checkmate', 'resign', 'timeout', 'stalemate', 'agreement', 'repetition',
                                        'insufficient', 'fifty', 'abandoned', 'aborted', 'cancelled')),
  rated          boolean not null default false,
  white_rating   integer,
  black_rating   integer,
  white_delta    integer,
  black_delta    integer,
  created_at     timestamptz not null default now(),
  started_at     timestamptz,
  ended_at       timestamptz,
  updated_at     timestamptz not null default now()
);
create index if not exists games_white_idx   on public.games (white_id, ended_at desc);
create index if not exists games_black_idx   on public.games (black_id, ended_at desc);
create index if not exists games_creator_idx on public.games (creator_id, status);
create index if not exists games_status_idx  on public.games (status, created_at);

create table if not exists public.game_moves (
  game_id    uuid    not null references public.games (id) on delete cascade,
  ply        integer not null check (ply >= 1),
  uci        text    not null,
  san        text    not null,
  fen        text    not null,
  by_id      uuid,
  clock_ms   bigint,
  created_at timestamptz not null default now(),
  primary key (game_id, ply)   -- a ply can only ever be stored once
);

-- ---------------------------------------------------------------------
-- RLS: you can read a game only if you created it or play in it.
-- No client may insert, update or delete anything.
-- ---------------------------------------------------------------------
alter table public.games      enable row level security;
alter table public.game_moves enable row level security;
revoke all on public.games, public.game_moves from anon, authenticated;
grant select on public.games, public.game_moves to authenticated;

drop policy if exists "players read their games" on public.games;
create policy "players read their games" on public.games
  for select to authenticated
  using ((select auth.uid()) in (white_id, black_id, creator_id));

drop policy if exists "players read their moves" on public.game_moves;
create policy "players read their moves" on public.game_moves
  for select to authenticated
  using (exists (select 1 from public.games g
                 where g.id = game_id and (select auth.uid()) in (g.white_id, g.black_id, g.creator_id)));

-- ---------------------------------------------------------------------
-- Server helpers (service role only)
-- ---------------------------------------------------------------------
-- The game row plus the database clock, so all timing uses one clock.
create or replace function public.mp_state(p_game uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$ select to_jsonb(g) || jsonb_build_object('server_now', now()) from public.games g where g.id = p_game $$;

-- Atomic move: succeeds only if the game is still active and nobody has moved
-- since the server read it (compare-and-set on ply). Writes the game and the
-- move history together, or nothing.
create or replace function public.mp_commit_move(
  p_game uuid, p_ply integer, p_uci text, p_san text, p_fen text, p_by uuid, p_color text,
  p_white_ms bigint, p_black_ms bigint, p_at timestamptz,
  p_status text, p_result text, p_reason text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare r public.games;
begin
  update public.games g set
      fen = p_fen, moves = g.moves || p_uci, sans = g.sans || p_san, ply = g.ply + 1,
      white_ms = p_white_ms, black_ms = p_black_ms, last_move_at = p_at,
      draw_offer = case when g.draw_offer = p_color then g.draw_offer else null end,
      status = p_status, result = p_result, reason = p_reason,
      ended_at = case when p_status = 'finished' then now() else null end,
      updated_at = now()
    where g.id = p_game and g.ply = p_ply and g.status = 'active'
    returning * into r;
  if not found then return null; end if;
  insert into public.game_moves (game_id, ply, uci, san, fen, by_id, clock_ms)
    values (p_game, p_ply + 1, p_uci, p_san, p_fen, p_by, case when p_color = 'w' then p_white_ms else p_black_ms end);
  return to_jsonb(r) || jsonb_build_object('server_now', now());
end $$;

-- When a game finishes: statistics for registered players, Elo when both are registered.
create or replace function public.games_on_finish()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  wk text; bk text; wr int; br int; wg int; bg int; ws numeric; e numeric;
begin
  new.updated_at := now();   -- every change is stamped with the database clock
  if new.status <> 'finished' or old.status = 'finished' or new.result is null then return new; end if;
  new.ended_at := coalesce(new.ended_at, now());
  select kind into wk from public.profiles where id = new.white_id;
  select kind into bk from public.profiles where id = new.black_id;
  ws := case new.result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
  new.rated := coalesce(wk, 'guest') <> 'guest' and coalesce(bk, 'guest') <> 'guest';
  if new.rated then
    select rating, games into wr, wg from public.player_stats where user_id = new.white_id;
    select rating, games into br, bg from public.player_stats where user_id = new.black_id;
    e := 1 / (1 + power(10, (br - wr) / 400.0));
    new.white_rating := wr;  new.black_rating := br;
    new.white_delta := round((case when wg < 10 then 40 else 20 end) * (ws - e));
    new.black_delta := round((case when bg < 10 then 40 else 20 end) * (e - ws));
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

drop trigger if exists games_on_finish on public.games;
create trigger games_on_finish before update on public.games
  for each row execute function public.games_on_finish();

revoke execute on function public.mp_state(uuid) from public, anon, authenticated;
revoke execute on function public.mp_commit_move(uuid, integer, text, text, text, uuid, text, bigint, bigint, timestamptz, text, text, text) from public, anon, authenticated;
revoke execute on function public.games_on_finish() from public, anon, authenticated;
grant  execute on function public.mp_state(uuid) to service_role;
grant  execute on function public.mp_commit_move(uuid, integer, text, text, text, uuid, text, bigint, bigint, timestamptz, text, text, text) to service_role;

-- The Edge Function (service role) needs to read/write these tables.
grant select, insert, update, delete on public.games to service_role;
grant select, insert on public.game_moves to service_role;
grant select on public.profiles, public.player_stats to service_role;

-- ---------------------------------------------------------------------
-- Realtime: push game row changes to the two players (RLS applies).
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'games') then
    alter publication supabase_realtime add table public.games;
  end if;
end $$;

notify pgrst, 'reload schema';
