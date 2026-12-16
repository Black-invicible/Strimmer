-- Auctions feature: tables, RLS, and server-side bid/close logic.
-- Money is stored in kobo (BIGINT). 100 kobo = ₦1.
--
-- Draft feature schema supplied for Strimmer Auctions.
-- Review dependency names and security assumptions before applying as a Supabase migration.

create type auction_status as enum (
  'draft', 'live', 'closed', 'no_sale',
  'paid', 'agreement_signed', 'transferred'
);

create table auctions (
  id                  uuid primary key default gen_random_uuid(),
  content_id          uuid references content(id) on delete set null,
  seller_id           uuid not null references profiles(id),
  title               text not null check (char_length(title) between 3 and 140),
  start_price_kobo    bigint not null check (start_price_kobo > 0),
  min_increment_kobo  bigint not null default 500000,      -- ₦5,000
  current_price_kobo  bigint not null,                     -- start price until first bid
  current_bidder_id   uuid references profiles(id),
  bid_count           integer not null default 0,
  status              auction_status not null default 'draft',
  starts_at           timestamptz,
  ends_at             timestamptz,
  winning_bid_id      uuid,
  payment_due_at      timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table bids (
  id           uuid primary key default gen_random_uuid(),
  auction_id   uuid not null references auctions(id) on delete cascade,
  bidder_id    uuid not null references profiles(id),
  amount_kobo  bigint not null check (amount_kobo > 0),
  created_at   timestamptz not null default now()
);

create index bids_auction_amount_idx on bids (auction_id, amount_kobo desc, created_at asc);
create index auctions_status_ends_idx on auctions (status, ends_at);

-- Row-level security: everyone can read; nobody writes directly.
-- All writes go through the functions below (via Edge Functions).
alter table auctions enable row level security;
alter table bids enable row level security;

create policy "auctions readable by everyone"
  on auctions for select using (true);

create policy "bids readable by everyone"
  on bids for select using (true);

-- Sellers create listings only through the server; no direct insert/update policies.

-- ---------------------------------------------------------------
-- place_bid: validates and records a bid atomically.
-- Row lock (FOR UPDATE) prevents two bids from racing each other.
-- ---------------------------------------------------------------
create or replace function place_bid(
  p_auction uuid,
  p_bidder  uuid,
  p_amount  bigint
) returns bids
language plpgsql
security definer
set search_path = public
as $$
declare
  a auctions;
  b bids;
  required_min bigint;
begin
  select * into a from auctions where id = p_auction for update;

  if not found then
    raise exception 'AUCTION_NOT_FOUND';
  end if;
  if a.status <> 'live' then
    raise exception 'AUCTION_NOT_LIVE';
  end if;
  if a.ends_at is null or now() >= a.ends_at then
    raise exception 'AUCTION_ENDED';
  end if;
  if p_bidder = a.seller_id then
    raise exception 'SELLER_CANNOT_BID';
  end if;

  if a.bid_count = 0 then
    required_min := a.start_price_kobo;
  else
    required_min := a.current_price_kobo + a.min_increment_kobo;
  end if;

  if p_amount < required_min then
    raise exception 'BID_TOO_LOW:%', required_min;
  end if;

  insert into bids (auction_id, bidder_id, amount_kobo)
  values (p_auction, p_bidder, p_amount)
  returning * into b;

  update auctions
     set current_price_kobo = p_amount,
         current_bidder_id  = p_bidder,
         bid_count          = bid_count + 1,
         updated_at         = now()
   where id = p_auction;

  return b;
end;
$$;

-- Only the server (service role) may call place_bid.
revoke execute on function place_bid(uuid, uuid, bigint) from public, anon, authenticated;
grant  execute on function place_bid(uuid, uuid, bigint) to service_role;

-- ---------------------------------------------------------------
-- close_expired_auctions: run every few minutes by pg_cron.
-- Picks the highest bid (earliest wins ties), or marks no_sale.
-- ---------------------------------------------------------------
create or replace function close_expired_auctions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  a auctions;
  top_bid bids;
  closed_count integer := 0;
begin
  for a in
    select * from auctions
     where status = 'live' and ends_at <= now()
     for update skip locked
  loop
    select * into top_bid
      from bids
     where auction_id = a.id
     order by amount_kobo desc, created_at asc
     limit 1;

    if top_bid.id is null then
      update auctions set status = 'no_sale', updated_at = now() where id = a.id;
    else
      update auctions
         set status = 'closed',
             winning_bid_id = top_bid.id,
             payment_due_at = now() + interval '48 hours',
             updated_at = now()
       where id = a.id;
    end if;

    closed_count := closed_count + 1;
  end loop;

  return closed_count;
end;
$$;

revoke execute on function close_expired_auctions() from public, anon, authenticated;
grant  execute on function close_expired_auctions() to service_role;

-- Schedule: every 5 minutes (enable pg_cron in Supabase dashboard first).
-- select cron.schedule('close-auctions', '*/5 * * * *', $$select close_expired_auctions();$$);
