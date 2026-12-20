-- Break the RLS cycle: audience-owner checks must not re-enter the statuses SELECT policy.
create or replace function public.strimmer_is_status_owner(p_status_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1 from public.strimmer_statuses s
    where s.id = p_status_id and s.user_id = (select auth.uid())
  );
$$;
revoke all on function public.strimmer_is_status_owner(uuid) from public;
grant execute on function public.strimmer_is_status_owner(uuid) to authenticated;

drop policy if exists "Status owners manage audience" on public.strimmer_status_audience;
create policy "Status owners manage audience"
  on public.strimmer_status_audience
  for all to authenticated
  using (public.strimmer_is_status_owner(status_id))
  with check (public.strimmer_is_status_owner(status_id));

-- Selected members only need to see their own audience entries; this policy
-- intentionally does not query strimmer_statuses.
drop policy if exists "Selected members can see their audience entry" on public.strimmer_status_audience;
create policy "Selected members can see their audience entry"
  on public.strimmer_status_audience
  for select to authenticated
  using (member_id = (select auth.uid()));
