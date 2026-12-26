-- Include manual wallet withdrawals in the admin payout-request metric.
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
    'payout_requests',
      (select count(*) from public.creator_payout_requests where status in ('pending','requested'))
      + (select count(*) from public.strimmer_wallet_payout_requests where status in ('requested','processing')),
    'account_reviews', (select count(*) from public.strimmer_account_categories where status = 'pending')
  );
end;
$function$;
