-- Break the recursive group-members RLS chain that blocked Storage signed URLs.
create or replace function public.strimmer_is_group_manager(target_group uuid)
returns boolean
language plpgsql stable security definer
set search_path = public, pg_temp
set row_security = off
as $function$
begin
  return exists (
    select 1 from public.strimmer_groups g
    where g.id = target_group and g.created_by = (select auth.uid())
  ) or exists (
    select 1 from public.strimmer_group_members m
    where m.group_id = target_group
      and m.user_id = (select auth.uid())
      and m.role in ('owner', 'admin')
  );
end;
$function$;

create or replace function public.strimmer_is_group_owner(target_group uuid)
returns boolean
language plpgsql stable security definer
set search_path = public, pg_temp
set row_security = off
as $function$
begin
  return exists (
    select 1 from public.strimmer_groups g
    where g.id = target_group and g.created_by = (select auth.uid())
  );
end;
$function$;

create or replace function public.strimmer_is_group_public(target_group uuid)
returns boolean
language plpgsql stable security definer
set search_path = public, pg_temp
set row_security = off
as $function$
begin
  return exists (
    select 1 from public.strimmer_groups g
    where g.id = target_group and g.is_public = true
  );
end;
$function$;

drop policy if exists "Members can view public group rosters" on public.strimmer_group_members;
create policy "Members can view public group rosters"
on public.strimmer_group_members
for select to authenticated
using (
  user_id = (select auth.uid())
  or public.strimmer_is_group_manager(group_id)
  or public.strimmer_is_group_public(group_id)
);

create or replace function public.strimmer_admin_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $function$
begin
  if not exists (
    select 1 from public.strimmer_admin_users a
    where a.user_id = (select auth.uid())
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'members', (select count(*) from public.profiles),
    'posts', (select count(*) from public.social_posts),
    'active_statuses', (select count(*) from public.strimmer_statuses where expires_at > now()),
    'pending_creations', (select count(*) from public.creations where review_status = 'pending'),
    'reports', (select count(*) from public.strimmer_user_reports),
    'feedback', (select count(*) from public.strimmer_feedback),
    'marketplace_orders', (select count(*) from public.strimmer_marketplace_orders),
    'paid_gifts', (select count(*) from public.stream_gifts where payment_status = 'paid'),
    'payout_requests', (select count(*) from public.creator_payout_requests where status in ('pending','requested')),
    'account_reviews', (select count(*) from public.strimmer_account_categories where status = 'pending')
  );
end;
$function$;

grant execute on function public.strimmer_admin_dashboard() to authenticated;

revoke all on function public.strimmer_admin_dashboard() from public, anon;
grant execute on function public.strimmer_admin_dashboard() to authenticated;
revoke all on function public.strimmer_is_group_manager(uuid) from public, anon;
revoke all on function public.strimmer_is_group_owner(uuid) from public, anon;
revoke all on function public.strimmer_is_group_public(uuid) from public, anon;
grant execute on function public.strimmer_is_group_manager(uuid) to authenticated;
grant execute on function public.strimmer_is_group_owner(uuid) to authenticated;
grant execute on function public.strimmer_is_group_public(uuid) to authenticated;
