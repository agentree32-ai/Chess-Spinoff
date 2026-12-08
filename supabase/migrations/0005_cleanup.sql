-- =====================================================================
-- MateIQ · migration 0005 · housekeeping
--   * deleting an account never deletes the other player's game history
--   * daily job: remove guest accounts unused for 7 days, expire old
--     invitations, abort games nobody has touched for 3 days, trim logs
-- Run once in Supabase → SQL Editor (after 0004). Safe to re-run.
-- =====================================================================

-- Games survive when their creator's account is deleted (names are stored on the game).
alter table public.games alter column creator_id drop not null;
alter table public.games drop constraint if exists games_creator_id_fkey;
alter table public.games add constraint games_creator_id_fkey
  foreign key (creator_id) references public.profiles (id) on delete set null;

create or replace function public.cleanup_mateiq()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  n_inv int; n_stale int; n_guest int;
begin
  update public.games set status = 'aborted', reason = 'cancelled'
   where status = 'waiting' and created_at < now() - interval '24 hours';
  get diagnostics n_inv = row_count;

  update public.games set status = 'aborted', reason = 'aborted', draw_offer = null
   where status = 'active' and coalesce(last_move_at, started_at, created_at) < now() - interval '3 days';
  get diagnostics n_stale = row_count;

  -- Guest (anonymous) accounts: temporary by design. Removed after 7 days without use,
  -- never while they are in a running game. Their profile and stats go with them;
  -- finished games stay for the other player, showing the guest's name only.
  delete from auth.users u
   where u.is_anonymous
     and coalesce(u.last_sign_in_at, u.created_at) < now() - interval '7 days'
     and not exists (select 1 from public.profiles p where p.id = u.id and p.last_seen > now() - interval '7 days')
     and not exists (select 1 from public.games g where g.status in ('active', 'waiting') and u.id in (g.white_id, g.black_id, g.creator_id));
  get diagnostics n_guest = row_count;

  delete from private.login_attempts  where at < now() - interval '1 day';
  delete from private.signup_attempts where at < now() - interval '1 day';
  delete from private.username_signups where created_at < now() - interval '1 hour';

  return jsonb_build_object('invitations_expired', n_inv, 'stale_games_aborted', n_stale, 'guests_removed', n_guest, 'at', now());
end $$;

revoke execute on function public.cleanup_mateiq() from public, anon, authenticated;
grant  execute on function public.cleanup_mateiq() to service_role;

-- Run it every night at 03:23 (UTC) with pg_cron.
create extension if not exists pg_cron;
do $$
begin
  if exists (select 1 from cron.job where jobname = 'mateiq-cleanup') then
    perform cron.unschedule('mateiq-cleanup');
  end if;
  perform cron.schedule('mateiq-cleanup', '23 3 * * *', 'select public.cleanup_mateiq()');
end $$;
