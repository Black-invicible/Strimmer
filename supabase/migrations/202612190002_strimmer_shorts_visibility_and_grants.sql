-- Keep engagement rows private whenever their parent Short is not visible to the requester.
drop policy if exists "Short reactions are publicly readable" on public.short_reactions;
create policy "Short reactions follow parent visibility" on public.short_reactions
for select to anon, authenticated using (
  exists (
    select 1 from public.shorts s
    where s.id=short_reactions.short_id
      and (s.visibility='public' or s.creator_id=(select auth.uid()) or
        (s.visibility='followers' and exists (
          select 1 from public.creator_follows f
          where f.follower_id=(select auth.uid()) and f.creator_id=s.creator_id
        )))
  )
);
drop policy if exists "Members react to shorts as themselves" on public.short_reactions;
create policy "Members react to visible shorts as themselves" on public.short_reactions
for insert to authenticated with check (
  user_id=(select auth.uid()) and exists (
    select 1 from public.shorts s
    where s.id=short_reactions.short_id
      and (s.visibility='public' or s.creator_id=(select auth.uid()) or
        (s.visibility='followers' and exists (
          select 1 from public.creator_follows f
          where f.follower_id=(select auth.uid()) and f.creator_id=s.creator_id
        )))
  )
);
drop policy if exists "Short comments are publicly readable" on public.short_comments;
create policy "Short comments follow parent visibility" on public.short_comments
for select to anon, authenticated using (
  exists (
    select 1 from public.shorts s
    where s.id=short_comments.short_id
      and (s.visibility='public' or s.creator_id=(select auth.uid()) or
        (s.visibility='followers' and exists (
          select 1 from public.creator_follows f
          where f.follower_id=(select auth.uid()) and f.creator_id=s.creator_id
        )))
  )
);
drop policy if exists "Members comment on shorts as themselves" on public.short_comments;
create policy "Members comment on visible shorts as themselves" on public.short_comments
for insert to authenticated with check (
  author_id=(select auth.uid()) and exists (
    select 1 from public.shorts s
    where s.id=short_comments.short_id
      and (s.visibility='public' or s.creator_id=(select auth.uid()) or
        (s.visibility='followers' and exists (
          select 1 from public.creator_follows f
          where f.follower_id=(select auth.uid()) and f.creator_id=s.creator_id
        )))
  )
);
grant select on public.shorts, public.short_reactions, public.short_comments to anon, authenticated;
grant insert, update, delete on public.shorts to authenticated;
grant insert, update, delete on public.short_reactions to authenticated;
grant insert, delete on public.short_comments to authenticated;
grant select, insert, delete on public.short_saves to authenticated;
