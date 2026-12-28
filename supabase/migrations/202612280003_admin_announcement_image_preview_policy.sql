-- Let verified admins preview and manage images on unpublished announcement drafts.
drop policy if exists "Admins can view announcement images" on storage.objects;
create policy "Admins can view announcement images"
on storage.objects for select to authenticated
using (
  bucket_id = 'strimmer-community-assets'
  and exists (
    select 1 from public.strimmer_admin_users u
    where u.user_id = (select auth.uid())
  )
);
