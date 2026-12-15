-- Strimmer private chat media attachments
alter table public.direct_messages add column if not exists attachment_name text;
alter table public.strimmer_group_messages add column if not exists attachment_name text;
alter table public.direct_messages drop constraint if exists direct_messages_message_type_check;
alter table public.direct_messages add constraint direct_messages_message_type_check check (message_type = any (array['text'::text,'sticker'::text,'voice'::text,'image'::text,'video'::text,'file'::text]));
alter table public.strimmer_group_messages drop constraint if exists strimmer_group_messages_message_type_check;
alter table public.strimmer_group_messages add constraint strimmer_group_messages_message_type_check check (message_type = any (array['text'::text,'sticker'::text,'voice'::text,'image'::text,'video'::text,'file'::text]));
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('strimmer-chat-media','strimmer-chat-media',false,26214400,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','text/rtf','application/rtf','text/csv','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']) on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Chat media upload by sender" on storage.objects;
create policy "Chat media upload by sender" on storage.objects for insert to authenticated with check (bucket_id='strimmer-chat-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Chat media read by conversation members" on storage.objects;
create policy "Chat media read by conversation members" on storage.objects for select to authenticated using (bucket_id='strimmer-chat-media' and (exists (select 1 from public.direct_conversations c where c.id::text=(storage.foldername(objects.name))[2] and (c.user_a=(select auth.uid()) or c.user_b=(select auth.uid()))) or exists (select 1 from public.strimmer_group_members gm where gm.group_id::text=(storage.foldername(objects.name))[2] and gm.user_id=(select auth.uid()))));
drop policy if exists "Chat media delete by sender" on storage.objects;
create policy "Chat media delete by sender" on storage.objects for delete to authenticated using (bucket_id='strimmer-chat-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
