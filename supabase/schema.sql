-- Strimmer marketplace core schema
-- This migration is also applied to the connected Supabase project.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text not null default '',
  avatar_url text,
  bio text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_length check (username is null or char_length(username) between 3 and 30)
);
create table if not exists public.creations (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  category text not null check (category in ('Ebooks','Stories','Art','Audio','Music')),
  description text not null default '',
  price numeric(12,2) not null default 0 check (price >= 0),
  status text not null default 'draft' check (status in ('draft','published')),
  file_path text,
  file_name text,
  file_size bigint check (file_size is null or file_size between 1 and 52428800),
  mime_type text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists creations_creator_id_idx on public.creations(creator_id);
create index if not exists creations_public_feed_idx on public.creations(status, created_at desc);
alter table public.profiles enable row level security;
alter table public.creations enable row level security;
drop policy if exists "Profiles are publicly readable" on public.profiles;
create policy "Profiles are publicly readable" on public.profiles for select to anon, authenticated using (true);
drop policy if exists "Users can create their own profile" on public.profiles;
create policy "Users can create their own profile" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
drop policy if exists "Published creations and own drafts are readable" on public.creations;
create policy "Published creations and own drafts are readable" on public.creations for select to anon, authenticated using (status = 'published' or (select auth.uid()) = creator_id);
drop policy if exists "Creators can add their own creations" on public.creations;
create policy "Creators can add their own creations" on public.creations for insert to authenticated with check ((select auth.uid()) = creator_id);
drop policy if exists "Creators can update their own creations" on public.creations;
create policy "Creators can update their own creations" on public.creations for update to authenticated using ((select auth.uid()) = creator_id) with check ((select auth.uid()) = creator_id);
drop policy if exists "Creators can delete their own creations" on public.creations;
create policy "Creators can delete their own creations" on public.creations for delete to authenticated using ((select auth.uid()) = creator_id);
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.creations to anon;
grant select on public.profiles, public.creations to authenticated;
grant insert, update on public.profiles to authenticated;
grant insert, update, delete on public.creations to authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('strimmer-creations','strimmer-creations',false,52428800,array[
'application/pdf','application/epub+zip','application/msword',
'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
'application/vnd.ms-powerpoint',
'application/vnd.openxmlformats-officedocument.presentationml.presentation',
'text/plain','text/rtf','text/html','image/jpeg','image/png','image/webp','image/gif',
'image/svg+xml','audio/mpeg','audio/wav','audio/x-wav','audio/mp4',
'audio/aac','audio/ogg','audio/flac'
])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Creators upload into their own folder" on storage.objects;
create policy "Creators upload into their own folder" on storage.objects for insert to authenticated with check (bucket_id='strimmer-creations' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Creators read files in their own folder" on storage.objects;
create policy "Creators read files in their own folder" on storage.objects for select to authenticated using (bucket_id='strimmer-creations' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Public can read published creation files" on storage.objects;
create policy "Public can read published creation files" on storage.objects for select to anon, authenticated using (bucket_id='strimmer-creations' and exists (select 1 from public.creations where creations.file_path = name and creations.status = 'published'));
drop policy if exists "Creators update files in their own folder" on storage.objects;
create policy "Creators update files in their own folder" on storage.objects for update to authenticated using (bucket_id='strimmer-creations' and (storage.foldername(name))[1]=(select auth.uid())::text) with check (bucket_id='strimmer-creations' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Creators delete files in their own folder" on storage.objects;
create policy "Creators delete files in their own folder" on storage.objects for delete to authenticated using (bucket_id='strimmer-creations' and (storage.foldername(name))[1]=(select auth.uid())::text);
