-- Creator audience insights built from real Strimmer follow and social activity.
-- Branch-only migration: do not apply to production until the TypeScript rebuild is approved.

create index if not exists creator_follows_creator_created_at_idx on public.creator_follows (creator_id, created_at desc);
create index if not exists social_posts_author_created_at_idx on public.social_posts (author_id, created_at desc);
create index if not exists post_comments_post_created_at_idx on public.post_comments (post_id, created_at desc);
create index if not exists post_reactions_post_created_at_idx on public.post_reactions (post_id, created_at desc);

create or replace function public.strimmer_creator_audience_insights(p_period text default '30d')
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_days integer;
  v_since timestamptz;
  v_previous_since timestamptz;
  v_result jsonb;
begin
  if v_user_id is null then raise exception 'Sign in to view audience insights'; end if;
  v_days := case p_period when '7d' then 7 when '30d' then 30 when '90d' then 90 else null end;
  if v_days is null then raise exception 'Unsupported audience insights period'; end if;
  v_since := now() - make_interval(days => v_days);
  v_previous_since := v_since - make_interval(days => v_days);

  with own_posts as (
    select id, created_at from public.social_posts
    where author_id = v_user_id and visibility = 'public'
  ),
  activity_days as (
    select generate_series(date_trunc('day', v_since), date_trunc('day', now()), interval '1 day') as day
  ),
  daily as (
    select d.day,
      (select count(*) from public.creator_follows f where f.creator_id = v_user_id and f.created_at >= d.day and f.created_at < d.day + interval '1 day') as follows,
      (select count(*) from public.post_reactions r join own_posts p on p.id = r.post_id where r.created_at >= d.day and r.created_at < d.day + interval '1 day') as reactions,
      (select count(*) from public.post_comments c join own_posts p on p.id = c.post_id where c.created_at >= d.day and c.created_at < d.day + interval '1 day') as comments,
      (select count(*) from own_posts p where p.created_at >= d.day and p.created_at < d.day + interval '1 day') as posts
    from activity_days d
  ),
  engaged_people as (
    select r.user_id as person_id from public.post_reactions r join own_posts p on p.id = r.post_id where r.created_at >= v_since
    union
    select c.author_id as person_id from public.post_comments c join own_posts p on p.id = c.post_id where c.created_at >= v_since
  )
  select jsonb_build_object(
    'period', p_period,
    'total_followers', (select count(*) from public.creator_follows f where f.creator_id = v_user_id),
    'new_followers', (select count(*) from public.creator_follows f where f.creator_id = v_user_id and f.created_at >= v_since),
    'previous_period_followers', (select count(*) from public.creator_follows f where f.creator_id = v_user_id and f.created_at >= v_previous_since and f.created_at < v_since),
    'public_posts', (select count(*) from own_posts p where p.created_at >= v_since),
    'reactions', (select count(*) from public.post_reactions r join own_posts p on p.id = r.post_id where r.created_at >= v_since),
    'comments', (select count(*) from public.post_comments c join own_posts p on p.id = c.post_id where c.created_at >= v_since),
    'engaged_audience', (select count(*) from engaged_people where person_id is not null),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', to_char(d.day, 'YYYY-MM-DD'), 'follows', d.follows, 'reactions', d.reactions, 'comments', d.comments, 'posts', d.posts) order by d.day) from daily d), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.strimmer_creator_audience_insights(text) from public, anon;
grant execute on function public.strimmer_creator_audience_insights(text) to authenticated;
