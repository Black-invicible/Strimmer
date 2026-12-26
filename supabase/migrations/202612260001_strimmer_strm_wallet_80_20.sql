create schema if not exists private;
revoke all on schema private from public,anon,authenticated;

create table if not exists public.strimmer_wallet_ledger(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 entry_type text not null check(entry_type in('earning','withdrawal','adjustment')),
 source_type text not null,source_id uuid not null,
 gross_amount numeric(18,4) not null default 0,creator_amount numeric(18,4) not null default 0,platform_amount numeric(18,4) not null default 0,
 original_currency text not null default 'NGN',exchange_rate_to_ngn numeric(18,8),amount_ngn numeric(18,4),amount_strm numeric(18,6),
 status text not null default 'available' check(status in('available','conversion_pending','reserved','paid','reversed')),
 description text not null default '',created_at timestamptz not null default now(),unique(source_type,source_id,entry_type)
);
create index if not exists strimmer_wallet_ledger_user_created_idx on public.strimmer_wallet_ledger(user_id,created_at desc);
alter table public.strimmer_wallet_ledger enable row level security;
drop policy if exists "Users read own STRM wallet ledger" on public.strimmer_wallet_ledger;
create policy "Users read own STRM wallet ledger" on public.strimmer_wallet_ledger for select to authenticated using(user_id=(select auth.uid()));
grant select on public.strimmer_wallet_ledger to authenticated;
revoke insert,update,delete on public.strimmer_wallet_ledger from anon,authenticated;

create table if not exists public.strimmer_platform_wallet_ledger(
 id uuid primary key default gen_random_uuid(),source_type text not null,source_id uuid not null,
 gross_amount numeric(18,4) not null,platform_amount numeric(18,4) not null,original_currency text not null default 'NGN',
 exchange_rate_to_ngn numeric(18,8),amount_ngn numeric(18,4),created_at timestamptz not null default now(),unique(source_type,source_id)
);
alter table public.strimmer_platform_wallet_ledger enable row level security;
revoke all on public.strimmer_platform_wallet_ledger from public,anon,authenticated;

insert into private.strimmer_marketplace_commission_config(id,creator_percent,platform_percent)
values(true,80,20) on conflict(id) do update set creator_percent=80,platform_percent=20,updated_at=now();

alter table public.stream_gifts add column if not exists exchange_rate_to_ngn numeric(18,8);
alter table public.strimmer_chapter_orders add column if not exists exchange_rate_to_ngn numeric(18,8);
alter table public.strimmer_marketplace_orders add column if not exists exchange_rate_to_ngn numeric(18,8);
alter table public.strimmer_art_payments add column if not exists creator_percent numeric(5,2),add column if not exists platform_percent numeric(5,2),add column if not exists platform_fee numeric(18,4),add column if not exists seller_net numeric(18,4),add column if not exists exchange_rate_to_ngn numeric(18,8);

create or replace function private.snapshot_strimmer_gift_commission() returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
begin if new.payment_status='paid' and old.payment_status is distinct from 'paid' then new.platform_fee:=round(new.amount*.20,4);new.creator_net:=new.amount-new.platform_fee;end if;return new;end;$$;
revoke all on function private.snapshot_strimmer_gift_commission() from public,anon,authenticated;
drop trigger if exists strimmer_gift_commission_snapshot on public.stream_gifts;
create trigger strimmer_gift_commission_snapshot before update of payment_status on public.stream_gifts for each row execute function private.snapshot_strimmer_gift_commission();

create or replace function private.snapshot_strimmer_art_commission() returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
begin if new.status='paid' and old.status is distinct from 'paid' then new.creator_percent:=80;new.platform_percent:=20;new.platform_fee:=round(new.amount*.20,4);new.seller_net:=new.amount-new.platform_fee;end if;return new;end;$$;
revoke all on function private.snapshot_strimmer_art_commission() from public,anon,authenticated;
drop trigger if exists strimmer_art_commission_snapshot on public.strimmer_art_payments;
create trigger strimmer_art_commission_snapshot before update of status on public.strimmer_art_payments for each row execute function private.snapshot_strimmer_art_commission();

