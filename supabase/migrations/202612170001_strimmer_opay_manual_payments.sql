-- Manual OPay payment workflow for Strimmer marketplace purchases.
-- Receipt submission never unlocks content. Only an allowlisted admin can approve it.
begin;

alter table public.strimmer_marketplace_orders alter column provider set default 'opay_manual';
update public.strimmer_marketplace_orders set provider='opay_manual' where status in ('pending','processing');
drop policy if exists "Marketplace buyers can create valid pending orders" on public.strimmer_marketplace_orders;
create policy "Marketplace buyers can create valid pending orders"
on public.strimmer_marketplace_orders for insert to authenticated
with check (
  auth.uid() = buyer_id and status = 'pending' and provider = 'opay_manual'
  and exists (
    select 1 from public.creations c
    where c.id = creation_id and c.creator_id = seller_id
      and c.status = 'published' and c.review_status = 'approved'
      and c.price = amount and c.price > 0 and c.file_path is not null
      and c.creator_id <> auth.uid()
  )
);

create or replace function public.strimmer_create_marketplace_order(p_creation_id uuid)
returns public.strimmer_marketplace_orders
language plpgsql security invoker set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid(); v_creation public.creations%rowtype; v_order public.strimmer_marketplace_orders%rowtype;
begin
  if v_user is null then raise exception 'Sign in to purchase this creation.'; end if;
  select * into v_creation from public.creations
   where id = p_creation_id and status = 'published' and review_status = 'approved';
  if not found then raise exception 'This creation is not available for purchase.'; end if;
  if v_creation.creator_id = v_user then raise exception 'You cannot purchase your own creation.'; end if;
  if v_creation.chapter_sale_enabled then raise exception 'This creation is sold chapter by chapter. Purchase individual chapters instead.'; end if;
  if v_creation.price <= 0 or v_creation.file_path is null then raise exception 'This creation is not available for paid digital checkout.'; end if;
  select * into v_order from public.strimmer_marketplace_orders
   where creation_id = p_creation_id and buyer_id = v_user and status in ('pending','processing')
   order by created_at desc limit 1;
  if found then return v_order; end if;
  select * into v_order from public.strimmer_marketplace_orders
   where creation_id = p_creation_id and buyer_id = v_user and status = 'paid'
   order by paid_at desc limit 1;
  if found then return v_order; end if;
  insert into public.strimmer_marketplace_orders
   (creation_id,buyer_id,seller_id,amount,currency,provider,status)
  values (p_creation_id,v_user,v_creation.creator_id,v_creation.price,'NGN','opay_manual','pending')
  returning * into v_order;
  return v_order;
end;
$$;
revoke all on function public.strimmer_create_marketplace_order(uuid) from public, anon;
grant execute on function public.strimmer_create_marketplace_order(uuid) to authenticated;

alter table public.strimmer_chapter_orders alter column provider set default 'opay_manual';
update public.strimmer_chapter_orders set provider='opay_manual' where status in ('pending','processing');
create or replace function public.strimmer_create_chapter_order(p_chapter_id uuid)
returns public.strimmer_chapter_orders
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
 v_user uuid := auth.uid();
 v_chapter public.strimmer_creation_chapters%rowtype;
 v_order public.strimmer_chapter_orders%rowtype;
begin
 if v_user is null then raise exception 'Sign in to purchase this chapter.'; end if;
 select ch.* into v_chapter
 from public.strimmer_creation_chapters ch
 join public.creations c on c.id=ch.creation_id
 where ch.id=p_chapter_id and c.status='published'
   and c.review_status='approved' and c.chapter_sale_enabled=true;
 if not found then raise exception 'This chapter is unavailable for sale.'; end if;
 if v_chapter.creator_id=v_user then raise exception 'You cannot purchase your own chapter.'; end if;
 select * into v_order from public.strimmer_chapter_orders
 where chapter_id=p_chapter_id and buyer_id=v_user
   and status in ('pending','processing') order by created_at desc limit 1;
 if found then return v_order; end if;
 select * into v_order from public.strimmer_chapter_orders
 where chapter_id=p_chapter_id and buyer_id=v_user and status='paid'
 order by paid_at desc limit 1;
 if found then return v_order; end if;
 insert into public.strimmer_chapter_orders
  (chapter_id,creation_id,buyer_id,seller_id,amount,currency,provider,status)
 values(v_chapter.id,v_chapter.creation_id,v_user,v_chapter.creator_id,250,'NGN','opay_manual','pending')
 returning * into v_order;
 return v_order;
