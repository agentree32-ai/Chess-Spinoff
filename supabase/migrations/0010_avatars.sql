-- =====================================================================
-- MateIQ · migration 0010 · profile pictures everyone can see
--   Uploaded pictures used to stay in the player's own browser. They are now stored on the profile
--   as a small JPEG (96×96, made by the website) so other players see them in games, chat lists,
--   the watch page and profiles. Only the player can change their own picture.
-- Run once in Supabase → SQL Editor. Safe to re-run.
-- =====================================================================
alter table public.profiles add column if not exists avatar_img text;
alter table public.profiles drop constraint if exists profiles_avatar_img_check;
alter table public.profiles add constraint profiles_avatar_img_check
  check (avatar_img is null or (char_length(avatar_img) <= 24000 and avatar_img ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'));
-- badges need the role column (also added by 0009; harmless if it exists)
alter table public.profiles add column if not exists role text;
grant update (avatar, country, bio, avatar_img) on public.profiles to authenticated;
notify pgrst, 'reload schema';