create or replace function private.record_strimmer_wallet_earning() returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
declare j jsonb:=to_jsonb(new);v_id uuid;v_creator uuid;v_amount numeric(18,4);v_net numeric(18,4);v_fee numeric(18,4);v_currency text;v_rate numeric(18,8);v_source text:=tg_table_name;v_paid boolean:=false;v_ngn numeric(18,4);v_strm numeric(18,6);
begin
 if tg_table_name='stream_gifts' then v_paid:=coalesce(j->>'payment_status','')='paid';v_creator:=nullif(j->>'creator_id','')::uuid;v_amount:=coalesce(nullif(j->>'amount','')::numeric,0);v_net:=coalesce(nullif(j->>'creator_net','')::numeric,round(v_amount*.8,4));v_fee:=coalesce(nullif(j->>'platform_fee','')::numeric,round(v_amount*.2,4));
 elsif tg_table_name in('strimmer_chapter_orders','strimmer_marketplace_orders') then v_paid:=coalesce(j->>'status','')='paid';v_creator:=nullif(j->>'seller_id','')::uuid;v_amount:=coalesce(nullif(j->>'amount','')::numeric,0);v_net:=coalesce(nullif(j->>'creator_net','')::numeric,round(v_amount*.8,4));v_fee:=coalesce(nullif(j->>'platform_fee','')::numeric,round(v_amount*.2,4));
 elsif tg_table_name='strimmer_art_payments' then v_paid:=coalesce(j->>'status','')='paid';v_creator:=nullif(j->>'seller_id','')::uuid;v_amount:=coalesce(nullif(j->>'amount','')::numeric,0);v_net:=coalesce(nullif(j->>'seller_net','')::numeric,round(v_amount*.8,4));v_fee:=coalesce(nullif(j->>'platform_fee','')::numeric,round(v_amount*.2,4));end if;
 if not v_paid or v_creator is null then return new;end if;
 v_id:=(j->>'id')::uuid;v_currency:=upper(coalesce(nullif(j->>'currency',''),'NGN'));v_rate:=nullif(j->>'exchange_rate_to_ngn','')::numeric;if v_currency='NGN' then v_rate:=1;end if;
 if v_rate is not null and v_rate>0 then v_ngn:=round(v_net*v_rate,4);v_strm:=round(v_ngn/100,6);else v_ngn:=null;v_strm:=null;end if;
 insert into public.strimmer_wallet_ledger(user_id,entry_type,source_type,source_id,gross_amount,creator_amount,platform_amount,original_currency,exchange_rate_to_ngn,amount_ngn,amount_strm,status,description)
 values(v_creator,'earning',v_source,v_id,v_amount,v_net,v_fee,v_currency,v_rate,v_ngn,v_strm,case when v_strm is null then 'conversion_pending' else 'available' end,'Creator earnings · 80% share') on conflict(source_type,source_id,entry_type) do nothing;
 insert into public.strimmer_platform_wallet_ledger(source_type,source_id,gross_amount,platform_amount,original_currency,exchange_rate_to_ngn,amount_ngn)
 values(v_source,v_id,v_amount,v_fee,v_currency,v_rate,case when v_rate is null then null else round(v_fee*v_rate,4) end) on conflict(source_type,source_id) do nothing;
 return new;
end;$$;
revoke all on function private.record_strimmer_wallet_earning() from public,anon,authenticated;
drop trigger if exists strimmer_wallet_gift_credit on public.stream_gifts;
create trigger strimmer_wallet_gift_credit after update of payment_status on public.stream_gifts for each row when(new.payment_status='paid' and old.payment_status is distinct from 'paid') execute function private.record_strimmer_wallet_earning();
drop trigger if exists strimmer_wallet_chapter_credit on public.strimmer_chapter_orders;
create trigger strimmer_wallet_chapter_credit after update of status on public.strimmer_chapter_orders for each row when(new.status='paid' and old.status is distinct from 'paid') execute function private.record_strimmer_wallet_earning();
drop trigger if exists strimmer_wallet_marketplace_credit on public.strimmer_marketplace_orders;
create trigger strimmer_wallet_marketplace_credit after update of status on public.strimmer_marketplace_orders for each row when(new.status='paid' and old.status is distinct from 'paid') execute function private.record_strimmer_wallet_earning();
drop trigger if exists strimmer_wallet_art_credit on public.strimmer_art_payments;
create trigger strimmer_wallet_art_credit after update of status on public.strimmer_art_payments for each row when(new.status='paid' and old.status is distinct from 'paid') execute function private.record_strimmer_wallet_earning();

