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
  select * into v_order from public.strimmer_marketplace_orders where creation_id = p_creation_id and buyer_id = v_user and status = 'paid' order by paid_at desc limit 1;
  if found then return v_order; end if;
  select * into v_order from public.strimmer_marketplace_orders where creation_id = p_creation_id and buyer_id = v_user and status in ('pending','processing') order by created_at desc limit 1;
  if found then return v_order; end if;
  insert into public.strimmer_marketplace_orders (creation_id,buyer_id,seller_id,amount,currency,status) values (p_creation_id,v_user,v_creation.creator_id,v_creation.price,'NGN','pending') returning * into v_order;
  return v_order;
end;
$$;
revoke all on function public.strimmer_create_marketplace_order(uuid) from public, anon;
grant execute on function public.strimmer_create_marketplace_order(uuid) to authenticated;