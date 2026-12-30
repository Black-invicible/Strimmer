-- Strimmer-owned auction creation endpoint. Keeps ownership and pricing validation server-side.
create or replace function public.strimmer_create_art_auction(
  p_creation_id uuid,
  p_starting_price numeric,
  p_currency text default 'NGN'
)
returns public.strimmer_art_auctions
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_creation public.creations%rowtype;
  v_auction public.strimmer_art_auctions%rowtype;
  v_now timestamptz := now();
begin
  if v_user is null then raise exception 'Sign in to create an auction.'; end if;
  if p_starting_price is null or p_starting_price < 1000 or p_starting_price > 1000000000 then
    raise exception 'Starting price must be between ₦1,000 and ₦1,000,000,000.';
  end if;
  if p_currency not in ('NGN','USD','GBP','EUR') then raise exception 'Unsupported auction currency.'; end if;
  select * into v_creation from public.creations where id = p_creation_id for share;
  if not found then raise exception 'Artwork not found.'; end if;
  if v_creation.creator_id <> v_user then raise exception 'Only the artwork owner can create this auction.'; end if;
  if exists (select 1 from public.strimmer_art_auctions where creation_id = p_creation_id and status not in ('cancelled','ended')) then
    raise exception 'This artwork already has an active auction.';
  end if;
  insert into public.strimmer_art_auctions
    (creation_id,seller_id,starting_price,currency,starts_at,ends_at,status)
  values
    (p_creation_id,v_user,p_starting_price,p_currency,v_now,v_now + interval '30 days','live')
  returning * into v_auction;
  return v_auction;
end;
$function$;
revoke all on function public.strimmer_create_art_auction(uuid,numeric,text) from public, anon;
grant execute on function public.strimmer_create_art_auction(uuid,numeric,text) to authenticated;