end;
$$;
revoke all on function public.strimmer_create_chapter_order(uuid) from public, anon;
grant execute on function public.strimmer_create_chapter_order(uuid) to authenticated;

create table if not exists public.strimmer_manual_payment_submissions (
 id uuid primary key default gen_random_uuid(),
 target_type text not null check (target_type in ('marketplace','chapter','gift')),
 target_id uuid not null,
 buyer_id uuid not null references auth.users(id) on delete restrict,
 amount numeric(12,2) not null check (amount > 0),
 currency text not null default 'NGN' check (currency='NGN'),
 sender_name text not null check (length(trim(sender_name)) between 2 and 120),
 transfer_reference text not null check (length(trim(transfer_reference)) between 3 and 120),
 receipt_path text not null,
 status text not null default 'pending_review' check (status in ('pending_review','approved','rejected')),
 admin_note text,
 reviewed_by uuid references auth.users(id),
 reviewed_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create unique index if not exists strimmer_manual_payment_reference_unique
 on public.strimmer_manual_payment_submissions (lower(transfer_reference));
create unique index if not exists strimmer_manual_payment_one_open_target
 on public.strimmer_manual_payment_submissions (target_type,target_id,buyer_id)
 where status in ('pending_review','approved');
create index if not exists strimmer_manual_payment_admin_queue
 on public.strimmer_manual_payment_submissions (status,created_at desc);
alter table public.strimmer_manual_payment_submissions enable row level security;

drop policy if exists "Buyers can submit own manual payment receipts" on public.strimmer_manual_payment_submissions;
create policy "Buyers can submit own manual payment receipts"
on public.strimmer_manual_payment_submissions for insert to authenticated
with check (
 buyer_id = auth.uid() and status='pending_review'
 and receipt_path like auth.uid()::text || '/%'
 and (
  (target_type='marketplace' and exists (
    select 1 from public.strimmer_marketplace_orders o
    where o.id=target_id and o.buyer_id=auth.uid() and o.status in ('pending','processing')
      and o.provider='opay_manual' and o.amount=strimmer_manual_payment_submissions.amount and o.currency=strimmer_manual_payment_submissions.currency
  ))
  or
  (target_type='chapter' and exists (
    select 1 from public.strimmer_chapter_orders o
    where o.id=target_id and o.buyer_id=auth.uid() and o.status in ('pending','processing')
      and o.provider='opay_manual' and o.amount=strimmer_manual_payment_submissions.amount and o.currency=strimmer_manual_payment_submissions.currency
  ))
  or
  (target_type='gift' and exists (
    select 1 from public.stream_gifts g
    where g.id=target_id and g.giver_id=auth.uid() and g.payment_status='pending'
      and g.amount=strimmer_manual_payment_submissions.amount and g.currency=strimmer_manual_payment_submissions.currency
  ))
 )
);
drop policy if exists "Buyers and admins can read manual payment submissions" on public.strimmer_manual_payment_submissions;
create policy "Buyers and admins can read manual payment submissions"
on public.strimmer_manual_payment_submissions for select to authenticated
using (
 buyer_id=auth.uid()
 or exists(select 1 from public.strimmer_admin_users a where a.user_id=auth.uid())
);
grant select,insert on public.strimmer_manual_payment_submissions to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('strimmer-payment-receipts','strimmer-payment-receipts',false,5242880,
 array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=5242880,
 allowed_mime_types=array['image/jpeg','image/png','image/webp','application/pdf'];

drop policy if exists "Users upload own Strimmer payment receipts" on storage.objects;
create policy "Users upload own Strimmer payment receipts"
on storage.objects for insert to authenticated
with check (
 bucket_id='strimmer-payment-receipts'
 and (storage.foldername(name))[1]=auth.uid()::text
);
drop policy if exists "Buyers and admins read Strimmer payment receipts" on storage.objects;
create policy "Buyers and admins read Strimmer payment receipts"
on storage.objects for select to authenticated
using (
 bucket_id='strimmer-payment-receipts'
 and (
  (storage.foldername(name))[1]=auth.uid()::text
  or exists(select 1 from public.strimmer_admin_users a where a.user_id=auth.uid())
 )
);

create or replace function public.strimmer_mark_manual_payment_submitted()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $
begin
 if new.target_type='marketplace' then
  update public.strimmer_marketplace_orders set status='processing',updated_at=now()
  where id=new.target_id and buyer_id=new.buyer_id and status='pending';
 elsif new.target_type='chapter' then
  update public.strimmer_chapter_orders set status='processing',updated_at=now()
  where id=new.target_id and buyer_id=new.buyer_id and status='pending';
 end if;
 return new;
end; $;
drop trigger if exists strimmer_manual_payment_submitted on public.strimmer_manual_payment_submissions;
create trigger strimmer_manual_payment_submitted after insert on public.strimmer_manual_payment_submissions
for each row execute function public.strimmer_mark_manual_payment_submitted();

create or replace function public.strimmer_admin_review_manual_payment(
 p_submission_id uuid, p_decision text, p_admin_note text default null
) returns public.strimmer_manual_payment_submissions
language plpgsql security definer set search_path=public,pg_temp
as $$
declare v_admin uuid:=auth.uid(); v_submission public.strimmer_manual_payment_submissions%rowtype; v_percent numeric:=0; v_fee numeric:=0; v_creator_net numeric:=0; v_target_updated boolean:=false;
begin
 if v_admin is null or not exists(select 1 from public.strimmer_admin_users where user_id=v_admin) then
  raise exception 'Administrator access required.';
 end if;
 if p_decision not in ('approved','rejected') then raise exception 'Choose approve or reject.'; end if;
 select * into v_submission from public.strimmer_manual_payment_submissions
  where id=p_submission_id for update;
 if not found then raise exception 'Payment submission not found.'; end if;
 if v_submission.status <> 'pending_review' then raise exception 'This submission has already been reviewed.'; end if;
 if p_decision='approved' then
  if v_submission.target_type='marketplace' then
   update public.strimmer_marketplace_orders set status='paid',provider='opay_manual',
    provider_reference=v_submission.transfer_reference,paid_at=now(),updated_at=now()
   where id=v_submission.target_id and buyer_id=v_submission.buyer_id
    and status in ('pending','processing') and amount=v_submission.amount;
   v_target_updated:=found;
  elsif v_submission.target_type='chapter' then
   update public.strimmer_chapter_orders set status='paid',provider='opay_manual',
    provider_reference=v_submission.transfer_reference,paid_at=now(),updated_at=now()
   where id=v_submission.target_id and buyer_id=v_submission.buyer_id
    and status in ('pending','processing') and amount=v_submission.amount;
   v_target_updated:=found;
  elsif v_submission.target_type='gift' then
   select coalesce(max(greatest(0,least(25,coalesce(nullif(setting_value #>> '{}','')::numeric,0)))),0) into v_percent
    from public.strimmer_platform_settings where setting_key='stream_platform_commission_percent';
   v_fee:=round(v_submission.amount*v_percent/100,2);
   v_creator_net:=greatest(0,v_submission.amount-v_fee);
   update public.stream_gifts set payment_status='paid',paid_at=now(),platform_fee=v_fee,gateway_fee=0,creator_net=v_creator_net
   where id=v_submission.target_id and giver_id=v_submission.buyer_id
    and payment_status='pending' and amount=v_submission.amount;
   v_target_updated:=found;
   if v_target_updated then
    insert into public.creator_ledger(creator_id,gift_id,entry_type,amount,currency,note)
    select g.creator_id,g.id,'stream_credit',g.creator_net,g.currency,'Manually verified OPay Stream gift'
    from public.stream_gifts g where g.id=v_submission.target_id
    on conflict (gift_id) do nothing;
   end if;
  end if;
  if not v_target_updated then raise exception 'The purchase or gift no longer matches this receipt.'; end if;
 end if;
 update public.strimmer_manual_payment_submissions
 set status=p_decision,admin_note=nullif(trim(coalesce(p_admin_note,'')),''),
  reviewed_by=v_admin,reviewed_at=now(),updated_at=now()
 where id=p_submission_id returning * into v_submission;
 return v_submission;
end;
$$;
revoke all on function public.strimmer_admin_review_manual_payment(uuid,text,text) from public,anon,authenticated;
grant execute on function public.strimmer_admin_review_manual_payment(uuid,text,text) to authenticated;

commit;
