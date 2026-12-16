create table if not exists public.strimmer_account_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in (
    'study_kids','study_teenager','study_youth','study_adult',
    'business_upcoming','business_uprising','religion','artist','creator','organization'
  )),
  display_label text not null,
  status text not null default 'pending' check (status in ('pending','active','rejected','suspended')),
  details jsonb not null default '{}'::jsonb,
  is_primary boolean not null default false,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, category)
);

create index if not exists strimmer_account_categories_user_idx
  on public.strimmer_account_categories(user_id);
create index if not exists strimmer_account_categories_public_idx
  on public.strimmer_account_categories(status, category)
  where status = 'active';

alter table public.strimmer_account_categories enable row level security;
grant select on public.strimmer_account_categories to anon, authenticated;
grant insert, update, delete on public.strimmer_account_categories to authenticated;

drop policy if exists "Public can view active Strimmer account categories" on public.strimmer_account_categories;
create policy "Public can view active Strimmer account categories"
on public.strimmer_account_categories for select to anon, authenticated
using (status = 'active');

drop policy if exists "Users can view their own Strimmer account categories" on public.strimmer_account_categories;
create policy "Users can view their own Strimmer account categories"
on public.strimmer_account_categories for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can submit their own Strimmer account categories" on public.strimmer_account_categories;
create policy "Users can submit their own Strimmer account categories"
on public.strimmer_account_categories for insert to authenticated
with check ((select auth.uid()) = user_id and status = 'pending' and reviewed_at is null);

drop policy if exists "Users can edit pending Strimmer account categories" on public.strimmer_account_categories;
create policy "Users can edit pending Strimmer account categories"
on public.strimmer_account_categories for update to authenticated
using ((select auth.uid()) = user_id and status = 'pending')
with check ((select auth.uid()) = user_id and status = 'pending' and reviewed_at is null);

drop policy if exists "Users can delete pending Strimmer account categories" on public.strimmer_account_categories;
create policy "Users can delete pending Strimmer account categories"
on public.strimmer_account_categories for delete to authenticated
using ((select auth.uid()) = user_id and status = 'pending');

comment on table public.strimmer_account_categories is
'Multiple verified account identities for Strimmer. Active categories can display badges across the single unified feed; user submissions remain pending until reviewed.';