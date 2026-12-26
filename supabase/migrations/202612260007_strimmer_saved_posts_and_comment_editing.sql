create table if not exists public.strimmer_saved_posts (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.social_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,post_id)
);
create index if not exists strimmer_saved_posts_user_created_idx on public.strimmer_saved_posts(user_id,created_at desc);
alter table public.strimmer_saved_posts enable row level security;
drop policy if exists "Users read own saved posts" on public.strimmer_saved_posts;
create policy "Users read own saved posts" on public.strimmer_saved_posts for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists "Users save posts for themselves" on public.strimmer_saved_posts;
create policy "Users save posts for themselves" on public.strimmer_saved_posts for insert to authenticated with check(
 user_id=(select auth.uid()) and exists(select 1 from public.social_posts p where p.id=post_id and p.visibility='public')
);
drop policy if exists "Users unsave own posts" on public.strimmer_saved_posts;
create policy "Users unsave own posts" on public.strimmer_saved_posts for delete to authenticated using(user_id=(select auth.uid()));
drop policy if exists "Authors update own comments" on public.post_comments;
create policy "Authors update own comments" on public.post_comments for update to authenticated using(author_id=(select auth.uid())) with check(author_id=(select auth.uid()));
