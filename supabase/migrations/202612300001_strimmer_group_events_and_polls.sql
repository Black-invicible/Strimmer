create table if not exists public.strimmer_group_events (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.strimmer_groups(id) on delete cascade,
 created_by uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(trim(title)) between 3 and 120),
 details text not null default '' check (char_length(details) <= 2000),
 starts_at timestamptz not null,
 location text not null default '' check (char_length(location) <= 240),
 created_at timestamptz not null default now()
);
create index if not exists strimmer_group_events_group_start_idx on public.strimmer_group_events(group_id, starts_at);
alter table public.strimmer_group_events enable row level security;
create policy "Group members view events" on public.strimmer_group_events for select to authenticated using (exists (select 1 from public.strimmer_group_members m where m.group_id = strimmer_group_events.group_id and m.user_id = (select auth.uid())));
create policy "Group managers create events" on public.strimmer_group_events for insert to authenticated with check (created_by = (select auth.uid()) and public.strimmer_is_group_manager(group_id));
create policy "Event creators manage events" on public.strimmer_group_events for update to authenticated using (created_by = (select auth.uid()) and public.strimmer_is_group_manager(group_id)) with check (created_by = (select auth.uid()) and public.strimmer_is_group_manager(group_id));
create policy "Event creators delete events" on public.strimmer_group_events for delete to authenticated using (created_by = (select auth.uid()) and public.strimmer_is_group_manager(group_id));
create table if not exists public.strimmer_group_polls (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.strimmer_groups(id) on delete cascade,
 created_by uuid not null references auth.users(id) on delete cascade,
 question text not null check (char_length(trim(question)) between 5 and 240),
 options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 8),
 closes_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists strimmer_group_polls_group_created_idx on public.strimmer_group_polls(group_id, created_at desc);
alter table public.strimmer_group_polls enable row level security;
create policy "Group members view polls" on public.strimmer_group_polls for select to authenticated using (exists (select 1 from public.strimmer_group_members m where m.group_id = strimmer_group_polls.group_id and m.user_id = (select auth.uid())));
create policy "Group managers create polls" on public.strimmer_group_polls for insert to authenticated with check (created_by = (select auth.uid()) and public.strimmer_is_group_manager(group_id));
create table if not exists public.strimmer_group_poll_votes (
 poll_id uuid not null references public.strimmer_group_polls(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 option_index integer not null check (option_index between 0 and 7),
 created_at timestamptz not null default now(),
 primary key (poll_id, user_id)
);
alter table public.strimmer_group_poll_votes enable row level security;
create policy "Group members view poll votes" on public.strimmer_group_poll_votes for select to authenticated using (exists (select 1 from public.strimmer_group_polls p join public.strimmer_group_members m on m.group_id = p.group_id where p.id = strimmer_group_poll_votes.poll_id and m.user_id = (select auth.uid())));
create policy "Members vote in group polls" on public.strimmer_group_poll_votes for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.strimmer_group_polls p join public.strimmer_group_members m on m.group_id = p.group_id where p.id = strimmer_group_poll_votes.poll_id and m.user_id = (select auth.uid())) and exists (select 1 from public.strimmer_group_polls p where p.id = strimmer_group_poll_votes.poll_id and (p.closes_at is null or p.closes_at > now())));
grant select, insert, update, delete on public.strimmer_group_events to authenticated;
grant select, insert on public.strimmer_group_polls to authenticated;
grant select, insert on public.strimmer_group_poll_votes to authenticated;