create table if not exists public.strimmer_wallet_payout_requests(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete restrict,
 amount_strm numeric(18,6) not null check(amount_strm>0),amount_ngn numeric(18,4) not null check(amount_ngn>0),
 currency text not null default 'NGN' check(currency='NGN'),status text not null default 'requested' check(status in('requested','processing','paid','failed','rejected')),
 paystack_reference text unique,transfer_code text,transfer_status text,failure_reason text,requested_at timestamptz not null default now(),processed_at timestamptz
);
create index if not exists strimmer_wallet_payout_user_idx on public.strimmer_wallet_payout_requests(user_id,requested_at desc);
alter table public.strimmer_wallet_payout_requests enable row level security;
drop policy if exists "Users read own STRM wallet payouts" on public.strimmer_wallet_payout_requests;
create policy "Users read own STRM wallet payouts" on public.strimmer_wallet_payout_requests for select to authenticated using(user_id=(select auth.uid()));
grant select on public.strimmer_wallet_payout_requests to authenticated;
revoke insert,update,delete on public.strimmer_wallet_payout_requests from anon,authenticated;

create or replace function public.strimmer_wallet_summary() returns table(total_earned_strm numeric,available_strm numeric,pending_conversion_count bigint,total_withdrawn_strm numeric)
language sql stable security invoker set search_path=public,pg_temp as $$
with e as(select coalesce(sum(amount_strm),0) total from public.strimmer_wallet_ledger where user_id=auth.uid() and entry_type='earning' and amount_strm is not null),
p as(select coalesce(sum(amount_strm) filter(where status in('requested','processing','paid')),0) reserved,coalesce(sum(amount_strm) filter(where status='paid'),0) paid from public.strimmer_wallet_payout_requests where user_id=auth.uid())
select e.total,greatest(e.total-p.reserved,0),(select count(*) from public.strimmer_wallet_ledger where user_id=auth.uid() and status='conversion_pending'),p.paid from e cross join p where auth.uid() is not null;$$;
revoke all on function public.strimmer_wallet_summary() from public,anon;
grant execute on function public.strimmer_wallet_summary() to authenticated;

create or replace function public.strimmer_request_wallet_withdrawal(p_amount_strm numeric) returns public.strimmer_wallet_payout_requests
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid();v_available numeric(18,6);v_bank_status text;v_row public.strimmer_wallet_payout_requests%rowtype;
begin
 if v_user is null then raise exception 'Sign in to withdraw.';end if;
 if p_amount_strm is null or p_amount_strm<=0 or p_amount_strm<>round(p_amount_strm,2) then raise exception 'Enter a valid STRM amount (2 decimal places).';end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text,91732));
 select status into v_bank_status from public.strimmer_art_payout_profiles where user_id=v_user;
 if v_bank_status is distinct from 'active' then raise exception 'Add and verify your bank account in Wallet payout settings first.';end if;
 select coalesce(sum(amount_strm),0) into v_available from public.strimmer_wallet_ledger where user_id=v_user and entry_type='earning' and status='available';
 v_available:=v_available-coalesce((select sum(amount_strm) from public.strimmer_wallet_payout_requests where user_id=v_user and status in('requested','processing','paid')),0);
 if p_amount_strm>v_available then raise exception 'Withdrawal exceeds your available wallet balance.';end if;
 insert into public.strimmer_wallet_payout_requests(user_id,amount_strm,amount_ngn,currency,status) values(v_user,p_amount_strm,round(p_amount_strm*100,2),'NGN','requested') returning * into v_row;
 return v_row;
end;$$;
revoke all on function public.strimmer_request_wallet_withdrawal(numeric) from public,anon;
grant execute on function public.strimmer_request_wallet_withdrawal(numeric) to authenticated;
