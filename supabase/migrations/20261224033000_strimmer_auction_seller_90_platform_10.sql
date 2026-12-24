-- Strimmer Auctions: seller receives 90%, platform fee is 10%.
-- Existing payment records are not rewritten; this governs new payment records and agreements.

create or replace function public.strimmer_create_art_payment(p_auction_id uuid, p_provider text)
returns public.strimmer_art_payments
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_a public.strimmer_art_auctions%rowtype;
  v_p public.strimmer_art_payments%rowtype;
  v_amount numeric(14,2);
begin
  if v_user is null then raise exception 'Sign in to continue.'; end if;
  if p_provider not in ('paystack','flutterwave') then raise exception 'Unsupported payment provider.'; end if;
  select * into v_a from public.strimmer_art_auctions where id = p_auction_id for update;
  if not found then raise exception 'Auction not found.'; end if;
  if v_a.status <> 'awaiting_payment' or v_a.winner_id <> v_user or v_a.payment_deadline is null or now() > v_a.payment_deadline then
    raise exception 'Only the confirmed winner can pay within the payment window.';
  end if;
  v_amount := coalesce(v_a.highest_bid_amount, v_a.starting_price);
  insert into public.strimmer_art_payments
    (auction_id,buyer_id,seller_id,amount,currency,platform_fee,seller_net,provider,status)
  values
    (v_a.id,v_user,v_a.seller_id,v_amount,v_a.currency,round(v_amount * 0.10, 2),v_amount - round(v_amount * 0.10, 2),p_provider,'pending')
  on conflict (auction_id) do update set updated_at = now()
  returning * into v_p;
  return v_p;
end;
$function$;

create or replace function public.strimmer_create_art_agreement(p_auction_id uuid, p_copyright_transfer boolean)
returns public.strimmer_art_agreements
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_a public.strimmer_art_auctions%rowtype;
  v_p public.strimmer_art_payments%rowtype;
  v_c public.creations%rowtype;
  v_g public.strimmer_art_agreements%rowtype;
  v_text text;
  v_seller_name text;
  v_buyer_name text;
begin
  if v_user is null then raise exception 'Sign in to continue.'; end if;
  select * into v_a from public.strimmer_art_auctions where id = p_auction_id;
  if not found then raise exception 'Auction not found.'; end if;
  select * into v_p from public.strimmer_art_payments where auction_id = p_auction_id;
  if not found or v_p.status <> 'paid' then raise exception 'Agreement can only be prepared after verified payment.'; end if;
  if v_user not in (v_a.seller_id,v_a.winner_id) then raise exception 'You are not a party to this sale.'; end if;
  select * into v_c from public.creations where id = v_a.creation_id;
  select coalesce(display_name,username,'Strimmer seller') into v_seller_name from public.profiles where id = v_a.seller_id;
  select coalesce(display_name,username,'Strimmer buyer') into v_buyer_name from public.profiles where id = v_a.winner_id;
  v_text := 'STRIMMER ART SALE AGREEMENT'
    || E'\n\nArtwork: ' || v_c.title
    || E'\nSale price: ' || v_p.amount || ' ' || v_p.currency
    || E'\nSeller: ' || coalesce(v_seller_name,v_a.seller_id::text)
    || E'\nBuyer: ' || coalesce(v_buyer_name,v_a.winner_id::text)
    || E'\n\nThe seller confirms that they are authorised to sell this artwork. The buyer confirms purchase at the verified auction price. The Strimmer platform fee is 10%; the seller receives 90%. '
    || case when p_copyright_transfer
      then 'The seller agrees to assign the copyright in the artwork to the buyer upon execution of this agreement, subject to applicable law and any rights that cannot legally be assigned.'
      else 'The sale transfers ownership of the item only to the extent specified by the listing; copyright remains with the seller unless a separate written assignment is signed.'
    end
    || E'\n\nBoth parties must review and sign. This template is not legal advice and may require jurisdiction-specific review.';
  insert into public.strimmer_art_agreements
    (auction_id,payment_id,seller_id,buyer_id,agreement_text,artwork_title,artwork_snapshot,copyright_transfer)
  values
    (v_a.id,v_p.id,v_a.seller_id,v_a.winner_id,v_text,v_c.title,
     jsonb_build_object('creation_id',v_c.id,'title',v_c.title,'description',v_c.description,'file_name',v_c.file_name),
     p_copyright_transfer)
  on conflict (auction_id) do update set updated_at = now()
  returning * into v_g;
  return v_g;
end;
$function$;
