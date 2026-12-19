-- Strimmer Shorts v1: durable video posts and realtime engagement.
create table if not exists public.shorts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  caption text not null default '' check (char_length(caption) <= 2200),
  tags text[] not null default '{}',
  video_path text not null,
  mime_type text not null check (mime_type in ('video/mp4','video/webm','video/quicktime','video/x-m4v')),
  duration_seconds numeric(6,2) not null check (duration_seconds > 0 and duration_seconds <= 60),
  visibility text not null default 'public' check (visibility in ('public','followers')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shorts_created_at_idx on public.shorts(created_at desc);
create index if not exists shorts_creator_created_idx on public.shorts(creator_id, created_at desc);
create table if not exists public.short_reactions (
  id uuid primary key default gen_random_uuid(),
  short_id uuid not null references public.shorts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction text not null default 'like' check (reaction in ('like','love')),
  created_at timestamptz not null default now(),
  unique(short_id,user_id)
);
create index if not exists short_reactions_short_idx on public.short_reactions(short_id);
create table if not exists public.short_comments (
  id uuid primary key default gen_random_uuid(),
  short_id uuid not null references public.shorts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists short_comments_short_created_idx on public.short_comments(short_id,created_at);
create table if not exists public.short_saves (
  id uuid primary key default gen_random_uuid(),
  short_id uuid not null references public.shorts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(short_id,user_id)
);
create index if not exists short_saves_user_created_idx on public.short_saves(user_id,created_at desc);

alter table public.shorts enable row level security;
alter table public.short_reactions enable row level security;
alter table public.short_comments enable row level security;
alter table public.short_saves enable row level security;

drop policy if exists "Shorts are visible to everyone" on public.shorts;
create policy "Shorts are visible to everyone" on public.shorts
for select to anon, authenticated using (
  visibility='public' or creator_id=(select auth.uid()) or
  (visibility='followers' and exists (
    select 1 from public.creator_follows f
    where f.follower_id=(select auth.uid()) and f.creator_id=shorts.creator_id
  ))
);
drop policy if exists "Creators publish their own shorts" on public.shorts;
create policy "Creators publish their own shorts" on public.shorts
for insert to authenticated with check (creator_id=(select auth.uid()));
drop policy if exists "Creators update their own shorts" on public.shorts;
create policy "Creators update their own shorts" on public.shorts
for update to authenticated using (creator_id=(select auth.uid())) with check (creator_id=(select auth.uid()));
drop policy if exists "Creators delete their own shorts" on public.shorts;
create policy "Creators delete their own shorts" on public.shorts
for delete to authenticated using (creator_id=(select auth.uid()));

drop policy if exists "Short reactions are publicly readable" on public.short_reactions;
create policy "Short reactions are publicly readable" on public.short_reactions
for select to anon, authenticated using (exists(select 1 from public.shorts s where s.id=short_reactions.short_id));
drop policy if exists "Members react to shorts as themselves" on public.short_reactions;
create policy "Members react to shorts as themselves" on public.short_reactions
for insert to authenticated with check (user_id=(select auth.uid()) and exists(select 1 from public.shorts s where s.id=short_reactions.short_id));
drop policy if exists "Members update their own short reactions" on public.short_reactions;
create policy "Members update their own short reactions" on public.short_reactions
for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
drop policy if exists "Members remove their own short reactions" on public.short_reactions;
create policy "Members remove their own short reactions" on public.short_reactions
for delete to authenticated using (user_id=(select auth.uid()));

drop policy if exists "Short comments are publicly readable" on public.short_comments;
create policy "Short comments are publicly readable" on public.short_comments
for select to anon, authenticated using (exists(select 1 from public.shorts s where s.id=short_comments.short_id));
drop policy if exists "Members comment on shorts as themselves" on public.short_comments;
create policy "Members comment on shorts as themselves" on public.short_comments
for insert to authenticated with check (author_id=(select auth.uid()) and exists(select 1 from public.shorts s where s.id=short_comments.short_id));
drop policy if exists "Members delete their own short comments" on public.short_comments;
create policy "Members delete their own short comments" on public.short_comments
for delete to authenticated using (author_id=(select auth.uid()));

drop policy if exists "Members read their own short saves" on public.short_saves;
create policy "Members read their own short saves" on public.short_saves
for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists "Members save shorts as themselves" on public.short_saves;
create policy "Members save shorts as themselves" on public.short_saves
for insert to authenticated with check (user_id=(select auth.uid()));
drop policy if exists "Members remove their own short saves" on public.short_saves;
create policy "Members remove their own short saves" on public.short_saves
for delete to authenticated using (user_id=(select auth.uid()));

-- Reuse strimmer-post-media and its existing authenticated owner-folder upload rules.
do $$
begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.shorts;
    alter publication supabase_realtime add table public.short_reactions;
    alter publication supabase_realtime add table public.short_comments;
  end if;
exception when duplicate_object then null;
end $$;
