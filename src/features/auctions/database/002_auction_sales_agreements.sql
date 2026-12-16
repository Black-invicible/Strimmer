-- Listings, payments, sale agreements and ownership.
-- Depends on: 20261216000000_auctions.sql
-- Money is stored in kobo (BIGINT). 100 kobo = ₦1.

-- Artwork fingerprint, set when a seller creates a listing.
alter table auctions
  add column if not exists artwork_sha256 text
  check (artwork_sha256 is null or artwork_sha256 ~ '^[a-f0-9]{64}$');

create type order_status as enum ('pending', 'paid', 'failed');
create type agreement_status as enum ('awaiting_signatures', 'signed');

create table orders (
  id                 uuid primary key default gen_random_uuid(),
  auction_id         uuid not null unique references auctions(id),
  buyer_id           uuid not null references profiles(id),
  seller_id          uuid not null references profiles(id),
  amount_kobo        bigint not null check (amount_kobo > 0),
  seller_kobo        bigint not null check (seller_kobo >= 0),
  fee_kobo           bigint not null check (fee_kobo >= 0),
  status             order_status not null default 'pending',
  provider_reference text not null unique,
  paid_at            timestamptz,
  created_at         timestamptz not null default now(),
  check (seller_kobo + fee_kobo = amount_kobo)
);

create table payouts (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null unique references orders(id),
  seller_id   uuid not null references profiles(id),
  amount_kobo bigint not null check (amount_kobo >= 0),
  status      text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  created_at  timestamptz not null default now(),
  paid_at     timestamptz
);

create table agreements (
  id             uuid primary key default gen_random_uuid(),
  auction_id     uuid not null unique references auctions(id),
  order_id       uuid not null unique references orders(id),
  buyer_id       uuid not null references profiles(id),
  seller_id      uuid not null references profiles(id),
  artwork_sha256 text not null,
  amount_kobo    bigint not null,
  terms_version  text not null default 'v1',
  status         agreement_status not null default 'awaiting_signatures',
  signed_at      timestamptz,
  created_at     timestamptz not null default now()
);

create table signatures (
  id             uuid primary key default gen_random_uuid(),
  agreement_id   uuid not null references agreements(id) on delete cascade,
  signer_id      uuid not null references profiles(id),
  party          text not null check (party in ('buyer', 'seller')),
  signature_name text not null check (char_length(signature_name) between 3 and 120),
  terms_version  text not null,
  ip_hash        text not null,
  signed_at      timestamptz not null default now(),
  unique (agreement_id, party)
);

