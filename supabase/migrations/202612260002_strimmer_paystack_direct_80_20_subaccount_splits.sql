alter table public.strimmer_art_payout_profiles add column if not exists subaccount_code text;

create or replace function private.record_strimmer_wallet_earning()
returns trigger language plpgsql security definer set search_path=pg_catalog,public as $function$
declare j jsonb:=to_jsonb(new); v_id uuid; v_creator uuid; v_amount numeric(18,4); v_creator_net numeric(18,4); v_platform numeric(18,4); v_currency text; v_rate numeric(18,8); v_source text:=tg_table_name; v_paid boolean:=false; v_ngn numeric(18,4); v_strm numeric(18,6); v_direct boolean:=false;
begin
 if tg_table_name='stream_gifts' then v_paid:=coalesce(j->>'payment_status','')='paid';v_creator:=nullif(j->>'creator_id','')::uuid;v_amount:=coalesce(nullif(j->>'amount','')::numeric,0);v_creator_net:=coalesce(nullif(j->>'creator_net','')::numeric,round(v_amount*0.80,4));v_platform:=coalesce(nullif(j->>'platform_fee','')::numeric,round(v_amount*0.20,4));
 elsif tg_table_name in ('strimmer_chapter_orders','strimmer_marketplace_orders') then v_paid:=coalesce(j->>'status','')='paid';v_creator:=nullif(j->>'seller_id','')::uuid;v_amount:=coalesce(nullif(j->>'amount','')::numeric,0);v_creator_net:=coalesce(nullif(j->>'creator_net','')::numeric,round(v_amount*0.80,4));v_platform:=coalesce(nullif(j->>'platform_fee','')::numeric,round(v_amount*0.20,4));
 elsif tg_table_name='strimmer_art_payments' then v_paid:=coalesce(j->>'status','')='paid';v_creator:=nullif(j->>'seller_id','')::uuid;v_amount:=coalesce(nullif(j->>'amount','')::numeric,0);v_creator_net:=coalesce(nullif(j->>'seller_net','')::numeric,round(v_amount*0.80,4));v_platform:=coalesce(nullif(j->>'platform_fee','')::numeric,round(v_amount*0.20,4));end if;
 if not v_paid or v_creator is null then return new;end if;v_id:=(j->>'id')::uuid;v_currency:=upper(coalesce(nullif(j->>'currency',''),'NGN'));v_rate:=nullif(j->>'exchange_rate_to_ngn','')::numeric;if v_currency='NGN' then v_rate:=1;end if;
 select exists(select 1 from public.strimmer_art_payout_profiles p where p.user_id=v_creator and p.status='active' and p.subaccount_code is not null) into v_direct;
 if v_rate is not null and v_rate>0 then v_ngn:=round(v_creator_net*v_rate,4);v_strm:=round(v_ngn/100,6);else v_ngn:=null;v_strm:=null;end if;
 insert into public.strimmer_wallet_ledger(user_id,entry_type,source_type,source_id,gross_amount,creator_amount,platform_amount,original_currency,exchange_rate_to_ngn,amount_ngn,amount_strm,status,description)
 values(v_creator,'earning',v_source,v_id,v_amount,v_creator_net,v_platform,v_currency,v_rate,v_ngn,v_strm,case when v_strm is null then 'conversion_pending' when v_direct then 'paid_direct' else 'available' end,case when v_direct then 'Creator earnings · 80% share · direct bank split' else 'Creator earnings · 80% share' end) on conflict(source_type,source_id,entry_type) do nothing;
 insert into public.strimmer_platform_wallet_ledger(source_type,source_id,gross_amount,platform_amount,original_currency,exchange_rate_to_ngn,amount_ngn) values(v_source,v_id,v_amount,v_platform,v_currency,v_rate,case when v_rate is null then null else round(v_platform*v_rate,4) end) on conflict(source_type,source_id) do nothing;return new;end;$function$;

create or replace function public.strimmer_wallet_summary()
returns table(total_earned_strm numeric,available_strm numeric,pending_conversion_count bigint,total_withdrawn_strm numeric)
language sql stable security invoker set search_path=public,pg_temp as $$
with e as(select coalesce(sum(amount_strm),0) total,coalesce(sum(amount_strm) filter(where status='available'),0) available from public.strimmer_wallet_ledger where user_id=auth.uid() and entry_type='earning' and amount_strm is not null),p as(select coalesce(sum(amount_strm) filter(where status in('requested','processing','paid')),0) reserved,coalesce(sum(amount_strm) filter(where status='paid'),0) paid from public.strimmer_wallet_payout_requests where user_id=auth.uid())
select e.total,greatest(e.available-p.reserved,0),(select count(*) from public.strimmer_wallet_ledger where user_id=auth.uid() and status='conversion_pending'),p.paid from e cross join p where auth.uid() is not null;$$;
