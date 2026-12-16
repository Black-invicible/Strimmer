-- Build 7: restricted art-auction administration.
-- Admin identity is the server-managed allowlist row, never user-editable metadata.
grant select on public.strimmer_art_payout_profiles, public.strimmer_art_payout_requests, public.strimmer_art_disputes, public.strimmer_art_auctions, public.strimmer_art_bids to authenticated;

drop policy if exists "Admins can view art payout profiles" on public.strimmer_art_payout_profiles;
create policy "Admins can view art payout profiles" on public.strimmer_art_payout_profiles for select to authenticated using (exists(select 1 from public.strimmer_admin_users au where au.user_id=(select auth.uid())));
drop policy if exists "Admins can view art payout requests" on public.strimmer_art_payout_requests;
create policy "Admins can view art payout requests" on public.strimmer_art_payout_requests for select to authenticated using (exists(select 1 from public.strimmer_admin_users au where au.user_id=(select auth.uid())));
drop policy if exists "Admins can update art payout requests" on public.strimmer_art_payout_requests;
create policy "Admins can update art payout requests" on public.strimmer_art_payout_requests for update to authenticated using (exists(select 1 from public.strimmer_admin_users au where au.user_id=(select auth.uid()))) with check (exists(select 1 from public.strimmer_admin_users au where au.user_id=(select auth.uid())));
drop policy if exists "Admins can view art disputes" on public.strimmer_art_disputes;
create policy "Admins can view art disputes" on public.strimmer_art_disputes for select to authenticated using (exists(select 1 from public.strimmer_admin_users au where au.user_id=(select auth.uid())));
drop policy if exists "Admins can update art disputes" on public.strimmer_art_disputes;
create policy "Admins can update art disputes" on public.strimmer_art_disputes for update to authenticated using (exists(select 1 from public.strimmer_admin_users au where au.user_id=(select auth.uid()))) with check (exists(select 1 from public.strimmer_admin_users au where au.user_id=(select auth.uid())));
drop policy if exists "Admins can update art auctions" on public.strimmer_art_auctions;
create policy "Admins can update art auctions" on public.strimmer_art_auctions for update to authenticated using (exists(select 1 from public.strimmer_admin_users au where au.user_id=(select auth.uid()))) with check (exists(select 1 from public.strimmer_admin_users au where au.user_id=(select auth.uid())));
grant update(status,admin_note,provider_transfer_code,processed_at,updated_at) on public.strimmer_art_payout_requests to authenticated;
grant update(status,resolution_note,updated_at,resolved_at) on public.strimmer_art_disputes to authenticated;
grant update(status,highest_bid_id,highest_bid_amount,winner_id,payment_deadline,updated_at) on public.strimmer_art_auctions to authenticated;

create or replace function public.strimmer_admin_update_art_payout(p_request_id uuid,p_status text,p_admin_note text default null,p_transfer_code text default null)
returns public.strimmer_art_payout_requests language plpgsql security invoker set search_path=''
as $$
declare v_req public.strimmer_art_payout_requests%rowtype; v_admin uuid:=auth.uid();
begin
 if v_admin is null or not exists(select 1 from public.strimmer_admin_users au where au.user_id=v_admin) then raise exception 'Administrator access required.'; end if;
 select * into v_req from public.strimmer_art_payout_requests where id=p_request_id for update;
 if not found then raise exception 'Payout request not found.'; end if;
 if not ((v_req.status='pending_review' and p_status in ('approved','rejected')) or (v_req.status='approved' and p_status in ('processing','rejected')) or (v_req.status='processing' and p_status in ('paid','failed')) or (v_req.status='on_hold' and p_status='pending_review')) then raise exception 'That payout status transition is not allowed.'; end if;
 if p_status='paid' and nullif(trim(coalesce(p_transfer_code,'')),'') is null then raise exception 'Enter the verified Paystack transfer reference before marking this payout paid.'; end if;
 if p_status='paid' and exists(select 1 from public.strimmer_art_disputes d where d.seller_id=v_req.seller_id and d.status in ('open','under_review')) then raise exception 'This seller has an unresolved dispute. Payout remains on hold.'; end if;
 update public.strimmer_art_payout_requests set status=p_status,admin_note=left(nullif(trim(coalesce(p_admin_note,'')),''),1000),provider_transfer_code=case when p_status='paid' then left(trim(p_transfer_code),160) else provider_transfer_code end,processed_at=case when p_status in ('paid','rejected','failed') then now() else processed_at end,updated_at=now() where id=p_request_id returning * into v_req;
 return v_req;
