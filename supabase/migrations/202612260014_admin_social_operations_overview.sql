create or replace function public.strimmer_admin_social_overview()
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_result jsonb;
begin
 if not exists(select 1 from public.strimmer_admin_users where user_id=auth.uid()) then raise exception 'Administrator access required'; end if;
 select jsonb_build_object(
  'open_reports',(select count(*) from public.strimmer_user_reports where status='open'),
  'hidden_posts',(select count(*) from public.social_posts where moderation_status='hidden'),
  'removed_posts',(select count(*) from public.social_posts where moderation_status='removed'),
  'posts_30d',(select count(*) from public.social_posts where created_at>now()-interval '30 days'),
  'comments_30d',(select count(*) from public.post_comments where created_at>now()-interval '30 days'),
  'reactions_30d',(select count(*) from public.post_reactions where created_at>now()-interval '30 days'),
  'active_members_30d',(select count(distinct author_id) from public.social_posts where created_at>now()-interval '30 days')
 ) into v_result;
 return v_result;
end; $$;
revoke all on function public.strimmer_admin_social_overview() from public;
grant execute on function public.strimmer_admin_social_overview() to authenticated;