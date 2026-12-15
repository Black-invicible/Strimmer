-- Per-user saved messages for private conversations and community groups.
create table if not exists public.direct_message_stars (
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references public.direct_messages(id) on delete cascade,
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, message_id)
);
create index if not exists direct_message_stars_user_created_idx
  on public.direct_message_stars(user_id, created_at desc);
alter table public.direct_message_stars enable row level security;
drop policy if exists "Users read their own direct message stars" on public.direct_message_stars;
create policy "Users read their own direct message stars" on public.direct_message_stars
for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Conversation participants star messages" on public.direct_message_stars;
create policy "Conversation participants star messages" on public.direct_message_stars
for insert to authenticated with check (
 user_id = (select auth.uid())
 and exists (
  select 1 from public.direct_conversations c
  where c.id = direct_message_stars.conversation_id
    and (c.user_a = (select auth.uid()) or c.user_b = (select auth.uid()))
 )
 and exists (
  select 1 from public.direct_messages m
  where m.id = direct_message_stars.message_id
    and m.conversation_id = direct_message_stars.conversation_id
 )
);
drop policy if exists "Users unstar their direct messages" on public.direct_message_stars;
create policy "Users unstar their direct messages" on public.direct_message_stars
for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, delete on public.direct_message_stars to authenticated;

create table if not exists public.strimmer_group_message_stars (
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references public.strimmer_group_messages(id) on delete cascade,
  group_id uuid not null references public.strimmer_groups(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, message_id)
);
create index if not exists strimmer_group_message_stars_user_created_idx
  on public.strimmer_group_message_stars(user_id, created_at desc);
alter table public.strimmer_group_message_stars enable row level security;
drop policy if exists "Users read their own group message stars" on public.strimmer_group_message_stars;
create policy "Users read their own group message stars" on public.strimmer_group_message_stars
for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Group members star messages" on public.strimmer_group_message_stars;
create policy "Group members star messages" on public.strimmer_group_message_stars
for insert to authenticated with check (
 user_id = (select auth.uid())
 and exists (
  select 1 from public.strimmer_group_members gm
  where gm.group_id = strimmer_group_message_stars.group_id
    and gm.user_id = (select auth.uid())
 )
 and exists (
  select 1 from public.strimmer_group_messages m
  where m.id = strimmer_group_message_stars.message_id
    and m.group_id = strimmer_group_message_stars.group_id
 )
);
drop policy if exists "Users unstar their group messages" on public.strimmer_group_message_stars;
create policy "Users unstar their group messages" on public.strimmer_group_message_stars
for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, delete on public.strimmer_group_message_stars to authenticated;
