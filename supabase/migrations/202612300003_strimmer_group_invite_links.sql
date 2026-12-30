create table if not exists public.strimmer_group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.strimmer_groups(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  token uuid not null unique,
  expires_at timestamptz not null,
  max_uses integer not null default 100 check (max_uses between 1 and 500),
  uses integer not null default 0 check (uses >= 0),
  created_at timestamptz not null default now()
);
create index if not exists strimmer_group_invites_group_idx on public.strimmer_group_invites(group_id, created_at desc);
alter table public.strimmer_group_invites enable row level security;
drop policy if exists "Group managers create invitations" on public.strimmer_group_invites;
create policy "Group managers create invitations" on public.strimmer_group_invites for insert to authenticated with check (created_by = (select auth.uid()) and public.strimmer_is_group_manager(group_id));
drop policy if exists "Group managers view invitations" on public.strimmer_group_invites;
create policy "Group managers view invitations" on public.strimmer_group_invites for select to authenticated using (public.strimmer_is_group_manager(group_id));
create or replace function public.strimmer_redeem_group_invite(invite_token uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  invite_row public.strimmer_group_invites%rowtype;
  member_id uuid;
begin
  member_id := auth.uid();
  if member_id is null then raise exception 'Sign in to join this group.'; end if;
  select * into invite_row from public.strimmer_group_invites where token = invite_token for update;
  if not found then raise exception 'This invitation link is invalid.'; end if;
  if invite_row.expires_at <= now() then raise exception 'This invitation link has expired.'; end if;
  if invite_row.uses >= invite_row.max_uses then raise exception 'This invitation link has reached its use limit.'; end if;
  insert into public.strimmer_group_members(group_id, user_id, role) values (invite_row.group_id, member_id, 'member') on conflict (group_id, user_id) do nothing;
  update public.strimmer_group_invites set uses = uses + 1 where id = invite_row.id;
  return invite_row.group_id;
end;
$$;
revoke all on function public.strimmer_redeem_group_invite(uuid) from public;
grant execute on function public.strimmer_redeem_group_invite(uuid) to authenticated;