drop policy if exists "public posts are readable" on public.social_posts;
create policy "public visible posts and admins are readable" on public.social_posts
for select using (
 (visibility='public' and moderation_status='visible')
 or author_id=auth.uid()
 or exists(select 1 from public.strimmer_admin_users a where a.user_id=auth.uid())
);
drop policy if exists "Public can read post hashtags" on public.strimmer_post_hashtags;
create policy "Visible post hashtags are readable" on public.strimmer_post_hashtags
for select using (
 exists(select 1 from public.social_posts p where p.id=post_id and p.moderation_status='visible' and p.visibility='public')
 or exists(select 1 from public.strimmer_admin_users a where a.user_id=auth.uid())
);