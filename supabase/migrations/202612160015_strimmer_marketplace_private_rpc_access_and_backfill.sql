grant usage on schema private to authenticated;
update public.strimmer_marketplace_orders o
set creator_percent=c.creator_percent,
    platform_percent=c.platform_percent,
    platform_fee=round(o.amount*c.platform_percent/100,2),
    creator_net=o.amount-round(o.amount*c.platform_percent/100,2)
from private.strimmer_marketplace_commission_config c
where c.id=true and o.status='paid' and o.creator_net is null;