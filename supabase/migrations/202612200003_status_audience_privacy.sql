-- Per-status audience controls.
alter table public.strimmer_statuses
  add column if not exists visibility text not null default 'everyone'
  check (visibility in ('everyone','followers','selected'));

create table if not exists public.strimmer_status_audience (
  status_id uuid not null references public.strimmer_statuses(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(status_id, member_id)
);
create index if not exists strimmer_status_audience_member_idx
  on public.strimmer_status_audience(member_id, status_id);
alter table public.strimmer_status_audience enable row level security;
drop policy if exists "Status owners manage audience" on public.strimmer_status_audience;
create policy "Status owners manage audience"
  on public.strimmer_status_audience for all to authenticated
  using (exists(select 1 from public.strimmer_statuses s where s.id=status_id and s.user_id=(select auth.uid())))
  with check (exists(select 1 from public.strimmer_statuses s where s.id=status_id and s.user_id=(select auth.uid())));
drop policy if exists "Selected members can see their audience entry" on public.strimmer_status_audience;
create policy "Selected members can see their audience entry"
  on public.strimmer_status_audience for select to authenticated
  using (member_id=(select auth.uid()));

-- Replace the broad active-status policy with the selected audience rules.
drop policy if exists "Members read active Strimmer statuses" on public.strimmer_statuses;
create policy "Members read statuses shared with them"
  on public.strimmer_statuses for select to authenticated
  using (
    expires_at > now()
    and (
      user_id=(select auth.uid())
      or (
        not exists(select 1 from public.strimmer_user_blocks b
          where (b.blocker_id=user_id and b.blocked_id=(select auth.uid()))
             or (b.blocker_id=(select auth.uid()) and b.blocked_id=user_id))
        and (
          visibility='everyone'
          or (visibility='followers' and exists(
            select 1 from public.creator_follows f
            where f.follower_id=(select auth.uid()) and f.creator_id=user_id
          ))
          or (visibility='selected' and exists(
            select 1 from public.strimmer_status_audience a
            where a.status_id=id and a.member_id=(select auth.uid())
          ))
        )
      )
    )
  );

-- Private media must enforce the same audience as the status row.
drop policy if exists "Members view active status media" on storage.objects;
create policy "Members view status media shared with them"
  on storage.objects for select to authenticated
  using (
    bucket_id='strimmer-statuses'
    and exists(
      select 1 from public.strimmer_statuses s
      where s.media_path=objects.name and s.expires_at>now()
        and (
          s.user_id=(select auth.uid())
          or (
            not exists(select 1 from public.strimmer_user_blocks b
              where (b.blocker_id=s.user_id and b.blocked_id=(select auth.uid()))
                 or (b.blocker_id=(select auth.uid()) and b.blocked_id=s.user_id))
            and (
              s.visibility='everyone'
              or (s.visibility='followers' and exists(
                select 1 from public.creator_follows f
                where f.follower_id=(select auth.uid()) and f.creator_id=s.user_id
              ))
              or (s.visibility='selected' and exists(
                select 1 from public.strimmer_status_audience a
                where a.status_id=s.id and a.member_id=(select auth.uid())
              ))
            )
          )
        )
    )
  );
