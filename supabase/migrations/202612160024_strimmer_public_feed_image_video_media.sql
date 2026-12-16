insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('strimmer-post-media','strimmer-post-media',true,104857600,array['image/jpeg','image/png','image/webp','image/gif','image/avif','video/mp4','video/webm','video/quicktime','video/x-m4v'])
on conflict (id) do update set public=true,file_size_limit=104857600,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Anyone can view public feed media" on storage.objects;
create policy "Anyone can view public feed media" on storage.objects
for select to anon, authenticated
using (bucket_id='strimmer-post-media');

drop policy if exists "Members upload their own feed media" on storage.objects;
create policy "Members upload their own feed media" on storage.objects
for insert to authenticated
with check (bucket_id='strimmer-post-media' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists "Members delete their own feed media" on storage.objects;
create policy "Members delete their own feed media" on storage.objects
for delete to authenticated
using (bucket_id='strimmer-post-media' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists "Members update their own feed media" on storage.objects;
create policy "Members update their own feed media" on storage.objects
for update to authenticated
using (bucket_id='strimmer-post-media' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check (bucket_id='strimmer-post-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
