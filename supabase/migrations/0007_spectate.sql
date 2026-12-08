-- MateIQ: spectators.
-- Lets any signed-in player (accounts and guests) read games that are being played right now,
-- plus games that ended in the last hour (so watchers receive the final result).
-- Waiting games (whose code still lets someone join) stay private, and so does game chat:
-- the chat policy in 0006 checks that you are one of the two players, not just that you can read the game.
-- Safe to run more than once.

drop policy if exists "signed-in players watch live games" on public.games;
create policy "signed-in players watch live games" on public.games
  for select to authenticated
  using (status = 'active' or (status = 'finished' and ended_at > now() - interval '1 hour'));
