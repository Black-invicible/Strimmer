alter table public.strimmer_group_members
  add column if not exists posting_restricted_until timestamptz,
  add column if not exists posting_restriction_reason text;

drop policy if exists "Group managers manage member posting restrictions" on public.strimmer_group_members;
create policy "Group managers manage member posting restrictions"
on public.strimmer_group_members
for update
to authenticated
using (
  public.strimmer_is_group_manager(group_id)
  and role = 'member'
)
with check (
  public.strimmer_is_group_manager(group_id)
  and role = 'member'
);

drop policy if exists "Group members send messages" on public.strimmer_group_messages;
create policy "Group members send messages"
on public.strimmer_group_messages
for insert
to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1
    from public.strimmer_group_members m
    where m.group_id = strimmer_group_messages.group_id
      and m.user_id = (select auth.uid())
      and (
        m.posting_restricted_until is null
        or m.posting_restricted_until <= now()
      )
  )
);
