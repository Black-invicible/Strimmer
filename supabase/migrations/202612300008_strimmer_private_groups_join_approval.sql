alter table public.strimmer_groups
  add column if not exists is_public boolean not null default true;

drop policy if exists "Members create public groups" on public.strimmer_groups;
create policy "Members create public and private groups"
on public.strimmer_groups for insert to authenticated
with check (created_by = (select auth.uid()) and group_type = 'community');

drop policy if exists "Groups visible to public or members" on public.strimmer_groups;
create policy "Authenticated users can discover group details"
on public.strimmer_groups for select to authenticated
using (true);

drop policy if exists "Anyone can join any public group" on public.strimmer_group_members;
create policy "Anyone can join public groups or managers can add members"
on public.strimmer_group_members for insert to authenticated
with check (
  (user_id = (select auth.uid()) and role = 'member' and exists (
    select 1 from public.strimmer_groups g
    where g.id = strimmer_group_members.group_id and g.is_public = true
  ))
  or (role = 'owner' and user_id = (select auth.uid()) and public.strimmer_is_group_owner(group_id))
  or (role = 'member' and public.strimmer_is_group_manager(group_id))
  or (role = 'admin' and public.strimmer_is_group_owner(group_id))
);

create table if not exists public.strimmer_group_join_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.strimmer_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  message text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null
);
create unique index if not exists strimmer_group_join_requests_one_pending_idx
  on public.strimmer_group_join_requests(group_id,user_id) where status = 'pending';
create index if not exists strimmer_group_join_requests_group_status_idx
  on public.strimmer_group_join_requests(group_id,status,created_at desc);

alter table public.strimmer_group_join_requests enable row level security;
drop policy if exists "Users request access to private groups" on public.strimmer_group_join_requests;
create policy "Users request access to private groups"
on public.strimmer_group_join_requests for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending'
  and reviewed_at is null
  and reviewed_by is null
  and exists (
    select 1 from public.strimmer_groups g
    where g.id = strimmer_group_join_requests.group_id and g.is_public = false
  )
  and not exists (
    select 1 from public.strimmer_group_members m
    where m.group_id = strimmer_group_join_requests.group_id
      and m.user_id = (select auth.uid())
  )
);
drop policy if exists "Requesters and managers view join requests" on public.strimmer_group_join_requests;
create policy "Requesters and managers view join requests"
on public.strimmer_group_join_requests for select to authenticated
using (user_id = (select auth.uid()) or public.strimmer_is_group_manager(group_id));
drop policy if exists "Group managers review join requests" on public.strimmer_group_join_requests;
create policy "Group managers review join requests"
on public.strimmer_group_join_requests for update to authenticated
using (public.strimmer_is_group_manager(group_id) and status = 'pending')
with check (
  public.strimmer_is_group_manager(group_id)
  and status in ('approved','rejected')
  and reviewed_by = (select auth.uid())
  and reviewed_at is not null
);
drop policy if exists "Requesters cancel pending join requests" on public.strimmer_group_join_requests;
create policy "Requesters cancel pending join requests"
on public.strimmer_group_join_requests for delete to authenticated
using (user_id = (select auth.uid()) and status = 'pending');
grant select, insert, update, delete on public.strimmer_group_join_requests to authenticated;