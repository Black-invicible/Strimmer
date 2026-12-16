alter table public.strimmer_marketplace_payout_requests
 add column if not exists transfer_reference text,
 add column if not exists transfer_code text,
 add column if not exists transfer_status text,
 add column if not exists transfer_initiated_at timestamptz,
 add column if not exists transfer_completed_at timestamptz;
create unique index if not exists strimmer_marketplace_payout_transfer_reference_uidx on public.strimmer_marketplace_payout_requests(transfer_reference) where transfer_reference is not null;
create or replace function private.strimmer_admin_update_marketplace_payout_impl(p_request_id uuid,p_status text,p_admin_note text,p_transfer_reference text)
returns public.strimmer_marketplace_payout_requests language plpgsql security definer set search_path='' as $$
declare v_admin uuid:=auth.uid(); v_req public.strimmer_marketplace_payout_requests%rowtype;
begin
 if v_admin is null or not exists(select 1 from public.strimmer_admin_users a where a.user_id=v_admin) then raise exception 'Administrator access required.'; end if;
 select * into v_req from public.strimmer_marketplace_payout_requests where id=p_request_id for update;
 if not found then raise exception 'Marketplace payout request not found.'; end if;
 if not (v_req.status='pending_review' and p_status in ('approved','rejected')) then raise exception 'Only pending requests can be approved or rejected here. Transfers and paid status are managed by Paystack verification.'; end if;
 update public.strimmer_marketplace_payout_requests set status=p_status,admin_note=left(nullif(trim(coalesce(p_admin_note,'')),''),1000),processed_at=case when p_status='rejected' then now() else processed_at end,updated_at=now() where id=p_request_id returning * into v_req;
 return v_req;
end; $$;
revoke all on function private.strimmer_admin_update_marketplace_payout_impl(uuid,text,text,text) from public,anon;
grant execute on function private.strimmer_admin_update_marketplace_payout_impl(uuid,text,text,text) to authenticated;
