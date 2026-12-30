create table if not exists public.strimmer_group_files (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.strimmer_groups(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  mime_type text not null default 'application/octet-stream',
  file_size bigint not null check (file_size > 0 and file_size <= 104857600),
  storage_path text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists strimmer_group_files_group_created_idx on public.strimmer_group_files(group_id, created_at desc);
alter table public.strimmer_group_files enable row level security;
drop policy if exists "Group members view shared files" on public.strimmer_group_files;
create policy "Group members view shared files" on public.strimmer_group_files for select to authenticated using (exists (select 1 from public.strimmer_group_members m where m.group_id = strimmer_group_files.group_id and m.user_id = (select auth.uid())));
drop policy if exists "Members upload shared files" on public.strimmer_group_files;
create policy "Members upload shared files" on public.strimmer_group_files for insert to authenticated with check (uploaded_by = (select auth.uid()) and exists (select 1 from public.strimmer_group_members m where m.group_id = strimmer_group_files.group_id and m.user_id = (select auth.uid())) and storage_path like group_id::text || '/%');
drop policy if exists "Uploader or group managers delete shared files" on public.strimmer_group_files;
create policy "Uploader or group managers delete shared files" on public.strimmer_group_files for delete to authenticated using ((uploaded_by = (select auth.uid()) or public.strimmer_is_group_manager(group_id)) and exists (select 1 from public.strimmer_group_members m where m.group_id = strimmer_group_files.group_id and m.user_id = (select auth.uid())));
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('strimmer-group-files', 'strimmer-group-files', false, 104857600, null) on conflict (id) do update set public = false, file_size_limit = 104857600, allowed_mime_types = null;
drop policy if exists "Group members read shared file objects" on storage.objects;
create policy "Group members read shared file objects" on storage.objects for select to authenticated using (bucket_id = 'strimmer-group-files' and exists (select 1 from public.strimmer_group_members m where m.group_id::text = split_part(name, '/', 1) and m.user_id = (select auth.uid())));
drop policy if exists "Group members upload shared file objects" on storage.objects;
create policy "Group members upload shared file objects" on storage.objects for insert to authenticated with check (bucket_id = 'strimmer-group-files' and exists (select 1 from public.strimmer_group_members m where m.group_id::text = split_part(name, '/', 1) and m.user_id = (select auth.uid())));
drop policy if exists "Group members delete shared file objects" on storage.objects;
create policy "Group members delete shared file objects" on storage.objects for delete to authenticated using (bucket_id = 'strimmer-group-files' and (owner_id = (select auth.uid())::text or exists (select 1 from public.strimmer_group_members m where m.group_id::text = split_part(name, '/', 1) and m.user_id = (select auth.uid()) and m.role in ('owner','admin'))));