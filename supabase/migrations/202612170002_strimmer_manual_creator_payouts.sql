-- Manual creator payouts: request inside Strimmer, then admins pay externally and record completion.
begin;
create or replace function private.request_marketplace_payout_impl(p_amount numeric)
returns public.strimmer_marketplace_payout_requests
language plpgsql security definer set search_path=pg_catalog,public,private
as $$
declare v_user uuid:=auth.uid(); v_available numeric(12,2); v_request public.strimmer_marketplace_payout_requests%rowtype;
begin
 if v_user is null then raise exception 'Sign in to request a payout.'; end if;
 if p_amount is null or p_amount<=0 or p_amount<>round(p_amount,2) then raise exception 'Enter a valid payout amount.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text,91731));
 select coalesce((select sum(creator_net) from public.strimmer_marketplace_orders where seller_id=v_user and status='paid'),0)
  +coalesce((select sum(creator_net) from public.strimmer_chapter_orders where seller_id=v_user and status='paid'),0)
  -coalesce((select sum(amount) from public.strimmer_marketplace_payout_requests where seller_id=v_user and status in('pending_review','approved','processing','paid','on_hold')),0)
 into v_available;
 if p_amount>v_available then raise exception 'Payout exceeds your available Marketplace earnings (₦%).',to_char(greatest(v_available,0),'FM999,999,999,990.00'); end if;
 insert into public.strimmer_marketplace_payout_requests(seller_id,amount,currency,status)
 values(v_user,p_amount,'NGN','pending_review') returning * into v_request;
 return v_request;
end; $$;

create or replace function private.strimmer_admin_update_marketplace_payout_impl(
 p_request_id uuid,p_status text,p_admin_note text,p_transfer_reference text
) returns public.strimmer_marketplace_payout_requests
language plpgsql security definer set search_path=''
as $$
declare v_admin uuid:=auth.uid(); v_req public.strimmer_marketplace_payout_requests%rowtype;
begin
 if v_admin is null or not exists(select 1 from public.strimmer_admin_users a where a.user_id=v_admin) then raise exception 'Administrator access required.'; end if;
 select * into v_req from public.strimmer_marketplace_payout_requests where id=p_request_id for update;
 if not found then raise exception 'Marketplace payout request not found.'; end if;
 if v_req.status='pending_review' and p_status in ('approved','rejected') then
  update public.strimmer_marketplace_payout_requests set status=p_status,
   admin_note=left(nullif(trim(coalesce(p_admin_note,'')),''),1000),
   processed_at=case when p_status='rejected' then now() else processed_at end,updated_at=now()
  where id=p_request_id returning * into v_req;
 elsif v_req.status='approved' and p_status='paid' then
  if nullif(trim(coalesce(p_transfer_reference,'')),'') is null then raise exception 'Enter the OPay or bank transfer reference before marking this payout paid.'; end if;
  update public.strimmer_marketplace_payout_requests set status='paid',
   transfer_reference=left(trim(p_transfer_reference),120),
   transfer_status='manual_confirmed',transfer_completed_at=now(),processed_at=now(),
   admin_note=left(nullif(trim(coalesce(p_admin_note,'')),''),1000),updated_at=now()
  where id=p_request_id returning * into v_req;
 else
  raise exception 'Invalid payout status transition. Review requests first, then mark approved requests paid after sending the transfer.';
 end if;
 return v_req;
end; $$;
commit;