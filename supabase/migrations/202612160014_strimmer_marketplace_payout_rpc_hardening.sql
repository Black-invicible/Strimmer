create or replace function private.request_marketplace_payout_impl(p_amount numeric)
returns public.strimmer_marketplace_payout_requests
language plpgsql
security definer
set search_path=pg_catalog,public,private
as $$
declare v_user uuid:=auth.uid(); v_available numeric(12,2); v_profile_status text; v_request public.strimmer_marketplace_payout_requests%rowtype;
begin
 if v_user is null then raise exception 'Sign in to request a payout.'; end if;
 if p_amount is null or p_amount<=0 or p_amount<>round(p_amount,2) then raise exception 'Enter a valid payout amount.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text,91731));
 select status into v_profile_status from public.strimmer_art_payout_profiles where user_id=v_user;
 if v_profile_status is distinct from 'active' then raise exception 'Set up and verify your bank payout account first in the Art Auction payout settings.'; end if;
 select coalesce((select sum(creator_net) from public.strimmer_marketplace_orders where seller_id=v_user and status='paid'),0)
 - coalesce((select sum(amount) from public.strimmer_marketplace_payout_requests where seller_id=v_user and status in('pending_review','approved','processing','paid','on_hold')),0)
 into v_available;
 if p_amount>v_available then raise exception 'Payout exceeds your available Marketplace earnings (₦%).',to_char(greatest(v_available,0),'FM999,999,999,990.00'); end if;
 insert into public.strimmer_marketplace_payout_requests(seller_id,amount,currency,status) values(v_user,p_amount,'NGN','pending_review') returning * into v_request;
 return v_request;
end; $$;
revoke all on function private.request_marketplace_payout_impl(numeric) from public,anon;
grant execute on function private.request_marketplace_payout_impl(numeric) to authenticated;
create or replace function public.strimmer_request_marketplace_payout(p_amount numeric)
returns public.strimmer_marketplace_payout_requests
language plpgsql
security invoker
set search_path=public,private,pg_temp
as $$
begin
 return private.request_marketplace_payout_impl(p_amount);
end; $$;
revoke all on function public.strimmer_request_marketplace_payout(numeric) from public,anon;
grant execute on function public.strimmer_request_marketplace_payout(numeric) to authenticated;
