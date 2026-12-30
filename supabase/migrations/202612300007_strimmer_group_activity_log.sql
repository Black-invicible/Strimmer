create table if not exists public.strimmer_group_activity (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.strimmer_groups(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (char_length(action) between 2 and 80),
  target_user_id uuid references auth.users(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists strimmer_group_activity_group_created_idx on public.strimmer_group_activity(group_id, created_at desc);
alter table public.strimmer_group_activity enable row level security;
drop policy if exists "Group members record activity" on public.strimmer_group_activity;
create policy "Group members record activity"
on public.strimmer_group_activity for insert to authenticated
with check (
 actor_id = (select auth.uid())
 and exists (select 1 from public.strimmer_group_members m where m.group_id = strimmer_group_activity.group_id and m.user_id = (select auth.uid()))
);
drop policy if exists "Group managers view activity" on public.strimmer_group_activity;
create policy "Group managers view activity"
on public.strimmer_group_activity for select to authenticated
using (public.strimmer_is_group_manager(group_id));
grant select, insert on public.strimmer_group_activity to authenticated;