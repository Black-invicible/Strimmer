create index if not exists creations_marketplace_public_created_idx
  on public.creations (created_at desc)
  where status = 'published' and review_status = 'approved';

create index if not exists creations_creator_storefront_idx
  on public.creations (creator_id, created_at desc)
  where status = 'published' and review_status = 'approved';