end; $$;
revoke all on function public.strimmer_admin_update_art_payout(uuid,text,text,text) from public,anon;
grant execute on function public.strimmer_admin_update_art_payout(uuid,text,text,text) to authenticated;

create or replace function public.strimmer_admin_resolve_art_dispute(p_dispute_id uuid,p_status text,p_resolution_note text)
returns public.strimmer_art_disputes language plpgsql security invoker set search_path=''
as $$
declare v_d public.strimmer_art_disputes%rowtype; v_admin uuid:=auth.uid();
begin
 if v_admin is null or not exists(select 1 from public.strimmer_admin_users au where au.user_id=v_admin) then raise exception 'Administrator access required.'; end if;
 if p_status not in ('under_review','resolved_buyer','resolved_seller','closed') then raise exception 'Choose a valid dispute decision.'; end if;
 if p_resolution_note is null or length(trim(p_resolution_note))<5 or length(p_resolution_note)>2000 then raise exception 'Add a resolution note of at least 5 characters.'; end if;
 select * into v_d from public.strimmer_art_disputes where id=p_dispute_id for update;
 if not found then raise exception 'Dispute not found.'; end if;
 if v_d.status not in ('open','under_review') then raise exception 'This dispute has already been resolved.'; end if;
 update public.strimmer_art_disputes set status=p_status,resolution_note=left(trim(p_resolution_note),2000),updated_at=now(),resolved_at=case when p_status in ('resolved_buyer','resolved_seller','closed') then now() else null end where id=p_dispute_id returning * into v_d;
 if p_status in ('resolved_buyer','resolved_seller','closed') then update public.strimmer_art_payout_requests set status='pending_review',updated_at=now(),admin_note=concat_ws(E'\\n',nullif(admin_note,''),'Dispute ',v_d.id,' resolved: ',p_status) where seller_id=v_d.seller_id and status='on_hold'; end if;
 return v_d;
end; $$;
revoke all on function public.strimmer_admin_resolve_art_dispute(uuid,text,text) from public,anon;
grant execute on function public.strimmer_admin_resolve_art_dispute(uuid,text,text) to authenticated;

create or replace function public.strimmer_admin_reassign_expired_art_auction(p_auction_id uuid)
returns public.strimmer_art_auctions language plpgsql security invoker set search_path=''
as $$
declare v_admin uuid:=auth.uid(); v_a public.strimmer_art_auctions%rowtype; v_next record;
begin
 if v_admin is null or not exists(select 1 from public.strimmer_admin_users au where au.user_id=v_admin) then raise exception 'Administrator access required.'; end if;
 select * into v_a from public.strimmer_art_auctions where id=p_auction_id for update;
 if not found then raise exception 'Auction not found.'; end if;
 if v_a.status<>'awaiting_payment' or v_a.payment_deadline is null or v_a.payment_deadline>now() then raise exception 'This auction has not passed its winner payment deadline.'; end if;
 select b.id,b.bidder_id,b.amount into v_next from public.strimmer_art_bids b where b.auction_id=p_auction_id and b.bidder_id<>v_a.winner_id order by b.amount desc,b.created_at asc limit 1;
 if found then update public.strimmer_art_auctions set highest_bid_id=v_next.id,highest_bid_amount=v_next.amount,winner_id=v_next.bidder_id,payment_deadline=now()+interval '48 hours',status='awaiting_payment',updated_at=now() where id=p_auction_id returning * into v_a;
 else update public.strimmer_art_auctions set status='ended',winner_id=null,highest_bid_id=null,highest_bid_amount=null,payment_deadline=null,updated_at=now() where id=p_auction_id returning * into v_a; end if;
 return v_a;
end; $$;
revoke all on function public.strimmer_admin_reassign_expired_art_auction(uuid) from public,anon;
grant execute on function public.strimmer_admin_reassign_expired_art_auction(uuid) to authenticated;


