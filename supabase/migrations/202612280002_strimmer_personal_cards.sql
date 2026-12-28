-- Strimmer Personal Cards: private card requests and fulfilment tracking.
-- These are application records and design previews, not issued payment-card credentials.

create table if not exists public.strimmer_card_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  card_type text not null check (card_type in ('gold','black_premium','student','creator')),
  status text not null default 'requested' check (status in ('requested','approved','printed','shipped','delivered','activation_requested','active','rejected')),
  delivery_name text not null check (char_length(delivery_name) between 2 and 100),
  delivery_phone text not null check (char_length(delivery_phone) between 5 and 24),
  delivery_address text not null check (char_length(delivery_address) between 5 and 400),
  delivery_city text not null check (char_length(delivery_city) between 2 and 80),
  delivery_state text not null check (char_length(delivery_state) between 2 and 80),
  tracking_number text,
  estimated_delivery date,
  admin_note text,
  issuer_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists strimmer_card_orders_user_created_idx
  on public.strimmer_card_orders(user_id, created_at desc);
create index if not exists strimmer_card_orders_status_created_idx
  on public.strimmer_card_orders(status, created_at desc);

alter table public.strimmer_card_orders enable row level security;

create policy "Members can read their own card requests"
  on public.strimmer_card_orders for select to authenticated
  using (user_id = auth.uid());

create policy "Card administrators can read all requests"
  on public.strimmer_card_orders for select to authenticated
  using (exists (select 1 from public.strimmer_admin_users a where a.user_id = auth.uid()));

create policy "Members can request their own cards"
  on public.strimmer_card_orders for insert to authenticated
  with check (user_id = auth.uid() and status = 'requested');

create policy "Card administrators can update requests"
  on public.strimmer_card_orders for update to authenticated
  using (exists (select 1 from public.strimmer_admin_users a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.strimmer_admin_users a where a.user_id = auth.uid()));

create or replace function public.request_strimmer_card_activation(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.strimmer_card_orders
     set status = 'activation_requested', updated_at = now()
   where id = p_order_id
     and user_id = auth.uid()
     and status = 'delivered';
  if not found then
    raise exception 'Only a delivered card can be submitted for activation.';
  end if;
end;
$$;

revoke all on function public.request_strimmer_card_activation(uuid) from public;
grant execute on function public.request_strimmer_card_activation(uuid) to authenticated;
grant select, insert, update on public.strimmer_card_orders to authenticated;
