-- Strimmer art auction foundation
create table if not exists public.strimmer_art_auctions (
 id uuid primary key default gen_random_uuid(),
 creation_id uuid not null unique references public.creations(id) on delete restrict,
 seller_id uuid not null references auth.users(id) on delete restrict,
 starting_price numeric(14,2) not null check (starting_price > 0),
 currency text not null default 'NGN' check (currency in ('NGN','USD','GBP','EUR')),
 starts_at timestamptz not null default now(),
 ends_at timestamptz not null default (now() + interval '30 days'),
 status text not null default 'scheduled' check (status in ('scheduled','live','ended','awaiting_payment','paid','cancelled','disputed')),
 highest_bid_id uuid,
 highest_bid_amount numeric(14,2),
 winner_id uuid references auth.users(id) on delete restrict,
 payment_deadline timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (ends_at > starts_at)
);
create index if not exists strimmer_art_auctions_feed_idx on public.strimmer_art_auctions(status,ends_at);
create index if not exists strimmer_art_auctions_seller_idx on public.strimmer_art_auctions(seller_id,created_at desc);
create table if not exists public.strimmer_art_bids (
 id uuid primary key default gen_random_uuid(),
 auction_id uuid not null references public.strimmer_art_auctions(id) on delete restrict,
 bidder_id uuid not null references auth.users(id) on delete restrict,
 amount numeric(14,2) not null check (amount > 0),
 created_at timestamptz not null default now(),
 unique(auction_id,bidder_id,amount)
);
create index if not exists strimmer_art_bids_rank_idx on public.strimmer_art_bids(auction_id,amount desc,created_at asc);
alter table public.strimmer_art_auctions enable row level security;
alter table public.strimmer_art_bids enable row level security;
grant select on public.strimmer_art_auctions to anon,authenticated;
grant insert,update,delete on public.strimmer_art_auctions to authenticated;
grant select on public.strimmer_art_bids to authenticated;
drop policy if exists "Public can view live art auctions" on public.strimmer_art_auctions;
create policy "Public can view live art auctions" on public.strimmer_art_auctions for select to anon,authenticated using (status in ('live','ended','awaiting_payment','paid'));
drop policy if exists "Sellers can view own art auctions" on public.strimmer_art_auctions;
create policy "Sellers can view own art auctions" on public.strimmer_art_auctions for select to authenticated using ((select auth.uid())=seller_id);
drop policy if exists "Sellers can create own art auctions" on public.strimmer_art_auctions;
create policy "Sellers can create own art auctions" on public.strimmer_art_auctions for insert to authenticated with check ((select auth.uid())=seller_id and status='scheduled' and highest_bid_id is null and winner_id is null and ends_at <= starts_at + interval '30 days' and ends_at > starts_at);
drop policy if exists "Sellers can update own scheduled auctions" on public.strimmer_art_auctions;
create policy "Sellers can update own scheduled auctions" on public.strimmer_art_auctions for update to authenticated using ((select auth.uid())=seller_id and status='scheduled') with check ((select auth.uid())=seller_id and status='scheduled');
drop policy if exists "Sellers can cancel own scheduled auctions" on public.strimmer_art_auctions;
create policy "Sellers can cancel own scheduled auctions" on public.strimmer_art_auctions for delete to authenticated using ((select auth.uid())=seller_id and status='scheduled');
drop policy if exists "Users can view bids on visible auctions" on public.strimmer_art_bids;
create policy "Users can view bids on visible auctions" on public.strimmer_art_bids for select to authenticated using (exists(select 1 from public.strimmer_art_auctions a where a.id=auction_id and (a.status in ('live','ended','awaiting_payment','paid') or a.seller_id=(select auth.uid()))));
revoke insert on public.strimmer_art_bids from authenticated;
create or replace function public.strimmer_place_art_bid(p_auction_id uuid,p_amount numeric)
returns public.strimmer_art_bids language plpgsql security definer set search_path=''
as $$
declare v_user uuid := auth.uid(); v_auction public.strimmer_art_auctions%rowtype; v_bid public.strimmer_art_bids%rowtype;
begin
 if v_user is null then raise exception 'Sign in to place a bid.'; end if;
 if p_amount is null or p_amount <= 0 then raise exception 'Enter a valid bid amount.'; end if;
 select * into v_auction from public.strimmer_art_auctions where id=p_auction_id for update;
 if not found then raise exception 'Auction not found.'; end if;
 if v_auction.seller_id=v_user then raise exception 'You cannot bid on your own artwork.'; end if;
 if v_auction.status <> 'live' or now() < v_auction.starts_at or now() >= v_auction.ends_at then raise exception 'This auction is not accepting bids.'; end if;
 if p_amount <= coalesce(v_auction.highest_bid_amount,v_auction.starting_price-0.01) then raise exception 'Your bid must be higher than the current highest bid.'; end if;
 insert into public.strimmer_art_bids(auction_id,bidder_id,amount) values(p_auction_id,v_user,p_amount) returning * into v_bid;
 update public.strimmer_art_auctions set highest_bid_id=v_bid.id,highest_bid_amount=v_bid.amount,winner_id=v_user,updated_at=now() where id=p_auction_id;
 return v_bid;
end; $$;
revoke all on function public.strimmer_place_art_bid(uuid,numeric) from public,anon;
grant execute on function public.strimmer_place_art_bid(uuid,numeric) to authenticated;
create or replace function public.strimmer_refresh_art_auction_states()
returns integer language plpgsql security definer set search_path=''
as $$
declare v_count integer;
begin
 update public.strimmer_art_auctions set status='live',updated_at=now() where status='scheduled' and starts_at<=now() and ends_at>now();
 get diagnostics v_count = row_count;
 update public.strimmer_art_auctions set status=case when winner_id is null then 'ended' else 'awaiting_payment' end,payment_deadline=case when winner_id is null then null else now()+interval '48 hours' end,updated_at=now() where status='live' and ends_at<=now();
 return v_count;
end; $$;
revoke all on function public.strimmer_refresh_art_auction_states() from public,anon,authenticated;
create or replace function public.strimmer_validate_art_auction()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_creator uuid;
begin
 select creator_id into v_creator from public.creations where id=new.creation_id;
 if v_creator is null or v_creator <> new.seller_id then raise exception 'Only the creator who owns this artwork can auction it.'; end if;
 if new.ends_at > new.starts_at + interval '30 days' then raise exception 'Artwork auctions cannot exceed 30 days.'; end if;
 return new;
end; $$;
revoke all on function public.strimmer_validate_art_auction() from public,anon,authenticated;
drop trigger if exists strimmer_validate_art_auction_trigger on public.strimmer_art_auctions;
create trigger strimmer_validate_art_auction_trigger before insert or update of creation_id,seller_id,starts_at,ends_at on public.strimmer_art_auctions for each row execute function public.strimmer_validate_art_auction();
comment on table public.strimmer_art_auctions is 'Timed artwork auctions. Payment, copyright transfer and seller payout require verified payment and signed agreement workflows.';
comment on table public.strimmer_art_bids is 'Immutable bid history; bids are placed through a transaction-safe RPC.';