-- Only seller-favouring resolution releases a held payout. Buyer-favouring or closed cases remain held pending manual refund review.
create or replace function public.strimmer_admin_resolve_art_dispute(p_dispute_id uuid,p_status text,p_resolution_note text)
returns public.strimmer_art_disputes language plpgsql security invoker set search_path=''
as $$
declare v_d public.strimmer_art_disputes%rowtype; v_admin uuid:=auth.uid();
begin
 if v_admin is null or not exists(select 1 from public.strimmer_admin_users au where au.user_id=v_admin) then raise exception 'Administrator access required.'; end if;
 if p_status not in ('under_review','resolved_buyer','resolved_seller','closed') then raise exception 'Choose a valid dispute decision.'; end if;
 if p_resolution_note is null or length(trim(p_resolution_note))<5 or length(p_resolution_note)>2000 then raise exception 'Add a resolution note of at least 5 characters.'; end if;
 select * into v_d from public.strimmer_art_disputes where id=p_dispute_id for update;
 if not found then raise exception 'Dispute not found.'; end if;
 if v_d.status not in ('open','under_review') then raise exception 'This dispute has already been resolved.'; end if;
 update public.strimmer_art_disputes set status=p_status,resolution_note=left(trim(p_resolution_note),2000),updated_at=now(),resolved_at=case when p_status in ('resolved_buyer','resolved_seller','closed') then now() else null end where id=p_dispute_id returning * into v_d;
 if p_status='resolved_seller' then update public.strimmer_art_payout_requests set status='pending_review',updated_at=now(),admin_note=concat_ws(E'\\n',nullif(admin_note,''),'Dispute ',v_d.id,' resolved in seller favour.') where seller_id=v_d.seller_id and status='on_hold'; end if;
 return v_d;
end; $$;
revoke all on function public.strimmer_admin_resolve_art_dispute(uuid,text,text) from public,anon;
grant execute on function public.strimmer_admin_resolve_art_dispute(uuid,text,text) to authenticated;

create or replace function public.strimmer_request_art_payout(p_amount numeric)
returns public.strimmer_art_payout_requests language plpgsql security invoker set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_available numeric(14,2); v_request public.strimmer_art_payout_requests%rowtype;
begin
 if v_user is null then raise exception 'Sign in to request a payout.'; end if;
 if p_amount is null or p_amount<=0 then raise exception 'Enter a valid payout amount.'; end if;
 if not exists(select 1 from public.strimmer_art_payout_profiles p where p.user_id=v_user and p.status='active') then raise exception 'Set up and verify your bank payout account first.'; end if;
 if exists(select 1 from public.strimmer_art_disputes d where d.seller_id=v_user and d.status in ('open','under_review','resolved_buyer','closed')) then raise exception 'A sale dispute still requires resolution or refund review. Payout requests are paused.'; end if;
 select coalesce(sum(p.seller_net),0) into v_available from public.strimmer_art_payments p join public.strimmer_art_agreements a on a.payment_id=p.id and a.status='executed' where p.seller_id=v_user and p.status='paid';
 select v_available-coalesce(sum(amount),0) into v_available from public.strimmer_art_payout_requests where seller_id=v_user and status in ('pending_review','approved','processing','paid','on_hold');
 if p_amount>v_available then raise exception 'Requested amount is higher than your available art earnings.'; end if;
 insert into public.strimmer_art_payout_requests(seller_id,amount,currency) values(v_user,round(p_amount,2),'NGN') returning * into v_request;
 return v_request;
end; $$;
revoke all on function public.strimmer_request_art_payout(numeric) from public,anon;
grant execute on function public.strimmer_request_art_payout(numeric) to authenticated;

drop policy if exists "Sellers can request own art payouts" on public.strimmer_art_payout_requests;
create policy "Sellers can request own art payouts" on public.strimmer_art_payout_requests for insert to authenticated with check (
 seller_id=(select auth.uid()) and status='pending_review' and currency='NGN'
 and exists(select 1 from public.strimmer_art_payout_profiles p where p.user_id=(select auth.uid()) and p.status='active')
 and not exists(select 1 from public.strimmer_art_disputes d where d.seller_id=(select auth.uid()) and d.status in ('open','under_review','resolved_buyer','closed'))
 and amount <= (
  coalesce((select sum(pay.seller_net) from public.strimmer_art_payments pay join public.strimmer_art_agreements ag on ag.payment_id=pay.id and ag.status='executed' where pay.seller_id=(select auth.uid()) and pay.status='paid'),0)
  - coalesce((select sum(req.amount) from public.strimmer_art_payout_requests req where req.seller_id=(select auth.uid()) and req.status in ('pending_review','approved','processing','paid','on_hold')),0)
 )
);
