-- MateIQ · migration 0012 · renaming players safely
--
-- Username-only accounts log in with an internal address made from the username
-- (<name>@users.mateiq.invalid). Renaming such an account must move that address too,
-- or the player could no longer log in with the new name. Only the admin-action Edge
-- Function (service role) can call this. Safe to run more than once.

-- The reserved-domain guard (0001) now lets this one function through, and nothing else.
create or replace function public.guard_reserved_email()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(current_setting('mateiq.rename', true), '') = '1' then return new; end if;
  if (new.email is distinct from old.email and lower(coalesce(new.email, '')) like '%@users.mateiq.invalid')
     or (new.email_change is distinct from old.email_change and lower(coalesce(new.email_change, '')) like '%@users.mateiq.invalid') then
    raise exception 'This email address is reserved' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function public.guard_reserved_email() from public, anon, authenticated;

create or replace function public.admin_rename(p_user uuid, p_name text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  old_email text;
  new_email text := lower(p_name) || '@users.mateiq.invalid';
begin
  if p_name is null or p_name !~ '^[A-Za-z0-9_]{3,20}$' then return 'Usernames have 3–20 letters, numbers or underscores.'; end if;
  if exists (select 1 from public.profiles where lower(username) = lower(p_name) and id <> p_user) then return 'That username is already taken.'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then return 'That player doesn’t exist.'; end if;
  update public.profiles set username = p_name where id = p_user;
  select email into old_email from auth.users where id = p_user;
  if lower(coalesce(old_email, '')) like '%@users.mateiq.invalid' and lower(old_email) <> new_email then
    perform set_config('mateiq.rename', '1', true);
    update auth.users set email = new_email where id = p_user;
    update auth.identities
       set identity_data = jsonb_set(coalesce(identity_data, '{}'::jsonb), '{email}', to_jsonb(new_email))
     where user_id = p_user and identity_data ? 'email';
    perform set_config('mateiq.rename', '', true);
  end if;
  return 'ok';
end $$;
revoke execute on function public.admin_rename(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_rename(uuid, text) to service_role;

notify pgrst, 'reload schema';
