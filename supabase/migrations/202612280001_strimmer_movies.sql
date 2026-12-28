-- Strimmer Movies (Moviebox). NOT YET APPLIED: review, then run in the Supabase SQL editor.
-- Titles are published by admins. Members can only read published titles.
-- Video and poster files live in a private storage bucket and are played through short-lived signed URLs.

create table if not exists public.strimmer_movies (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  synopsis text not null default '' check (char_length(synopsis) <= 2000),
  genre text not null default 'Drama' check (char_length(genre) between 1 and 40),
  release_year integer check (release_year between 1900 and 2100),
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  rating numeric(2,1) not null default 0 check (rating >= 0 and rating <= 5),
  review_count integer not null default 0 check (review_count >= 0),
  poster_path text,
  video_path text,
  trending boolean not null default false,
  is_new boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists strimmer_movies_published_idx on public.strimmer_movies (status, trending, created_at desc);

alter table public.strimmer_movies enable row level security;

create policy "Published movies are visible to everyone"
  on public.strimmer_movies for select
  to anon, authenticated
  using (status = 'published');

create policy "Admins can read every movie"
  on public.strimmer_movies for select
  to authenticated
  using (exists (select 1 from public.strimmer_admin_users a where a.user_id = auth.uid()));

create policy "Admins can add movies"
  on public.strimmer_movies for insert
  to authenticated
  with check (exists (select 1 from public.strimmer_admin_users a where a.user_id = auth.uid()));

create policy "Admins can update movies"
  on public.strimmer_movies for update
  to authenticated
  using (exists (select 1 from public.strimmer_admin_users a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.strimmer_admin_users a where a.user_id = auth.uid()));

create policy "Admins can delete movies"
  on public.strimmer_movies for delete
  to authenticated
  using (exists (select 1 from public.strimmer_admin_users a where a.user_id = auth.uid()));

-- Private bucket for movie files and posters
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'strimmer-movies',
  'strimmer-movies',
  false,
  52428800,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','video/x-m4v']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Members can create signed links only for files of published titles
create policy "Members can read published movie files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'strimmer-movies'
    and exists (
      select 1 from public.strimmer_movies m
      where m.status = 'published'
        and (m.video_path = storage.objects.name or m.poster_path = storage.objects.name)
    )
  );

create policy "Admins can upload movie files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'strimmer-movies'
    and exists (select 1 from public.strimmer_admin_users a where a.user_id = auth.uid())
  );

create policy "Admins can replace movie files"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'strimmer-movies'
    and exists (select 1 from public.strimmer_admin_users a where a.user_id = auth.uid())
  );

create policy "Admins can remove movie files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'strimmer-movies'
    and exists (select 1 from public.strimmer_admin_users a where a.user_id = auth.uid())
  );
