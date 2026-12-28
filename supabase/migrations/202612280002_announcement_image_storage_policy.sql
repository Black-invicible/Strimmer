-- Allow signed-in members to read only images attached to currently live announcements.
drop policy if exists "Members can view published announcement images" on storage.objects;
create policy "Members can view published announcement images"
on storage.objects for select to authenticated
using (
  bucket_id = 'strimmer-community-assets'
  and exists (
    select 1 from public.strimmer_platform_announcements a
    where a.image_path = objects.name
      and a.status = 'published'
      and a.published_at is not null
      and a.published_at <= now()
      and (a.expires_at is null or a.expires_at > now())
  )
);
