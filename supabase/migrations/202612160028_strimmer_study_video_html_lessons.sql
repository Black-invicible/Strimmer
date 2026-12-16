alter table public.study_topic_notes
  add column if not exists media_path text,
  add column if not exists media_type text,
  add column if not exists media_file_name text;

alter table public.study_topic_notes
  drop constraint if exists study_topic_notes_media_type_check;
alter table public.study_topic_notes
  add constraint study_topic_notes_media_type_check
  check (media_type is null or media_type in ('video','html'));

update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array(
      select distinct value
      from unnest(coalesce(allowed_mime_types, '{}'::text[]) || array['video/mp4','video/webm','video/quicktime']) as value
    )
where id = 'strimmer-creations';

drop policy if exists "Published study lesson media is readable" on storage.objects;
create policy "Published study lesson media is readable"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'strimmer-creations'
  and exists (
    select 1
    from public.study_topic_notes n
    join public.study_topics t on t.id = n.topic_id
    where n.media_path = objects.name
      and t.status = 'published'
  )
);