create table ownership_records (
  id             uuid primary key default gen_random_uuid(),
  auction_id     uuid not null unique references auctions(id),
  owner_id       uuid not null references profiles(id),
  artwork_sha256 text not null,
  transferred_at timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Row-level security. Only the parties see their own money and
-- signature records. Ownership history is public (provenance).
-- All writes happen through service-role functions.
-- ---------------------------------------------------------------
alter table orders enable row level security;
alter table payouts enable row level security;
alter table agreements enable row level security;
alter table signatures enable row level security;
alter table ownership_records enable row level security;

create policy "parties read orders" on orders
  for select using (auth.uid() in (buyer_id, seller_id));

create policy "seller reads payouts" on payouts
  for select using (auth.uid() = seller_id);

create policy "parties read agreements" on agreements
  for select using (auth.uid() in (buyer_id, seller_id));

create policy "parties read signatures" on signatures
  for select using (
    exists (
      select 1 from agreements g
       where g.id = signatures.agreement_id
         and auth.uid() in (g.buyer_id, g.seller_id)
    )
  );

create policy "ownership readable by everyone" on ownership_records
  for select using (true);

-- ---------------------------------------------------------------
-- mark_order_paid: called by the payment webhook after Paystack
-- confirms a charge. Idempotent, so repeated webhooks are safe.
-- ---------------------------------------------------------------
create or replace function mark_order_paid(p_reference text, p_amount_kobo bigint)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  o orders;
  a auctions;
begin
  select * into o from orders where provider_reference = p_reference for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  -- Repeated webhook for an order we already processed: do nothing.
  if o.status = 'paid' then
    return o.id;
  end if;

  if p_amount_kobo <> o.amount_kobo then
    raise exception 'AMOUNT_MISMATCH';
  end if;

  select * into a from auctions where id = o.auction_id for update;
  if a.status <> 'closed' then
    raise exception 'AUCTION_NOT_CLOSED';
  end if;
  if a.artwork_sha256 is null then
    raise exception 'MISSING_ARTWORK_HASH';
  end if;

  update orders set status = 'paid', paid_at = now() where id = o.id;
  update auctions set status = 'paid', updated_at = now() where id = a.id;

  insert into payouts (order_id, seller_id, amount_kobo)
    values (o.id, o.seller_id, o.seller_kobo);

  insert into agreements (auction_id, order_id, buyer_id, seller_id, artwork_sha256, amount_kobo)
    values (a.id, o.id, o.buyer_id, o.seller_id, a.artwork_sha256, o.amount_kobo);

  return o.id;
end;
$$;

-- ---------------------------------------------------------------
-- record_signature: validates the signer is a party, stores one
-- signature per party, and transfers ownership once both sign.
-- ---------------------------------------------------------------
create or replace function record_signature(
  p_agreement uuid,
  p_signer uuid,
  p_name text,
  p_terms_version text,
  p_ip_hash text
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  g agreements;
  v_party text;
  v_count integer;
begin
  select * into g from agreements where id = p_agreement for update;
  if not found then
    raise exception 'AGREEMENT_NOT_FOUND';
  end if;
  if g.status <> 'awaiting_signatures' then
    raise exception 'AGREEMENT_ALREADY_SIGNED';
  end if;
  if p_terms_version <> g.terms_version then
    raise exception 'TERMS_VERSION_MISMATCH';
  end if;

  if p_signer = g.buyer_id then
    v_party := 'buyer';
  elsif p_signer = g.seller_id then
    v_party := 'seller';
  else
    raise exception 'NOT_A_PARTY';
  end if;

  if exists (select 1 from signatures where agreement_id = g.id and party = v_party) then
    raise exception 'ALREADY_SIGNED';
  end if;

  insert into signatures (agreement_id, signer_id, party, signature_name, terms_version, ip_hash)
    values (g.id, p_signer, v_party, p_name, p_terms_version, p_ip_hash);

  select count(*) into v_count from signatures where agreement_id = g.id;

  if v_count = 2 then
    update agreements set status = 'signed', signed_at = now() where id = g.id;
    update auctions set status = 'agreement_signed', updated_at = now() where id = g.auction_id;
    update auctions set status = 'transferred', updated_at = now() where id = g.auction_id;
    insert into ownership_records (auction_id, owner_id, artwork_sha256)
      values (g.auction_id, g.buyer_id, g.artwork_sha256);
    return 'signed';
  end if;

  return 'awaiting_signatures';
end;
$$;

-- ---------------------------------------------------------------
-- expire_unpaid_auctions: closed auctions not paid by the deadline
-- become no_sale. Run from pg_cron every 15 minutes.
-- ---------------------------------------------------------------
create or replace function expire_unpaid_auctions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  update auctions a
     set status = 'no_sale', updated_at = now()
   where a.status = 'closed'
     and a.payment_due_at < now()
     and not exists (
       select 1 from orders o where o.auction_id = a.id and o.status = 'paid'
     );
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Only the service role may run these.
revoke execute on function mark_order_paid(text, bigint) from public, anon, authenticated;
revoke execute on function record_signature(uuid, uuid, text, text, text) from public, anon, authenticated;
revoke execute on function expire_unpaid_auctions() from public, anon, authenticated;
grant  execute on function mark_order_paid(text, bigint) to service_role;
grant  execute on function record_signature(uuid, uuid, text, text, text) to service_role;
grant  execute on function expire_unpaid_auctions() to service_role;

-- Schedule (after enabling pg_cron):
-- select cron.schedule('expire-unpaid', '*/15 * * * *', $$select expire_unpaid_auctions();$$);