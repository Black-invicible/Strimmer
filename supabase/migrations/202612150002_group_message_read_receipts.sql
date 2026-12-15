-- Group message delivery and read receipts.
create table if not exists public.strimmer_group_message_reads (
  message_id uuid not null references public.strimmer_group_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  delivered_at timestamptz not null default now(),
  read_at timestamptz,
  group_id uuid not null references public.strimmer_groups(id) on delete cascade,
  primary key (message_id,user_id)
);
alter table public.strimmer_group_message_reads enable row level security;
create index if not exists strimmer_group_message_reads_user_idx
  on public.strimmer_group_message_reads(user_id,read_at);
create index if not exists strimmer_group_message_reads_group_idx
  on public.strimmer_group_message_reads(group_id,message_id);
drop policy if exists "Group members view message receipts" on public.strimmer_group_message_reads;
create policy "Group members view message receipts"
on public.strimmer_group_message_reads for select to authenticated
using (exists (
  select 1 from public.strimmer_group_members me
  where me.group_id=strimmer_group_message_reads.group_id
    and me.user_id=(select auth.uid())
));
drop policy if exists "Members record their own delivery" on public.strimmer_group_message_reads;
create policy "Members record their own delivery"
on public.strimmer_group_message_reads for insert to authenticated
with check (
  user_id=(select auth.uid())
  and exists (
    select 1 from public.strimmer_group_messages gm
    join public.strimmer_group_members me on me.group_id=gm.group_id
    where gm.id=strimmer_group_message_reads.message_id
      and gm.group_id=strimmer_group_message_reads.group_id
      and me.user_id=(select auth.uid())
      and gm.sender_id <> (select auth.uid())
  )
);
drop policy if exists "Members update their own read receipt" on public.strimmer_group_message_reads;
create policy "Members update their own read receipt"
on public.strimmer_group_message_reads for update to authenticated
using (
  user_id=(select auth.uid())
  and exists (
    select 1 from public.strimmer_group_members me
    where me.group_id=strimmer_group_message_reads.group_id
      and me.user_id=(select auth.uid())
  )
)
with check (
  user_id=(select auth.uid())
  and exists (
    select 1 from public.strimmer_group_members me
    where me.group_id=strimmer_group_message_reads.group_id
      and me.user_id=(select auth.uid())
  )
);
grant select on public.strimmer_group_message_reads to authenticated;
revoke insert, update on public.strimmer_group_message_reads from authenticated;
grant insert (message_id,group_id,user_id) on public.strimmer_group_message_reads to authenticated;
grant update (read_at) on public.strimmer_group_message_reads to authenticated;
do $
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime'
      and schemaname='public'
      and tablename='strimmer_group_message_reads'
  ) then
    alter publication supabase_realtime
      add table public.strimmer_group_message_reads;
  end if;
end $;
