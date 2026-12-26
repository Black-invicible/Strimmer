-- Save every Strimmer Live broadcast privately as a replay draft.
alter table public.strimmer_live_sessions
  add column if not exists replay_path text,
  add column if not exists replay_status text not null default 'not_recorded',
  add column if not exists replay_mime_type text,
  add column if not exists replay_size_bytes bigint,
  add column if not exists replay_duration_seconds integer,
  add column if not exists replay_post_id uuid references public.social_posts(id) on delete set null;

alter table public.strimmer_live_sessions
  drop constraint if exists strimmer_live_sessions_replay_status_check;
alter table public.strimmer_live_sessions
  add constraint strimmer_live_sessions_replay_status_check
  check (replay_status in ('not_recorded','recording','saving','ready','published','failed'));

-- Replays are private until the creator explicitly publishes one to the feed.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('strimmer-live-replays', 'strimmer-live-replays', false, 524288000, array['video/webm','video/mp4'])
on conflict (id) do update set public = false, file_size_limit = 524288000,
  allowed_mime_types = array['video/webm','video/mp4'];

drop policy if exists "Creators upload their own live replays" on storage.objects;
create policy "Creators upload their own live replays"
on storage.objects for insert to authenticated
with check (bucket_id = 'strimmer-live-replays' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Creators read their own live replays" on storage.objects;
create policy "Creators read their own live replays"
on storage.objects for select to authenticated
using (bucket_id = 'strimmer-live-replays' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Creators update their own live replays" on storage.objects;
create policy "Creators update their own live replays"
on storage.objects for update to authenticated
using (bucket_id = 'strimmer-live-replays' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'strimmer-live-replays' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Creators delete their own live replays" on storage.objects;
create policy "Creators delete their own live replays"
on storage.objects for delete to authenticated
using (bucket_id = 'strimmer-live-replays' and (storage.foldername(name))[1] = auth.uid()::text);
