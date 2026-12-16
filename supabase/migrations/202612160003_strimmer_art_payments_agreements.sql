-- Strimmer art auction payment and agreement foundation
create table if not exists public.strimmer_art_payments (
 id uuid primary key default gen_random_uuid(),
 auction_id uuid not null unique references public.strimmer_art_auctions(id) on delete restrict,
 buyer_id uuid not null references auth.users(id) on delete restrict,
 seller_id uuid not null references auth.users(id) on delete restrict,
 amount numeric(14,2) not null check(amount>0),
 currency text not null default 'NGN' check(currency in ('NGN','USD','GBP','EUR')),
 platform_fee numeric(14,2) not null check(platform_fee>=0),
 seller_net numeric(14,2) not null check(seller_net>=0),
 provider text check(provider in ('paystack','flutterwave')),
 provider_reference text unique,
 status text not null default 'pending' check(status in ('pending','processing','paid','failed','refunded','disputed')),
 checkout_url text,
 paid_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(platform_fee + seller_net = amount)
);
create index if not exists strimmer_art_payments_buyer_idx on public.strimmer_art_payments(buyer_id,created_at desc);
create index if not exists strimmer_art_payments_seller_idx on public.strimmer_art_payments(seller_id,created_at desc);
alter table public.strimmer_art_payments enable row level security;
grant select on public.strimmer_art_payments to authenticated;
drop policy if exists "Auction parties can view their payment" on public.strimmer_art_payments;
create policy "Auction parties can view their payment" on public.strimmer_art_payments for select to authenticated using ((select auth.uid())=buyer_id or (select auth.uid())=seller_id);

create table if not exists public.strimmer_art_agreements (
 id uuid primary key default gen_random_uuid(),
 auction_id uuid not null unique references public.strimmer_art_auctions(id) on delete restrict,
 payment_id uuid not null unique references public.strimmer_art_payments(id) on delete restrict,
 seller_id uuid not null references auth.users(id) on delete restrict,
 buyer_id uuid not null references auth.users(id) on delete restrict,
 agreement_version text not null default '1.0',
 agreement_text text not null,
 artwork_title text not null,
 artwork_snapshot jsonb not null default '{}'::jsonb,
 copyright_transfer boolean not null default false,
 status text not null default 'awaiting_signatures' check(status in ('awaiting_signatures','executed','void','disputed')),
 seller_signed_at timestamptz,
 seller_signature_path text,
 buyer_signed_at timestamptz,
 buyer_signature_path text,
 executed_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check ((seller_signed_at is null)=(seller_signature_path is null)),
 check ((buyer_signed_at is null)=(buyer_signature_path is null))
);
alter table public.strimmer_art_agreements enable row level security;
grant select on public.strimmer_art_agreements to authenticated;
drop policy if exists "Agreement parties can view agreement" on public.strimmer_art_agreements;
create policy "Agreement parties can view agreement" on public.strimmer_art_agreements for select to authenticated using ((select auth.uid())=seller_id or (select auth.uid())=buyer_id);

create or replace function public.strimmer_create_art_payment(p_auction_id uuid,p_provider text)
returns public.strimmer_art_payments language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_a public.strimmer_art_auctions%rowtype; v_p public.strimmer_art_payments%rowtype; v_amount numeric(14,2);
begin
 if v_user is null then raise exception 'Sign in to continue.'; end if;
 if p_provider not in ('paystack','flutterwave') then raise exception 'Unsupported payment provider.'; end if;
 select * into v_a from public.strimmer_art_auctions where id=p_auction_id for update;
 if not found then raise exception 'Auction not found.'; end if;
 if v_a.status <> 'awaiting_payment' or v_a.winner_id <> v_user or v_a.payment_deadline is null or now()>v_a.payment_deadline then raise exception 'Only the confirmed winner can pay within the payment window.'; end if;
 v_amount:=coalesce(v_a.highest_bid_amount,v_a.starting_price);
 insert into public.strimmer_art_payments(auction_id,buyer_id,seller_id,amount,currency,platform_fee,seller_net,provider,status)
 values(v_a.id,v_user,v_a.seller_id,v_amount,v_a.currency,round(v_amount*0.20,2),v_amount-round(v_amount*0.20,2),p_provider,'pending')
 on conflict(auction_id) do update set updated_at=now() returning * into v_p;
 return v_p;
end; $$;
revoke all on function public.strimmer_create_art_payment(uuid,text) from public,anon;
grant execute on function public.strimmer_create_art_payment(uuid,text) to authenticated;

