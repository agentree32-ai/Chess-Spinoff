-- MateIQ · migration 0013 · server access to every table
--
-- Some Supabase projects don't give the server role (service_role) automatic access to
-- new tables. The Edge Functions (admin-action, game-action, …) run as that role, so
-- without this they fail with "permission denied for table profiles" and similar.
-- Players (anon/authenticated) are NOT given anything here. Safe to run more than once.

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- tables added by later migrations get the same access automatically
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

notify pgrst, 'reload schema';
