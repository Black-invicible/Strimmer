-- Profile cover photos. NOT YET APPLIED: review, then run in the Supabase SQL editor.
-- Covers are stored in the existing avatars bucket, in each member's own folder,
-- so the existing storage rules for that folder apply.
alter table public.profiles add column if not exists cover_url text;
