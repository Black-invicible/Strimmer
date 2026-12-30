-- Posts on Strimmer Pages. NOT YET APPLIED: review, then run in the Supabase SQL editor.
-- Anyone can read page posts. Only the page owner can publish, and authors can delete their own posts.

create table if not exists public.strimmer_page_posts (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.strimmer_pages(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists strimmer_page_posts_page_idx on public.strimmer_page_posts (page_id, created_at desc);

alter table public.strimmer_page_posts enable row level security;

create policy "Page posts are visible to everyone"
  on public.strimmer_page_posts for select to anon, authenticated using (true);

create policy "Page owners can publish"
  on public.strimmer_page_posts for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (select 1 from public.strimmer_pages p where p.id = page_id and p.owner_id = auth.uid())
  );

create policy "Authors can delete their posts"
  on public.strimmer_page_posts for delete to authenticated
  using (author_id = auth.uid());
