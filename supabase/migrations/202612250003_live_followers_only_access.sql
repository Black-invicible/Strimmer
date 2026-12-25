drop policy if exists "Live sessions are visible to public viewers and hosts" on public.strimmer_live_sessions;
create policy "Live sessions are visible to public viewers and hosts"
on public.strimmer_live_sessions for select to anon, authenticated
using (
  host_id = auth.uid()
  or (status = 'live' and audience = 'public')
  or (status = 'live' and audience = 'followers' and exists (
    select 1 from public.creator_follows f
    where f.creator_id = host_id and f.follower_id = auth.uid()
  ))
);
drop policy if exists "Live comments are visible while session is live" on public.strimmer_live_comments;
create policy "Live comments are visible while session is live"
on public.strimmer_live_comments for select to authenticated
using (exists (
  select 1 from public.strimmer_live_sessions s
  where s.id = session_id and s.status = 'live'
  and (s.audience = 'public' or s.host_id = auth.uid()
    or exists (select 1 from public.creator_follows f where f.creator_id = s.host_id and f.follower_id = auth.uid()))
));
drop policy if exists "Members can comment on live sessions" on public.strimmer_live_comments;
create policy "Members can comment on live sessions"
on public.strimmer_live_comments for insert to authenticated
with check (user_id = auth.uid() and exists (
  select 1 from public.strimmer_live_sessions s
  where s.id = session_id and s.status = 'live' and s.allow_comments = true
  and (s.audience = 'public' or s.host_id = auth.uid()
    or exists (select 1 from public.creator_follows f where f.creator_id = s.host_id and f.follower_id = auth.uid()))
));