create or replace function public.strimmer_create_art_agreement(p_auction_id uuid,p_copyright_transfer boolean)
returns public.strimmer_art_agreements language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_a public.strimmer_art_auctions%rowtype; v_p public.strimmer_art_payments%rowtype; v_c public.creations%rowtype; v_g public.strimmer_art_agreements%rowtype; v_text text;
begin
 if v_user is null then raise exception 'Sign in to continue.'; end if;
 select * into v_a from public.strimmer_art_auctions where id=p_auction_id;
 if not found then raise exception 'Auction not found.'; end if;
 select * into v_p from public.strimmer_art_payments where auction_id=p_auction_id;
 if not found or v_p.status <> 'paid' then raise exception 'Agreement can only be prepared after verified payment.'; end if;
 if v_user not in (v_a.seller_id,v_a.winner_id) then raise exception 'You are not a party to this sale.'; end if;
 select * into v_c from public.creations where id=v_a.creation_id;
 v_text:='STRIMMER ART SALE AGREEMENT'||E'\n\nArtwork: '||v_c.title||E'\nSale price: '||v_p.amount||' '||v_p.currency||E'\nSeller: '||v_a.seller_id||E'\nBuyer: '||v_a.winner_id||E'\n\nThe seller confirms that they are authorised to sell this artwork. The buyer confirms purchase at the verified auction price. The platform fee is 20%; the seller share is 80%. '||
 case when p_copyright_transfer then 'The seller agrees to assign the copyright in the artwork to the buyer upon execution of this agreement, subject to applicable law and any rights that cannot legally be assigned.' else 'The sale transfers ownership of the item only to the extent specified by the listing; copyright remains with the seller unless a separate written assignment is signed.' end||
 E'\n\nBoth parties must review and sign. This template is not legal advice and may require jurisdiction-specific review.';
 insert into public.strimmer_art_agreements(auction_id,payment_id,seller_id,buyer_id,agreement_text,artwork_title,artwork_snapshot,copyright_transfer)
 values(v_a.id,v_p.id,v_a.seller_id,v_a.winner_id,v_text,v_c.title,jsonb_build_object('creation_id',v_c.id,'title',v_c.title,'description',v_c.description,'file_name',v_c.file_name),p_copyright_transfer)
 on conflict(auction_id) do update set updated_at=now() returning * into v_g;
 return v_g;
end; $$;
revoke all on function public.strimmer_create_art_agreement(uuid,boolean) from public,anon;
grant execute on function public.strimmer_create_art_agreement(uuid,boolean) to authenticated;

