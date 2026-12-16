create or replace function public.strimmer_create_chapter_order(p_chapter_id uuid)
returns public.strimmer_chapter_orders
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_chapter public.strimmer_creation_chapters%rowtype; v_order public.strimmer_chapter_orders%rowtype;
begin
 if v_user is null then raise exception 'Sign in to purchase this chapter.'; end if;
 select ch.* into v_chapter from public.strimmer_creation_chapters ch join public.creations c on c.id=ch.creation_id
 where ch.id=p_chapter_id and c.status='published' and c.review_status='approved';
 if not found then raise exception 'This chapter is unavailable.'; end if;
 if v_chapter.creator_id=v_user then raise exception 'You cannot purchase your own chapter.'; end if;
 select * into v_order from public.strimmer_chapter_orders where chapter_id=p_chapter_id and buyer_id=v_user and status in ('pending','processing') order by created_at desc limit 1;
 if found then return v_order; end if;
 select * into v_order from public.strimmer_chapter_orders where chapter_id=p_chapter_id and buyer_id=v_user and status='paid' order by paid_at desc limit 1;
 if found then return v_order; end if;
 insert into public.strimmer_chapter_orders(chapter_id,creation_id,buyer_id,seller_id,amount,currency,status)
 values(v_chapter.id,v_chapter.creation_id,v_user,v_chapter.creator_id,250,'NGN','pending') returning * into v_order;
 return v_order;
end; $$;
revoke all on function public.strimmer_create_chapter_order(uuid) from public,anon;
grant execute on function public.strimmer_create_chapter_order(uuid) to authenticated;
