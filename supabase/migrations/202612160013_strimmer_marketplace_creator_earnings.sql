create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.strimmer_marketplace_commission_config (
 id boolean primary key default true check (id),
 creator_percent numeric(5,2) not null check (creator_percent between 0 and 100),
 platform_percent numeric(5,2) not null check (platform_percent between 0 and 100),
 updated_at timestamptz not null default now(),
 constraint marketplace_commission_totals_100 check (creator_percent + platform_percent = 100)
);
insert into private.strimmer_marketplace_commission_config(id,creator_percent,platform_percent)
values(true,90,10) on conflict(id) do update set creator_percent=excluded.creator_percent,platform_percent=excluded.platform_percent,updated_at=now();
alter table public.strimmer_marketplace_orders
 add column if not exists creator_percent numeric(5,2),
 add column if not exists platform_percent numeric(5,2),
 add column if not exists platform_fee numeric(12,2),
 add column if not exists creator_net numeric(12,2);
create or replace function private.snapshot_marketplace_commission()
returns trigger language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_creator numeric(5,2); v_platform numeric(5,2);
begin
 if new.status='paid' and old.status is distinct from 'paid' then
  select creator_percent,platform_percent into v_creator,v_platform from private.strimmer_marketplace_commission_config where id=true;
  if v_creator is null or v_platform is null then raise exception 'Marketplace commission settings are unavailable.'; end if;
  new.creator_percent:=v_creator; new.platform_percent:=v_platform;
  new.platform_fee:=round(new.amount*v_platform/100,2); new.creator_net:=new.amount-new.platform_fee;
 end if;
 return new;
end; $$;
revoke all on function private.snapshot_marketplace_commission() from public,anon,authenticated;
drop trigger if exists strimmer_marketplace_commission_snapshot on public.strimmer_marketplace_orders;
create trigger strimmer_marketplace_commission_snapshot before update of status on public.strimmer_marketplace_orders
for each row execute function private.snapshot_marketplace_commission();
create table if not exists public.strimmer_marketplace_payout_requests (
 id uuid primary key default gen_random_uuid(),
 seller_id uuid not null references auth.users(id) on delete restrict,
 amount numeric(12,2) not null check(amount>0),
 currency text not null default 'NGN' check(currency='NGN'),
 status text not null default 'pending_review' check(status in('pending_review','approved','processing','paid','rejected','failed','on_hold')),
 admin_note text, provider_transfer_code text,
 requested_at timestamptz not null default now(), processed_at timestamptz, updated_at timestamptz not null default now()
);
create index if not exists strimmer_marketplace_payout_seller_idx on public.strimmer_marketplace_payout_requests(seller_id,requested_at desc);
alter table public.strimmer_marketplace_payout_requests enable row level security;
drop policy if exists "Marketplace sellers can view own payout requests" on public.strimmer_marketplace_payout_requests;
create policy "Marketplace sellers can view own payout requests" on public.strimmer_marketplace_payout_requests
for select to authenticated using((select auth.uid())=seller_id);
grant select on public.strimmer_marketplace_payout_requests to authenticated;
create or replace function public.strimmer_request_marketplace_payout(p_amount numeric)
returns public.strimmer_marketplace_payout_requests language plpgsql security invoker
set search_path=public,private,pg_temp as $$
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
revoke all on function public.strimmer_request_marketplace_payout(numeric) from public,anon;
grant execute on function public.strimmer_request_marketplace_payout(numeric) to authenticated;
create or replace function public.strimmer_marketplace_earnings_summary()
returns table(total_sales numeric,creator_earnings numeric,platform_fees numeric,paid_orders bigint,reserved_payouts numeric,available_balance numeric)
language sql stable security invoker set search_path=public,pg_temp as $$
 with sales as(select coalesce(sum(amount),0) gross,coalesce(sum(creator_net),0) net,coalesce(sum(platform_fee),0) fees,count(*)::bigint orders_count from public.strimmer_marketplace_orders where seller_id=auth.uid() and status='paid'),
 payouts as(select coalesce(sum(amount),0) reserved from public.strimmer_marketplace_payout_requests where seller_id=auth.uid() and status in('pending_review','approved','processing','paid','on_hold'))
 select sales.gross,sales.net,sales.fees,sales.orders_count,payouts.reserved,greatest(sales.net-payouts.reserved,0) from sales cross join payouts where auth.uid() is not null;
$$;
revoke all on function public.strimmer_marketplace_earnings_summary() from public,anon;
grant execute on function public.strimmer_marketplace_earnings_summary() to authenticated;
