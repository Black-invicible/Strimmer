-- Status view receipts: a member can record their own view, while only the
-- status owner can inspect the audience for their updates.
create table if not exists public.strimmer_status_views (
  id uuid primary key default gen_random_uuid(),
  status_id uuid not null references public.strimmer_statuses(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  constraint strimmer_status_views_status_viewer_key unique (status_id, viewer_id)
);
create index if not exists strimmer_status_views_status_viewed_idx
  on public.strimmer_status_views(status_id, viewed_at desc);
alter table public.strimmer_status_views enable row level security;
drop policy if exists "Members record their own status views" on public.strimmer_status_views;
create policy "Members record their own status views"
  on public.strimmer_status_views for insert to authenticated
  with check (viewer_id = (select auth.uid()) and exists (
    select 1 from public.strimmer_statuses s
    where s.id = status_id and s.expires_at > now() and s.user_id <> (select auth.uid())
  ));
drop policy if exists "Members update their own status views" on public.strimmer_status_views;
create policy "Members update their own status views"
  on public.strimmer_status_views for update to authenticated
  using (viewer_id = (select auth.uid()))
  with check (viewer_id = (select auth.uid()));
drop policy if exists "Status owners can see their viewers" on public.strimmer_status_views;
create policy "Status owners can see their viewers"
  on public.strimmer_status_views for select to authenticated
  using (exists (
    select 1 from public.strimmer_statuses s
    where s.id = status_id and s.user_id = (select auth.uid())
  ));
-- The previous insert policy capped expiry at 15 hours. Permit the new 24-hour default.
drop policy if exists "Members publish own Strimmer statuses" on public.strimmer_statuses;
create policy "Members publish own Strimmer statuses"
  on public.strimmer_statuses for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and expires_at > now()
    and expires_at <= (created_at + interval '24 hours 1 minute')
  );
