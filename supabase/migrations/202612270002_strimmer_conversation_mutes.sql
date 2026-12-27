create table if not exists public.strimmer_conversation_mutes (
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
alter table public.strimmer_conversation_mutes enable row level security;
create policy "Members can view their own conversation mutes"
on public.strimmer_conversation_mutes for select to authenticated
using (user_id = (select auth.uid()));
create policy "Members can mute conversations they belong to"
on public.strimmer_conversation_mutes for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.direct_conversations c
    where c.id = conversation_id
      and (c.user_a = (select auth.uid()) or c.user_b = (select auth.uid()))
  )
);
create policy "Members can unmute their own conversations"
on public.strimmer_conversation_mutes for delete to authenticated
using (user_id = (select auth.uid()));
grant select, insert, delete on public.strimmer_conversation_mutes to authenticated;
