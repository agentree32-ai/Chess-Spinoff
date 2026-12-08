-- MateIQ: horror creatures in online games.
-- The room creator picks none / random / a creature (creature_choice). The joiner sees it and has to accept it
-- to join; the server then fixes the actual creature and a random seed. All creature effects are computed
-- from (creature, creature_seed, moves) by the game-action Edge Function, exactly like on the website.
-- Creature games are unrated. Safe to run more than once.

alter table public.games add column if not exists creature_choice text not null default 'none';
alter table public.games add column if not exists creature text;
alter table public.games add column if not exists creature_seed bigint;

alter table public.games drop constraint if exists games_creature_choice_check;
alter table public.games add constraint games_creature_choice_check
  check (creature_choice in ('none', 'random', 'boiled', 'swapper', 'watcher', 'mimic', 'shadow', 'glitch'));
alter table public.games drop constraint if exists games_creature_check;
alter table public.games add constraint games_creature_check
  check (creature is null or creature in ('boiled', 'swapper', 'watcher', 'mimic', 'shadow', 'glitch'));
alter table public.games drop constraint if exists games_creature_seed_check;
alter table public.games add constraint games_creature_seed_check
  check (creature_seed is null or creature_seed between 0 and 4294967295);

-- Same as in 0004, plus: games with a creature are never rated.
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
  -- creature games change the rules, so they never affect ratings
  new.rated := coalesce(wk, 'guest') <> 'guest' and coalesce(bk, 'guest') <> 'guest' and new.creature is null;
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

