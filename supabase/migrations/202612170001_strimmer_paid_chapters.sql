create table if not exists public.strimmer_creation_chapters (
 id uuid primary key default gen_random_uuid(),
 creation_id uuid not null references public.creations(id) on delete cascade,
 creator_id uuid not null references auth.users(id) on delete cascade,
 chapter_number integer not null check (chapter_number > 0),
 title text not null check (length(trim(title)) between 1 and 180),
 preview_text text not null default '' check (length(preview_text) <= 5000),
 file_path text not null unique,
 file_name text not null,
 file_size bigint not null check (file_size > 0 and file_size <= 52428800),
 mime_type text not null,
 price numeric(12,2) not null default 250 check (price = 250),
 created_at timestamptz not null default now(),
 unique(creation_id,chapter_number)
);
create index if not exists strimmer_creation_chapters_creation_idx on public.strimmer_creation_chapters(creation_id,chapter_number);
alter table public.strimmer_creation_chapters enable row level security;
create policy "Published chapters and creator chapters are visible" on public.strimmer_creation_chapters for select to anon,authenticated using (
 exists(select 1 from public.creations c where c.id=creation_id and c.status='published' and c.review_status='approved')
 or creator_id=auth.uid()
);
create policy "Creators manage their own chapters" on public.strimmer_creation_chapters for insert to authenticated with check (
 creator_id=auth.uid() and exists(select 1 from public.creations c where c.id=creation_id and c.creator_id=auth.uid())
);
create policy "Creators delete their own chapters" on public.strimmer_creation_chapters for delete to authenticated using (creator_id=auth.uid());
grant select on public.strimmer_creation_chapters to anon,authenticated;
grant insert,delete on public.strimmer_creation_chapters to authenticated;

create table if not exists public.strimmer_chapter_orders (
 id uuid primary key default gen_random_uuid(),
 chapter_id uuid not null references public.strimmer_creation_chapters(id) on delete restrict,
 creation_id uuid not null references public.creations(id) on delete restrict,
 buyer_id uuid not null references auth.users(id) on delete restrict,
 seller_id uuid not null references auth.users(id) on delete restrict,
 amount numeric(12,2) not null default 250 check(amount=250),
 currency text not null default 'NGN' check(currency='NGN'),
 provider text not null default 'paystack',
 provider_reference text unique,
 checkout_url text,
 status text not null default 'pending' check(status in ('pending','processing','paid','failed','refunded')),
 paid_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint chapter_buyer_not_seller check(buyer_id<>seller_id)
);
create index if not exists strimmer_chapter_orders_buyer_idx on public.strimmer_chapter_orders(buyer_id,created_at desc);
alter table public.strimmer_chapter_orders enable row level security;
create policy "Chapter buyers and sellers view orders" on public.strimmer_chapter_orders for select to authenticated using(auth.uid()=buyer_id or auth.uid()=seller_id);
grant select on public.strimmer_chapter_orders to authenticated;

create or replace function public.strimmer_create_chapter_order(p_chapter_id uuid)
returns public.strimmer_chapter_orders language plpgsql security invoker set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_chapter public.strimmer_creation_chapters%rowtype; v_order public.strimmer_chapter_orders%rowtype;
begin
 if v_user is null then raise exception 'Sign in to purchase this chapter.'; end if;
 select ch.* into v_chapter from public.strimmer_creation_chapters ch join public.creations c on c.id=ch.creation_id
 where ch.id=p_chapter_id and c.status='published' and c.review_status='approved';
 if not found then raise exception 'This chapter is unavailable.'; end if;
 if v_chapter.creator_id=v_user then raise exception 'You cannot purchase your own chapter.'; end if;
 select * into v_order from public.strimmer_chapter_orders where chapter_id=p_chapter_id and buyer_id=v_user and status in ('pending','processing') order by created_at desc limit 1;
 if found then return v_order; end if;
 if exists(select 1 from public.strimmer_chapter_orders where chapter_id=p_chapter_id and buyer_id=v_user and status='paid') then
   select * into v_order from public.strimmer_chapter_orders where chapter_id=p_chapter_id and buyer_id=v_user and status='paid' order by paid_at desc limit 1;
   return v_order;
 end if;
 insert into public.strimmer_chapter_orders(chapter_id,creation_id,buyer_id,seller_id,amount,currency,status)
 values(v_chapter.id,v_chapter.creation_id,v_user,v_chapter.creator_id,250,'NGN','pending') returning * into v_order;
 return v_order;
end; $$;
revoke all on function public.strimmer_create_chapter_order(uuid) from public,anon;
grant execute on function public.strimmer_create_chapter_order(uuid) to authenticated;

drop policy if exists "Buyers can read purchased creation chapter files" on storage.objects;
create policy "Buyers can read purchased creation chapter files" on storage.objects for select to authenticated using(
 bucket_id='strimmer-creations' and exists(
  select 1 from public.strimmer_creation_chapters ch join public.strimmer_chapter_orders o on o.chapter_id=ch.id
  where ch.file_path=objects.name and o.buyer_id=auth.uid() and o.status='paid'
 )
);
