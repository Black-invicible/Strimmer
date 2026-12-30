-- Strimmer Pages. NOT YET APPLIED: review, then run in the Supabase SQL editor.
-- Anyone can read pages; only the owner can change or delete their page.
-- Members follow pages for themselves only.

create table if not exists public.strimmer_pages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  category text not null default 'Business' check (char_length(category) between 2 and 40),
  description text not null default '' check (char_length(description) <= 500),
  avatar_url text,
  cover_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.strimmer_page_followers (
  page_id uuid not null references public.strimmer_pages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (page_id, user_id)
);

create index if not exists strimmer_pages_category_idx on public.strimmer_pages (category, created_at desc);

alter table public.strimmer_pages enable row level security;
alter table public.strimmer_page_followers enable row level security;

create policy "Pages are visible to everyone" on public.strimmer_pages for select to anon, authenticated using (true);
create policy "Members can create their own page" on public.strimmer_pages for insert to authenticated with check (owner_id = auth.uid());
create policy "Owners can update their page" on public.strimmer_pages for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owners can delete their page" on public.strimmer_pages for delete to authenticated using (owner_id = auth.uid());

create policy "Follows are visible to everyone" on public.strimmer_page_followers for select to anon, authenticated using (true);
create policy "Members follow pages for themselves" on public.strimmer_page_followers for insert to authenticated with check (user_id = auth.uid());
create policy "Members can unfollow for themselves" on public.strimmer_page_followers for delete to authenticated using (user_id = auth.uid());
