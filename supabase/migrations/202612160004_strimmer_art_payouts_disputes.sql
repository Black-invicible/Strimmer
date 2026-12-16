create table if not exists public.strimmer_art_payout_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 provider text not null default 'paystack' check(provider='paystack'),
 recipient_code text not null unique,
 bank_code text not null,
 bank_name text not null,
 account_name text not null,
 account_last4 text not null check(length(account_last4)=4),
 currency text not null default 'NGN' check(currency='NGN'),
 status text not null default 'active' check(status in ('active','disabled','needs_review')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.strimmer_art_payout_profiles enable row level security;
grant select on public.strimmer_art_payout_profiles to authenticated;
drop policy if exists "Users can view own art payout profile" on public.strimmer_art_payout_profiles;
create policy "Users can view own art payout profile" on public.strimmer_art_payout_profiles for select to authenticated using ((select auth.uid())=user_id);

create table if not exists public.strimmer_art_payout_requests (
 id uuid primary key default gen_random_uuid(),
 seller_id uuid not null references auth.users(id) on delete restrict,
 amount numeric(14,2) not null check(amount>0),
 currency text not null default 'NGN' check(currency='NGN'),
 status text not null default 'pending_review' check(status in ('pending_review','approved','processing','paid','rejected','failed','on_hold')),
 admin_note text,
 provider_transfer_code text unique,
 requested_at timestamptz not null default now(),
 processed_at timestamptz,
 updated_at timestamptz not null default now()
);
create index if not exists strimmer_art_payout_requests_seller_idx on public.strimmer_art_payout_requests(seller_id,requested_at desc);
alter table public.strimmer_art_payout_requests enable row level security;
grant select on public.strimmer_art_payout_requests to authenticated;
drop policy if exists "Sellers can view own art payout requests" on public.strimmer_art_payout_requests;
create policy "Sellers can view own art payout requests" on public.strimmer_art_payout_requests for select to authenticated using ((select auth.uid())=seller_id);

create table if not exists public.strimmer_art_disputes (
 id uuid primary key default gen_random_uuid(),
 auction_id uuid not null references public.strimmer_art_auctions(id) on delete restrict,
 payment_id uuid not null references public.strimmer_art_payments(id) on delete restrict,
 opened_by uuid not null references auth.users(id) on delete restrict,
 seller_id uuid not null references auth.users(id) on delete restrict,
 buyer_id uuid not null references auth.users(id) on delete restrict,
 reason text not null check(reason in ('item_not_received','artwork_not_as_described','copyright_or_ownership','payment_or_refund','other')),
 details text not null check(length(details) between 20 and 4000),
 status text not null default 'open' check(status in ('open','under_review','resolved_buyer','resolved_seller','closed')),
 resolution_note text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 resolved_at timestamptz
);
create unique index if not exists strimmer_art_one_open_dispute_per_auction on public.strimmer_art_disputes(auction_id) where status in ('open','under_review');
create index if not exists strimmer_art_disputes_party_idx on public.strimmer_art_disputes(opened_by,created_at desc);
alter table public.strimmer_art_disputes enable row level security;
grant select on public.strimmer_art_disputes to authenticated;
drop policy if exists "Auction parties can view their disputes" on public.strimmer_art_disputes;
create policy "Auction parties can view their disputes" on public.strimmer_art_disputes for select to authenticated using ((select auth.uid())=seller_id or (select auth.uid())=buyer_id);

create or replace function public.strimmer_request_art_payout(p_amount numeric)
returns public.strimmer_art_payout_requests language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_available numeric(14,2); v_request public.strimmer_art_payout_requests%rowtype;
begin
 if v_user is null then raise exception 'Sign in to request a payout.'; end if;
 if p_amount is null or p_amount<=0 then raise exception 'Enter a valid payout amount.'; end if;
 if not exists(select 1 from public.strimmer_art_payout_profiles p where p.user_id=v_user and p.status='active') then raise exception 'Set up and verify your bank payout account first.'; end if;
 if exists(select 1 from public.strimmer_art_disputes d where d.seller_id=v_user and d.status in ('open','under_review')) then raise exception 'A sale is under dispute. Payout requests are paused until it is resolved.'; end if;
 select coalesce(sum(p.seller_net),0) into v_available from public.strimmer_art_payments p join public.strimmer_art_agreements a on a.payment_id=p.id and a.status='executed' where p.seller_id=v_user and p.status='paid';
 select v_available-coalesce(sum(amount),0) into v_available from public.strimmer_art_payout_requests where seller_id=v_user and status in ('pending_review','approved','processing','paid');
 if p_amount>v_available then raise exception 'Requested amount is higher than your available art earnings.'; end if;
 insert into public.strimmer_art_payout_requests(seller_id,amount,currency) values(v_user,round(p_amount,2),'NGN') returning * into v_request;
 return v_request;
end; $$;
revoke all on function public.strimmer_request_art_payout(numeric) from public,anon;
grant execute on function public.strimmer_request_art_payout(numeric) to authenticated;

create or replace function public.strimmer_open_art_dispute(p_auction_id uuid,p_reason text,p_details text)
returns public.strimmer_art_disputes language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_a public.strimmer_art_auctions%rowtype; v_p public.strimmer_art_payments%rowtype; v_d public.strimmer_art_disputes%rowtype;
begin
 if v_user is null then raise exception 'Sign in to open a dispute.'; end if;
 if p_reason not in ('item_not_received','artwork_not_as_described','copyright_or_ownership','payment_or_refund','other') then raise exception 'Choose a valid dispute reason.'; end if;
 if p_details is null or length(trim(p_details))<20 or length(p_details)>4000 then raise exception 'Please provide at least 20 characters describing the issue.'; end if;
 select * into v_a from public.strimmer_art_auctions where id=p_auction_id;
 if not found then raise exception 'Auction not found.'; end if;
 select * into v_p from public.strimmer_art_payments where auction_id=p_auction_id and status='paid';
 if not found then raise exception 'A dispute can only be opened for a verified paid auction.'; end if;
 if v_user not in (v_p.seller_id,v_p.buyer_id) then raise exception 'Only the buyer or seller can open this dispute.'; end if;
 if now()>v_p.paid_at+interval '7 days' then raise exception 'The 7-day dispute window has passed.'; end if;
 insert into public.strimmer_art_disputes(auction_id,payment_id,opened_by,seller_id,buyer_id,reason,details) values(p_auction_id,v_p.id,v_user,v_p.seller_id,v_p.buyer_id,p_reason,p_details) returning * into v_d;
 return v_d;
exception when unique_violation then raise exception 'A dispute is already open for this auction.';
end; $$;
revoke all on function public.strimmer_open_art_dispute(uuid,text,text) from public,anon;
grant execute on function public.strimmer_open_art_dispute(uuid,text,text) to authenticated;

-- A new dispute holds any seller payout request that has not started processing.
create or replace function public.strimmer_open_art_dispute(p_auction_id uuid,p_reason text,p_details text)
returns public.strimmer_art_disputes language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_a public.strimmer_art_auctions%rowtype; v_p public.strimmer_art_payments%rowtype; v_d public.strimmer_art_disputes%rowtype;
begin
 if v_user is null then raise exception 'Sign in to open a dispute.'; end if;
 if p_reason not in ('item_not_received','artwork_not_as_described','copyright_or_ownership','payment_or_refund','other') then raise exception 'Choose a valid dispute reason.'; end if;
 if p_details is null or length(trim(p_details))<20 or length(p_details)>4000 then raise exception 'Please provide at least 20 characters describing the issue.'; end if;
 select * into v_a from public.strimmer_art_auctions where id=p_auction_id;
 if not found then raise exception 'Auction not found.'; end if;
 select * into v_p from public.strimmer_art_payments where auction_id=p_auction_id and status='paid';
 if not found then raise exception 'A dispute can only be opened for a verified paid auction.'; end if;
 if v_user not in (v_p.seller_id,v_p.buyer_id) then raise exception 'Only the buyer or seller can open this dispute.'; end if;
 if now()>v_p.paid_at+interval '7 days' then raise exception 'The 7-day dispute window has passed.'; end if;
 insert into public.strimmer_art_disputes(auction_id,payment_id,opened_by,seller_id,buyer_id,reason,details) values(p_auction_id,v_p.id,v_user,v_p.seller_id,v_p.buyer_id,p_reason,p_details) returning * into v_d;
 update public.strimmer_art_payout_requests set status='on_hold',updated_at=now() where seller_id=v_p.seller_id and status in ('pending_review','approved');
 return v_d;
exception when unique_violation then raise exception 'A dispute is already open for this auction.';
end; $$;
revoke all on function public.strimmer_open_art_dispute(uuid,text,text) from public,anon;
grant execute on function public.strimmer_open_art_dispute(uuid,text,text) to authenticated;

-- Security hardening: use invoker rights for user RPCs and constrain inserts with RLS.
grant insert on public.strimmer_art_payout_requests to authenticated;
create policy "Sellers can request own art payouts" on public.strimmer_art_payout_requests for insert to authenticated with check (
 seller_id=(select auth.uid()) and status='pending_review' and currency='NGN'
 and exists(select 1 from public.strimmer_art_payout_profiles p where p.user_id=(select auth.uid()) and p.status='active')
 and not exists(select 1 from public.strimmer_art_disputes d where d.seller_id=(select auth.uid()) and d.status in ('open','under_review'))
 and amount <= (
  coalesce((select sum(pay.seller_net) from public.strimmer_art_payments pay join public.strimmer_art_agreements ag on ag.payment_id=pay.id and ag.status='executed' where pay.seller_id=(select auth.uid()) and pay.status='paid'),0)
  - coalesce((select sum(req.amount) from public.strimmer_art_payout_requests req where req.seller_id=(select auth.uid()) and req.status in ('pending_review','approved','processing','paid','on_hold')),0)
 )
);
grant insert on public.strimmer_art_disputes to authenticated;
create policy "Auction parties can open own disputes" on public.strimmer_art_disputes for insert to authenticated with check (
 opened_by=(select auth.uid())
 and exists(select 1 from public.strimmer_art_payments pay where pay.id=payment_id and pay.auction_id=strimmer_art_disputes.auction_id and pay.status='paid' and pay.seller_id=strimmer_art_disputes.seller_id and pay.buyer_id=strimmer_art_disputes.buyer_id and ((select auth.uid())=pay.seller_id or (select auth.uid())=pay.buyer_id))
);
create schema if not exists private;
revoke all on schema private from public,anon,authenticated;
create or replace function private.hold_art_payouts_on_dispute()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 update public.strimmer_art_payout_requests set status='on_hold',updated_at=now() where seller_id=new.seller_id and status in ('pending_review','approved');
 return new;
end; $$;
revoke all on function private.hold_art_payouts_on_dispute() from public,anon,authenticated;
create trigger strimmer_hold_art_payouts_on_dispute after insert on public.strimmer_art_disputes for each row execute function private.hold_art_payouts_on_dispute();
alter function public.strimmer_request_art_payout(numeric) security invoker;
alter function public.strimmer_open_art_dispute(uuid,text,text) security invoker;

-- Final invoker-rights dispute RPC relies on the private trigger above to hold payouts.
create or replace function public.strimmer_open_art_dispute(p_auction_id uuid,p_reason text,p_details text)
returns public.strimmer_art_disputes language plpgsql security invoker set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_p public.strimmer_art_payments%rowtype; v_d public.strimmer_art_disputes%rowtype;
begin
 if v_user is null then raise exception 'Sign in to open a dispute.'; end if;
 if p_reason not in ('item_not_received','artwork_not_as_described','copyright_or_ownership','payment_or_refund','other') then raise exception 'Choose a valid dispute reason.'; end if;
 if p_details is null or length(trim(p_details))<20 or length(p_details)>4000 then raise exception 'Please provide at least 20 characters describing the issue.'; end if;
 select * into v_p from public.strimmer_art_payments where auction_id=p_auction_id and status='paid';
 if not found then raise exception 'A dispute can only be opened for a verified paid auction.'; end if;
 if v_user not in (v_p.seller_id,v_p.buyer_id) then raise exception 'Only the buyer or seller can open this dispute.'; end if;
 if v_p.paid_at is null or now()>v_p.paid_at+interval '7 days' then raise exception 'The 7-day dispute window has passed.'; end if;
 insert into public.strimmer_art_disputes(auction_id,payment_id,opened_by,seller_id,buyer_id,reason,details) values(p_auction_id,v_p.id,v_user,v_p.seller_id,v_p.buyer_id,p_reason,p_details) returning * into v_d;
 return v_d;
exception when unique_violation then raise exception 'A dispute is already open for this auction.';
end; $$;
revoke all on function public.strimmer_open_art_dispute(uuid,text,text) from public,anon;
grant execute on function public.strimmer_open_art_dispute(uuid,text,text) to authenticated;
