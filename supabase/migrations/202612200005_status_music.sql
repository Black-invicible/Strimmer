-- Optional music clips attached to image, video, or text statuses.
alter table public.strimmer_statuses
  add column if not exists audio_path text unique,
  add column if not exists audio_start_seconds integer,
  add column if not exists audio_end_seconds integer;
alter table public.strimmer_statuses
  drop constraint if exists strimmer_statuses_audio_segment_check;
alter table public.strimmer_statuses
  add constraint strimmer_statuses_audio_segment_check check (
    (audio_path is null and audio_start_seconds is null and audio_end_seconds is null)
    or
    (audio_path is not null and audio_start_seconds is not null and audio_end_seconds is not null
      and audio_start_seconds >= 0 and audio_end_seconds > audio_start_seconds
      and audio_end_seconds - audio_start_seconds <= 30)
  );

update storage.buckets
set allowed_mime_types = array[
  'image/jpeg','image/png','image/webp','image/gif',
  'video/mp4','video/webm','video/quicktime',
  'audio/mpeg','audio/mp3','audio/mp4','audio/aac','audio/wav','audio/x-wav','audio/ogg','audio/webm','audio/flac'
]
where id='strimmer-statuses';

drop policy if exists "Members view status media shared with them" on storage.objects;
create policy "Members view status media shared with them"
  on storage.objects for select to authenticated
  using (
    bucket_id='strimmer-statuses'
    and exists(
      select 1 from public.strimmer_statuses s
      where (s.media_path=objects.name or s.audio_path=objects.name)
        and s.expires_at>now()
        and (
          s.user_id=(select auth.uid())
          or (
            not exists(select 1 from public.strimmer_user_blocks b
              where (b.blocker_id=s.user_id and b.blocked_id=(select auth.uid()))
                 or (b.blocker_id=(select auth.uid()) and b.blocked_id=s.user_id))
            and (
              s.visibility='everyone'
              or (s.visibility='followers' and exists(
                select 1 from public.creator_follows f
                where f.follower_id=(select auth.uid()) and f.creator_id=s.user_id
              ))
              or (s.visibility='selected' and exists(
                select 1 from public.strimmer_status_audience a
                where a.status_id=s.id and a.member_id=(select auth.uid())
              ))
            )
          )
        )
    )
  );
