-- =====================================================================
-- MateIQ · migration 0003 · log in with your username (email accounts too)
-- Used only by the auth-login Edge Function (service role). Safe to re-run.
-- =====================================================================

create table if not exists private.login_attempts (
  ip        text        not null,
  uname     text        not null,
  at        timestamptz not null default now()
);
create index if not exists login_attempts_ip_idx    on private.login_attempts (ip, at);
create index if not exists login_attempts_uname_idx on private.login_attempts (uname, at);

-- Returns the login address for a username, or a status word:
--   'LIMIT'   too many recent attempts (per network: 20 / 15 min, per username: 10 / 15 min)
--   'NONE'    no such account (or a guest)
-- Every call counts as an attempt until login_succeeded() clears it.
create or replace function public.login_lookup(name text, client_ip text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  ipk text := coalesce(nullif(client_ip, ''), 'unknown');
  un  text := lower(coalesce(name, ''));
  em  text;
begin
  delete from private.login_attempts where at < now() - interval '1 day';
  if (select count(*) from private.login_attempts where ip = ipk and at > now() - interval '15 minutes') >= 20
     or (select count(*) from private.login_attempts where uname = un and at > now() - interval '15 minutes') >= 10 then
    return 'LIMIT';
  end if;
  insert into private.login_attempts (ip, uname) values (ipk, un);
  select u.email into em
    from public.profiles p join auth.users u on u.id = p.id
   where lower(p.username) = un and p.kind <> 'guest';
  return coalesce(em, 'NONE');
end $$;

create or replace function public.login_succeeded(name text, client_ip text)
returns void
language sql security definer set search_path = ''
as $$ delete from private.login_attempts where uname = lower(coalesce(name, '')) $$;

revoke execute on function public.login_lookup(text, text)    from public, anon, authenticated;
revoke execute on function public.login_succeeded(text, text) from public, anon, authenticated;
grant  execute on function public.login_lookup(text, text)    to service_role;
grant  execute on function public.login_succeeded(text, text) to service_role;

notify pgrst, 'reload schema';
