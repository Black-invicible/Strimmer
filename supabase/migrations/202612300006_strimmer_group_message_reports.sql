create table if not exists public.strimmer_group_message_reports (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.strimmer_groups(id) on delete cascade,
  message_id uuid not null,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (char_length(reason) between 2 and 80),
  details text,
  status text not null default 'open' check (status in ('open','reviewed','dismissed')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint strimmer_group_message_reports_one_per_reporter unique (message_id, reporter_id),
  constraint strimmer_group_message_reports_not_self check (reporter_id <> reported_user_id)
);
alter table public.strimmer_group_message_reports enable row level security;
drop policy if exists "Group members submit message reports" on public.strimmer_group_message_reports;
create policy "Group members submit message reports"
on public.strimmer_group_message_reports for insert to authenticated
with check (
  reporter_id = (select auth.uid())
  and exists (
    select 1 from public.strimmer_group_members m
    where m.group_id = strimmer_group_message_reports.group_id
      and m.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.strimmer_group_messages gm
    where gm.id = strimmer_group_message_reports.message_id
      and gm.group_id = strimmer_group_message_reports.group_id
      and gm.sender_id = strimmer_group_message_reports.reported_user_id
  )
);
drop policy if exists "Group managers view message reports" on public.strimmer_group_message_reports;
create policy "Group managers view message reports"
on public.strimmer_group_message_reports for select to authenticated
using (public.strimmer_is_group_manager(group_id));
drop policy if exists "Group managers update message reports" on public.strimmer_group_message_reports;
create policy "Group managers update message reports"
on public.strimmer_group_message_reports for update to authenticated
using (public.strimmer_is_group_manager(group_id))
with check (public.strimmer_is_group_manager(group_id) and reviewed_by = (select auth.uid()));
grant select, insert, update on public.strimmer_group_message_reports to authenticated;
