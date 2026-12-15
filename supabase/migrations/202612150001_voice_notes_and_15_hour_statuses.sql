-- Strimmer voice-note and 15-hour status support
-- Safe to re-run against the existing Strimmer Supabase project.

alter table public.direct_messages
  add column if not exists attachment_duration_seconds integer;
alter table public.strimmer_group_messages
  add column if not exists attachment_duration_seconds integer;

alter table public.direct_messages
  drop constraint if exists direct_messages_message_type_check;
alter table public.direct_messages
  add constraint direct_messages_message_type_check
  check (message_type = any (array['text'::text,'sticker'::text,'voice'::text]));

alter table public.strimmer_group_messages
  drop constraint if exists strimmer_group_messages_message_type_check;
alter table public.strimmer_group_messages
  add constraint strimmer_group_messages_message_type_check
  check (message_type = any (array['text'::text,'sticker'::text,'voice'::text]));

create table if not exists public.strimmer_statuses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  media_path text not null unique,
  media_type text not null check (media_type in ('image','video')),
  caption text not null default '' check (char_length(caption) <= 500),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 hours'),
  constraint strimmer_statuses_expiry_check
    check (expires_at > created_at and expires_at <= created_at + interval '15 hours 1 minute')
);
create index if not exists strimmer_statuses_active_idx
  on public.strimmer_statuses (expires_at desc, created_at desc);
alter table public.strimmer_statuses enable row level security;
grant select, insert, delete on public.strimmer_statuses to authenticated;

drop policy if exists "Members read active Strimmer statuses" on public.strimmer_statuses;
create policy "Members read active Strimmer statuses"
  on public.strimmer_statuses for select to authenticated
  using (expires_at > now());
drop policy if exists "Members publish own Strimmer statuses" on public.strimmer_statuses;
create policy "Members publish own Strimmer statuses"
  on public.strimmer_statuses for insert to authenticated
  with check (user_id = (select auth.uid()) and expires_at > now()
    and expires_at <= created_at + interval '15 hours 1 minute');
drop policy if exists "Members delete own Strimmer statuses" on public.strimmer_statuses;
create policy "Members delete own Strimmer statuses"
  on public.strimmer_statuses for delete to authenticated
  using (user_id = (select auth.uid()));

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('strimmer-statuses','strimmer-statuses',false,52428800,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Status owners upload media" on storage.objects;
create policy "Status owners upload media" on storage.objects
  for insert to authenticated with check (
    bucket_id='strimmer-statuses' and (storage.foldername(name))[1]=(select auth.uid())::text
  );
drop policy if exists "Members view active status media" on storage.objects;
create policy "Members view active status media" on storage.objects
  for select to authenticated using (
    bucket_id='strimmer-statuses' and exists (
      select 1 from public.strimmer_statuses s
      where s.media_path=objects.name and s.expires_at>now()
    )
  );
drop policy if exists "Status owners delete media" on storage.objects;
create policy "Status owners delete media" on storage.objects
  for delete to authenticated using (
    bucket_id='strimmer-statuses' and (storage.foldername(name))[1]=(select auth.uid())::text
  );
