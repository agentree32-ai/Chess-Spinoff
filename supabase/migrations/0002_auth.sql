-- =====================================================================
-- MateIQ · migration 0002 · username-account sign-up rate limit
-- Run once in Supabase → SQL Editor (after 0001). Safe to re-run.
-- =====================================================================

create table if not exists private.signup_attempts (
  ip  text        not null,
  at  timestamptz not null default now()
);
create index if not exists signup_attempts_ip_at_idx on private.signup_attempts (ip, at);

-- Replaces the 0001 version: same job, plus at most 5 username sign-ups
-- per network address per hour. Callable by the Edge Function (service role) only.
drop function if exists public.issue_username_ticket(text);

create or replace function public.issue_username_ticket(name text, client_ip text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  prob text := public.username_problem(name);
  em   text := lower(name) || '@users.mateiq.invalid';
  ipk  text := coalesce(nullif(client_ip, ''), 'unknown');
begin
  if prob is not null then return prob; end if;
  delete from private.signup_attempts where at < now() - interval '1 day';
  if (select count(*) from private.signup_attempts where ip = ipk and at > now() - interval '1 hour') >= 5 then
    return 'Too many new accounts from your network. Please try again in an hour.';
  end if;
  insert into private.signup_attempts (ip) values (ipk);
  delete from private.username_signups where created_at < now() - interval '10 minutes';
  insert into private.username_signups (email, username) values (em, name)
    on conflict (email) do update set username = excluded.username, created_at = now();
  return 'ok';
end $$;

revoke execute on function public.issue_username_ticket(text, text) from public, anon, authenticated;
grant  execute on function public.issue_username_ticket(text, text) to service_role;

notify pgrst, 'reload schema';
