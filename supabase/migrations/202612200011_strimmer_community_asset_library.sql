create table if not exists public.strimmer_community_assets (
  id uuid primary key default gen_random_uuid(),
  asset_type text not null check (asset_type in ('music','sticker','emoji','greeting','resource')),
  title text not null check (char_length(trim(title)) between 1 and 120),
  description text not null default '',
  storage_path text not null unique,
  mime_type text not null,
  is_published boolean not null default true,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
alter table public.strimmer_community_assets enable row level security;
drop policy if exists "Published community assets are discoverable" on public.strimmer_community_assets;
create policy "Published community assets are discoverable" on public.strimmer_community_assets for select to anon, authenticated
using (is_published or exists (select 1 from public.strimmer_admin_users a where a.user_id=(select auth.uid())));
drop policy if exists "Admins manage community assets" on public.strimmer_community_assets;
create policy "Admins manage community assets" on public.strimmer_community_assets for all to authenticated
using (exists (select 1 from public.strimmer_admin_users a where a.user_id=(select auth.uid())))
with check (exists (select 1 from public.strimmer_admin_users a where a.user_id=(select auth.uid())));
grant select on public.strimmer_community_assets to anon, authenticated;
grant insert, update, delete on public.strimmer_community_assets to authenticated;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('strimmer-community-assets','strimmer-community-assets',false,104857600,array['audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg','audio/opus','audio/flac','audio/aiff','audio/x-m4a','image/jpeg','image/png','image/webp','image/gif','image/svg+xml','video/mp4','video/webm','application/pdf','text/plain'])
on conflict (id) do update set file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Members can view published community asset files" on storage.objects;
create policy "Members can view published community asset files" on storage.objects for select to anon, authenticated
using (bucket_id='strimmer-community-assets' and exists (select 1 from public.strimmer_community_assets a where a.storage_path=objects.name and (a.is_published or exists (select 1 from public.strimmer_admin_users u where u.user_id=(select auth.uid())))));
drop policy if exists "Admins upload community asset files" on storage.objects;
create policy "Admins upload community asset files" on storage.objects for insert to authenticated
with check (bucket_id='strimmer-community-assets' and exists (select 1 from public.strimmer_admin_users u where u.user_id=(select auth.uid())));
drop policy if exists "Admins update community asset files" on storage.objects;
create policy "Admins update community asset files" on storage.objects for update to authenticated
using (bucket_id='strimmer-community-assets' and exists (select 1 from public.strimmer_admin_users u where u.user_id=(select auth.uid())))
with check (bucket_id='strimmer-community-assets' and exists (select 1 from public.strimmer_admin_users u where u.user_id=(select auth.uid())));
drop policy if exists "Admins delete community asset files" on storage.objects;
create policy "Admins delete community asset files" on storage.objects for delete to authenticated
using (bucket_id='strimmer-community-assets' and exists (select 1 from public.strimmer_admin_users u where u.user_id=(select auth.uid())));
alter table public.strimmer_statuses add column if not exists audio_asset_id uuid references public.strimmer_community_assets(id) on delete set null;
alter table public.strimmer_statuses drop constraint if exists strimmer_statuses_audio_segment_check;
alter table public.strimmer_statuses add constraint strimmer_statuses_audio_segment_check check (
  (audio_path is null and audio_creation_id is null and audio_asset_id is null and audio_start_seconds is null and audio_end_seconds is null)
  or (num_nonnulls(audio_path,audio_creation_id,audio_asset_id)=1 and audio_start_seconds is not null and audio_end_seconds is not null and audio_start_seconds>=0 and audio_end_seconds>audio_start_seconds and audio_end_seconds-audio_start_seconds<=30)
);
create index if not exists strimmer_statuses_audio_asset_idx on public.strimmer_statuses(audio_asset_id) where audio_asset_id is not null;
