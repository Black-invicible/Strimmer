-- Move privileged Marketplace payout operations into the non-exposed private schema.
grant usage on schema private to authenticated;
create or replace function private.strimmer_admin_list_marketplace_payouts_impl()
returns table(request_id uuid,seller_id uuid,creator_username text,creator_display_name text,amount numeric,currency text,status text,admin_note text,transfer_reference text,requested_at timestamptz,processed_at timestamptz,bank_name text,account_name text,account_last4 text,payout_account_status text)
language plpgsql security definer set search_path='' as $$
declare v_admin uuid:=auth.uid();
begin
 if v_admin is null or not exists(select 1 from public.strimmer_admin_users a where a.user_id=v_admin) then raise exception 'Administrator access required.'; end if;
 return query select r.id,r.seller_id,p.username,p.display_name,r.amount,r.currency,r.status,r.admin_note,r.provider_transfer_code,r.requested_at,r.processed_at,b.bank_name,b.account_name,b.account_last4,b.status from public.strimmer_marketplace_payout_requests r left join public.profiles p on p.id=r.seller_id left join public.strimmer_art_payout_profiles b on b.user_id=r.seller_id order by case r.status when 'pending_review' then 0 when 'approved' then 1 when 'processing' then 2 else 3 end,r.requested_at desc limit 250;
end; $$;
revoke all on function private.strimmer_admin_list_marketplace_payouts_impl() from public,anon;
grant execute on function private.strimmer_admin_list_marketplace_payouts_impl() to authenticated;
create or replace function private.strimmer_admin_update_marketplace_payout_impl(p_request_id uuid,p_status text,p_admin_note text,p_transfer_reference text)
returns public.strimmer_marketplace_payout_requests language plpgsql security definer set search_path='' as $$
declare v_admin uuid:=auth.uid(); v_req public.strimmer_marketplace_payout_requests%rowtype;
begin
 if v_admin is null or not exists(select 1 from public.strimmer_admin_users a where a.user_id=v_admin) then raise exception 'Administrator access required.'; end if;
 select * into v_req from public.strimmer_marketplace_payout_requests where id=p_request_id for update;
 if not found then raise exception 'Marketplace payout request not found.'; end if;
 if not ((v_req.status='pending_review' and p_status in ('approved','rejected')) or (v_req.status='approved' and p_status in ('processing','rejected')) or (v_req.status='processing' and p_status in ('paid','failed'))) then raise exception 'That payout status transition is not allowed.'; end if;
 if p_status='paid' and nullif(trim(coalesce(p_transfer_reference,'')),'') is null then raise exception 'A verified transfer reference is required before marking this payout paid.'; end if;
 if p_status='paid' and v_req.provider_transfer_code is not null and v_req.provider_transfer_code<>trim(p_transfer_reference) then raise exception 'Transfer reference does not match the reference recorded for this request.'; end if;
 update public.strimmer_marketplace_payout_requests set status=p_status,admin_note=left(nullif(trim(coalesce(p_admin_note,'')),''),1000),provider_transfer_code=case when p_status in ('processing','paid') then left(nullif(trim(coalesce(p_transfer_reference,'')),''),160) else provider_transfer_code end,processed_at=case when p_status in ('paid','rejected','failed') then now() else processed_at end,updated_at=now() where id=p_request_id returning * into v_req;
 return v_req;
end; $$;
revoke all on function private.strimmer_admin_update_marketplace_payout_impl(uuid,text,text,text) from public,anon;
grant execute on function private.strimmer_admin_update_marketplace_payout_impl(uuid,text,text,text) to authenticated;
create or replace function public.strimmer_admin_list_marketplace_payouts()
returns table(request_id uuid,seller_id uuid,creator_username text,creator_display_name text,amount numeric,currency text,status text,admin_note text,transfer_reference text,requested_at timestamptz,processed_at timestamptz,bank_name text,account_name text,account_last4 text,payout_account_status text)
language sql security invoker set search_path='' as $$ select * from private.strimmer_admin_list_marketplace_payouts_impl(); $$;
create or replace function public.strimmer_admin_update_marketplace_payout(p_request_id uuid,p_status text,p_admin_note text default null,p_transfer_reference text default null)
returns public.strimmer_marketplace_payout_requests language sql security invoker set search_path='' as $$ select private.strimmer_admin_update_marketplace_payout_impl(p_request_id,p_status,p_admin_note,p_transfer_reference); $$;
revoke all on function public.strimmer_admin_list_marketplace_payouts() from public,anon;
revoke all on function public.strimmer_admin_update_marketplace_payout(uuid,text,text,text) from public,anon;
grant execute on function public.strimmer_admin_list_marketplace_payouts() to authenticated;
grant execute on function public.strimmer_admin_update_marketplace_payout(uuid,text,text,text) to authenticated;
