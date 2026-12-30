alter table public.strimmer_groups
  add column if not exists category text not null default 'General';

update public.strimmer_groups
set category = 'General'
where category is null or btrim(category) = '';

create index if not exists strimmer_groups_public_category_created_idx
  on public.strimmer_groups (is_public, category, created_at desc);

create index if not exists strimmer_groups_public_created_idx
  on public.strimmer_groups (is_public, created_at desc);
