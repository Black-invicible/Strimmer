-- Make status view receipts reliable for members who are allowed to view a live status.
-- The helper checks only the target status and returns a boolean; it does not expose status data.
create or replace function public.strimmer_can_record_status_view(p_status_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.strimmer_statuses s
      where s.id = p_status_id
        and s.expires_at > now()
        and s.user_id <> (select auth.uid())
    );
$$;

revoke all on function public.strimmer_can_record_status_view(uuid) from public;
revoke all on function public.strimmer_can_record_status_view(uuid) from anon;
grant execute on function public.strimmer_can_record_status_view(uuid) to authenticated;

drop policy if exists "Members record their own status views" on public.strimmer_status_views;
create policy "Members record their own status views"
  on public.strimmer_status_views
  for insert to authenticated
  with check (
    viewer_id = (select auth.uid())
    and public.strimmer_can_record_status_view(status_id)
  );

-- Upsert checks SELECT access to the conflicting row before applying UPDATE.
drop policy if exists "Members can read their own status view receipts" on public.strimmer_status_views;
create policy "Members can read their own status view receipts"
  on public.strimmer_status_views
  for select to authenticated
  using (viewer_id = (select auth.uid()));
