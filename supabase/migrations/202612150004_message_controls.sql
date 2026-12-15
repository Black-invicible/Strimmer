-- Strimmer message controls: replies, edits, soft deletes and pins
alter table public.direct_messages
  add column if not exists reply_to_message_id uuid references public.direct_messages(id) on delete set null,
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz,
  add column if not exists pinned_at timestamptz;

alter table public.strimmer_group_messages
  add column if not exists reply_to_message_id uuid references public.strimmer_group_messages(id) on delete set null,
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz,
  add column if not exists pinned_at timestamptz;

drop policy if exists "senders edit own direct messages" on public.direct_messages;
create policy "senders edit own direct messages" on public.direct_messages
for update to authenticated
using (sender_id = (select auth.uid()))
with check (sender_id = (select auth.uid()));

drop policy if exists "participants pin direct messages" on public.direct_messages;
create policy "participants pin direct messages" on public.direct_messages
for update to authenticated
using (exists (
  select 1 from public.direct_conversations c
  where c.id = direct_messages.conversation_id
    and (c.user_a = (select auth.uid()) or c.user_b = (select auth.uid()))
))
with check (exists (
  select 1 from public.direct_conversations c
  where c.id = direct_messages.conversation_id
    and (c.user_a = (select auth.uid()) or c.user_b = (select auth.uid()))
));

drop policy if exists "group senders edit own messages" on public.strimmer_group_messages;
create policy "group senders edit own messages" on public.strimmer_group_messages
for update to authenticated
using (sender_id = (select auth.uid()) and exists (
  select 1 from public.strimmer_group_members m
  where m.group_id = strimmer_group_messages.group_id and m.user_id = (select auth.uid())
))
with check (sender_id = (select auth.uid()) and exists (
  select 1 from public.strimmer_group_members m
  where m.group_id = strimmer_group_messages.group_id and m.user_id = (select auth.uid())
));

drop policy if exists "group members pin messages" on public.strimmer_group_messages;
create policy "group members pin messages" on public.strimmer_group_messages
for update to authenticated
using (exists (
  select 1 from public.strimmer_group_members m
  where m.group_id = strimmer_group_messages.group_id and m.user_id = (select auth.uid())
))
with check (exists (
  select 1 from public.strimmer_group_members m
  where m.group_id = strimmer_group_messages.group_id and m.user_id = (select auth.uid())
));

revoke update on public.direct_messages from anon, authenticated;
grant update (read_at, delivered_at, body, edited_at, deleted_at, pinned_at) on public.direct_messages to authenticated;

revoke update on public.strimmer_group_messages from anon, authenticated;
grant update (body, edited_at, deleted_at, pinned_at) on public.strimmer_group_messages to authenticated;
