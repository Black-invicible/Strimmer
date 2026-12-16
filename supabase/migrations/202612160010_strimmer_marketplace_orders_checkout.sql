create table if not exists public.strimmer_marketplace_orders (
  id uuid primary key default gen_random_uuid(),
  creation_id uuid not null references public.creations(id) on delete restrict,
  buyer_id uuid not null references auth.users(id) on delete restrict,
  seller_id uuid not null references auth.users(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  provider text not null default 'paystack',
  provider_reference text unique,
  checkout_url text,
  status text not null default 'pending' check (status in ('pending','processing','paid','failed','refunded')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketplace_buyer_not_seller check (buyer_id <> seller_id)
);
create index if not exists strimmer_marketplace_orders_buyer_idx on public.strimmer_marketplace_orders (buyer_id, created_at desc);
create index if not exists strimmer_marketplace_orders_seller_idx on public.strimmer_marketplace_orders (seller_id, created_at desc);
create index if not exists strimmer_marketplace_orders_creation_idx on public.strimmer_marketplace_orders (creation_id, created_at desc);
alter table public.strimmer_marketplace_orders enable row level security;
create policy "Marketplace order parties can view orders" on public.strimmer_marketplace_orders for select to authenticated using (auth.uid() = buyer_id or auth.uid() = seller_id);
create policy "Marketplace buyers can create valid pending orders" on public.strimmer_marketplace_orders for insert to authenticated with check (
  auth.uid() = buyer_id and status = 'pending' and provider = 'paystack'
  and exists (select 1 from public.creations c where c.id = creation_id and c.creator_id = seller_id and c.status = 'published' and c.review_status = 'approved' and c.price = amount and c.price > 0 and c.file_path is not null and c.creator_id <> auth.uid())
);
create or replace function public.strimmer_create_marketplace_order(p_creation_id uuid)
returns public.strimmer_marketplace_orders language plpgsql security invoker set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid(); v_creation public.creations%rowtype; v_order public.strimmer_marketplace_orders%rowtype;
begin
  if v_user is null then raise exception 'Sign in to purchase this creation.'; end if;
  select * into v_creation from public.creations where id = p_creation_id and status = 'published' and review_status = 'approved';
  if not found then raise exception 'This creation is not available for purchase.'; end if;
  if v_creation.creator_id = v_user then raise exception 'You cannot purchase your own creation.'; end if;
  if v_creation.price <= 0 or v_creation.file_path is null then raise exception 'This creation is not available for paid digital checkout.'; end if;
  select * into v_order from public.strimmer_marketplace_orders where creation_id = p_creation_id and buyer_id = v_user and status in ('pending','processing') order by created_at desc limit 1;
  if found then return v_order; end if;
  insert into public.strimmer_marketplace_orders (creation_id,buyer_id,seller_id,amount,currency,status) values (p_creation_id,v_user,v_creation.creator_id,v_creation.price,'NGN','pending') returning * into v_order;
  return v_order;
end;
$$;
revoke all on function public.strimmer_create_marketplace_order(uuid) from public, anon;
grant execute on function public.strimmer_create_marketplace_order(uuid) to authenticated;
grant select,insert on public.strimmer_marketplace_orders to authenticated;