create or replace function public.strimmer_sign_art_agreement(p_agreement_id uuid,p_signature_path text)
returns public.strimmer_art_agreements language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_g public.strimmer_art_agreements%rowtype; v_result public.strimmer_art_agreements%rowtype;
begin
 if v_user is null then raise exception 'Sign in to continue.'; end if;
 if p_signature_path is null or p_signature_path !~ ('^'||v_user::text||'/[A-Za-z0-9._-]+ from public.strimmer_art_agreements where id=p_agreement_id for update;
 if not found then raise exception 'Agreement not found.'; end if;
 if v_g.status <> 'awaiting_signatures' then raise exception 'This agreement is no longer accepting signatures.'; end if;
 if v_user=v_g.seller_id then
  if v_g.seller_signed_at is not null then raise exception 'Seller has already signed.'; end if;
  update public.strimmer_art_agreements set seller_signed_at=now(),seller_signature_path=p_signature_path,updated_at=now() where id=p_agreement_id;
 elsif v_user=v_g.buyer_id then
  if v_g.buyer_signed_at is not null then raise exception 'Buyer has already signed.'; end if;
  update public.strimmer_art_agreements set buyer_signed_at=now(),buyer_signature_path=p_signature_path,updated_at=now() where id=p_agreement_id;
 else raise exception 'You are not a party to this agreement.'; end if;
 update public.strimmer_art_agreements set status='executed',executed_at=now(),updated_at=now() where id=p_agreement_id and seller_signed_at is not null and buyer_signed_at is not null;
 select * into v_result from public.strimmer_art_agreements where id=p_agreement_id;
 return v_result;
end; $$;
revoke all on function public.strimmer_sign_art_agreement(uuid,text) from public,anon;
grant execute on function public.strimmer_sign_art_agreement(uuid,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('strimmer-legal','strimmer-legal',false,1048576,array['image/png','image/jpeg']) on conflict(id) do nothing;
drop policy if exists "Parties upload own agreement signatures" on storage.objects;
create policy "Parties upload own agreement signatures" on storage.objects for insert to authenticated with check (bucket_id='strimmer-legal' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Parties read own agreement signatures" on storage.objects;
create policy "Parties read own agreement signatures" on storage.objects for select to authenticated using (bucket_id='strimmer-legal' and (storage.foldername(name))[1]=(select auth.uid())::text);
) then raise exception 'Invalid signature file path.'; end if;
 if not exists(select 1 from storage.objects where bucket_id='strimmer-legal' and name=p_signature_path) then raise exception 'Upload your signature before signing.'; end if;
 select * into v_g from public.strimmer_art_agreements where id=p_agreement_id for update;
 if not found then raise exception 'Agreement not found.'; end if;
 if v_g.status <> 'awaiting_signatures' then raise exception 'This agreement is no longer accepting signatures.'; end if;
 if v_user=v_g.seller_id then
  if v_g.seller_signed_at is not null then raise exception 'Seller has already signed.'; end if;
  update public.strimmer_art_agreements set seller_signed_at=now(),seller_signature_path=p_signature_path,updated_at=now() where id=p_agreement_id;
 elsif v_user=v_g.buyer_id then
  if v_g.buyer_signed_at is not null then raise exception 'Buyer has already signed.'; end if;
  update public.strimmer_art_agreements set buyer_signed_at=now(),buyer_signature_path=p_signature_path,updated_at=now() where id=p_agreement_id;
 else raise exception 'You are not a party to this agreement.'; end if;
 update public.strimmer_art_agreements set status='executed',executed_at=now(),updated_at=now() where id=p_agreement_id and seller_signed_at is not null and buyer_signed_at is not null;
 select * into v_result from public.strimmer_art_agreements where id=p_agreement_id;
 return v_result;
end; $$;
revoke all on function public.strimmer_sign_art_agreement(uuid,text) from public,anon;
grant execute on function public.strimmer_sign_art_agreement(uuid,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('strimmer-legal','strimmer-legal',false,1048576,array['image/png','image/jpeg']) on conflict(id) do nothing;
drop policy if exists "Parties upload own agreement signatures" on storage.objects;
create policy "Parties upload own agreement signatures" on storage.objects for insert to authenticated with check (bucket_id='strimmer-legal' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Parties read own agreement signatures" on storage.objects;
create policy "Parties read own agreement signatures" on storage.objects for select to authenticated using (bucket_id='strimmer-legal' and (storage.foldername(name))[1]=(select auth.uid())::text);

-- Finalize the agreement text with human-readable party names and allow both parties to view both signatures.
create or replace function public.strimmer_create_art_agreement(p_auction_id uuid,p_copyright_transfer boolean)
returns public.strimmer_art_agreements language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_a public.strimmer_art_auctions%rowtype; v_p public.strimmer_art_payments%rowtype; v_c public.creations%rowtype; v_g public.strimmer_art_agreements%rowtype; v_text text; v_seller_name text; v_buyer_name text;
begin
 if v_user is null then raise exception 'Sign in to continue.'; end if;
 select * into v_a from public.strimmer_art_auctions where id=p_auction_id;
 if not found then raise exception 'Auction not found.'; end if;
 select * into v_p from public.strimmer_art_payments where auction_id=p_auction_id;
 if not found or v_p.status <> 'paid' then raise exception 'Agreement can only be prepared after verified payment.'; end if;
 if v_user not in (v_a.seller_id,v_a.winner_id) then raise exception 'You are not a party to this sale.'; end if;
 select * into v_c from public.creations where id=v_a.creation_id;
 select coalesce(display_name,username,'Strimmer seller') into v_seller_name from public.profiles where id=v_a.seller_id;
 select coalesce(display_name,username,'Strimmer buyer') into v_buyer_name from public.profiles where id=v_a.winner_id;
 v_text:='STRIMMER ART SALE AGREEMENT'||E'\\n\\nArtwork: '||v_c.title||E'\\nSale price: '||v_p.amount||' '||v_p.currency||E'\\nSeller: '||coalesce(v_seller_name,v_a.seller_id::text)||E'\\nBuyer: '||coalesce(v_buyer_name,v_a.winner_id::text)||E'\\n\\nThe seller confirms that they are authorised to sell this artwork. The buyer confirms purchase at the verified auction price. The platform fee is 20%; the seller share is 80%. '||
 case when p_copyright_transfer then 'The seller agrees to assign the copyright in the artwork to the buyer upon execution of this agreement, subject to applicable law and any rights that cannot legally be assigned.' else 'The sale transfers ownership of the item only to the extent specified by the listing; copyright remains with the seller unless a separate written assignment is signed.' end||
 E'\\n\\nBoth parties must review and sign. This template is not legal advice and may require jurisdiction-specific review.';
 insert into public.strimmer_art_agreements(auction_id,payment_id,seller_id,buyer_id,agreement_text,artwork_title,artwork_snapshot,copyright_transfer)
 values(v_a.id,v_p.id,v_a.seller_id,v_a.winner_id,v_text,v_c.title,jsonb_build_object('creation_id',v_c.id,'title',v_c.title,'description',v_c.description,'file_name',v_c.file_name),p_copyright_transfer)
 on conflict(auction_id) do update set updated_at=now() returning * into v_g;
 return v_g;
end; $$;
revoke all on function public.strimmer_create_art_agreement(uuid,boolean) from public,anon;
grant execute on function public.strimmer_create_art_agreement(uuid,boolean) to authenticated;
drop policy if exists "Parties read own agreement signatures" on storage.objects;
drop policy if exists "Agreement parties read both signatures" on storage.objects;
create policy "Agreement parties read both signatures" on storage.objects for select to authenticated using (
 bucket_id='strimmer-legal' and exists (select 1 from public.strimmer_art_agreements a where (a.seller_signature_path=name or a.buyer_signature_path=name) and ((select auth.uid())=a.seller_id or (select auth.uid())=a.buyer_id))
);
