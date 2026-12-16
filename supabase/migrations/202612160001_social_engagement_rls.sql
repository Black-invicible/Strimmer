-- Strimmer social engagement security
-- Replace the existing broad/legacy policies before adding the follower-aware rules.
drop policy if exists "public posts are readable" on public.social_posts;
drop policy if exists "users create own posts" on public.social_posts;
drop policy if exists "authors update own posts" on public.social_posts;
drop policy if exists "authors delete own posts" on public.social_posts;

drop policy if exists "comments readable on visible posts" on public.post_comments;
drop policy if exists "users comment as self" on public.post_comments;
drop policy if exists "authors delete own comments" on public.post_comments;

drop policy if exists "reactions readable" on public.post_reactions;
drop policy if exists "users react as self" on public.post_reactions;
drop policy if exists "users change own reaction" on public.post_reactions;
drop policy if exists "users remove own reaction" on public.post_reactions;

-- Apply only after review. This migration is committed to the TypeScript rebuild branch;
-- it has NOT been executed against the live database.

alter table public.social_posts enable row level security;
alter table public.post_comments enable row level security;
alter table public.post_reactions enable row level security;

create policy "Public and followed posts are readable"
on public.social_posts for select to authenticated, anon
using (
  visibility = 'public'
  or author_id = (select auth.uid())
  or (
    visibility = 'followers'
    and exists (
      select 1 from public.creator_follows f
      where f.follower_id = (select auth.uid())
        and f.creator_id = social_posts.author_id
    )
  )
);

create policy "Members create posts as themselves"
on public.social_posts for insert to authenticated
with check (author_id = (select auth.uid()));

create policy "Authors update their posts"
on public.social_posts for update to authenticated
using (author_id = (select auth.uid()))
with check (author_id = (select auth.uid()));

create policy "Authors delete their posts"
on public.social_posts for delete to authenticated
using (author_id = (select auth.uid()));

create policy "Comments visible with parent post"
on public.post_comments for select to authenticated, anon
using (exists (
  select 1 from public.social_posts p
  where p.id = post_comments.post_id
    and (
      p.visibility = 'public'
      or p.author_id = (select auth.uid())
      or (p.visibility = 'followers' and exists (
        select 1 from public.creator_follows f
        where f.follower_id = (select auth.uid())
          and f.creator_id = p.author_id
      ))
    )
));

create policy "Members comment as themselves"
on public.post_comments for insert to authenticated
with check (
  author_id = (select auth.uid())
  and exists (
    select 1 from public.social_posts p
    where p.id = post_comments.post_id
      and (
        p.visibility = 'public'
        or p.author_id = (select auth.uid())
        or (p.visibility = 'followers' and exists (
          select 1 from public.creator_follows f
          where f.follower_id = (select auth.uid())
            and f.creator_id = p.author_id
        ))
      )
  )
);

create policy "Comment authors or post authors delete comments"
on public.post_comments for delete to authenticated
using (
  author_id = (select auth.uid())
  or exists (
    select 1 from public.social_posts p
    where p.id = post_comments.post_id and p.author_id = (select auth.uid())
  )
);

create policy "Reactions visible with parent post"
on public.post_reactions for select to authenticated, anon
using (exists (
  select 1 from public.social_posts p
  where p.id = post_reactions.post_id
    and (
      p.visibility = 'public'
      or p.author_id = (select auth.uid())
      or (p.visibility = 'followers' and exists (
        select 1 from public.creator_follows f
        where f.follower_id = (select auth.uid())
          and f.creator_id = p.author_id
      ))
    )
));

create policy "Members react as themselves"
on public.post_reactions for insert to authenticated
with check (
  user_id = (select auth.uid())
  and reaction in ('like', 'love')
  and exists (
    select 1 from public.social_posts p
    where p.id = post_reactions.post_id
      and (
        p.visibility = 'public'
        or p.author_id = (select auth.uid())
        or (p.visibility = 'followers' and exists (
          select 1 from public.creator_follows f
          where f.follower_id = (select auth.uid())
            and f.creator_id = p.author_id
        ))
      )
  )
);

create policy "Members update their own reaction"
on public.post_reactions for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and reaction in ('like', 'love')
);

create policy "Members remove their own reaction"
on public.post_reactions for delete to authenticated
using (user_id = (select auth.uid()));

create index if not exists social_posts_created_at_idx
  on public.social_posts (created_at desc);
create index if not exists post_comments_post_created_idx
  on public.post_comments (post_id, created_at asc);
create index if not exists post_reactions_post_reaction_idx
  on public.post_reactions (post_id, reaction);
