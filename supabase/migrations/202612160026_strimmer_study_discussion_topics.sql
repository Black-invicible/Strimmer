create table public.study_topics (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 180),
  description text not null default '',
  cover_image_url text,
  category text not null default 'Programming',
  status text not null default 'published' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index study_topics_public_idx on public.study_topics(status, created_at desc);
create table public.study_topic_comments (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.study_topics(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index study_topic_comments_topic_idx on public.study_topic_comments(topic_id, created_at asc);
create table public.study_topic_reactions (
  topic_id uuid not null references public.study_topics(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('❤️','🔥','💡','👏','🚀','💯')),
  created_at timestamptz not null default now(),
  primary key(topic_id, user_id)
);
alter table public.study_topics enable row level security;
alter table public.study_topic_comments enable row level security;
alter table public.study_topic_reactions enable row level security;
create policy "Published study topics are public" on public.study_topics for select to anon, authenticated using (status = 'published' or creator_id = (select auth.uid()));
create policy "Members create study topics" on public.study_topics for insert to authenticated with check (creator_id = (select auth.uid()));
create policy "Topic creators update their topics" on public.study_topics for update to authenticated using (creator_id = (select auth.uid())) with check (creator_id = (select auth.uid()));
create policy "Topic creators delete their topics" on public.study_topics for delete to authenticated using (creator_id = (select auth.uid()));
create policy "Comments on published topics are visible" on public.study_topic_comments for select to anon, authenticated using (exists (select 1 from public.study_topics t where t.id = topic_id and t.status = 'published'));
create policy "Signed in members comment on published topics" on public.study_topic_comments for insert to authenticated with check (author_id = (select auth.uid()) and exists (select 1 from public.study_topics t where t.id = topic_id and t.status = 'published'));
create policy "Authors delete their comments" on public.study_topic_comments for delete to authenticated using (author_id = (select auth.uid()));
create policy "Topic reactions are visible" on public.study_topic_reactions for select to anon, authenticated using (exists (select 1 from public.study_topics t where t.id = topic_id and t.status = 'published'));
create policy "Members react to published topics" on public.study_topic_reactions for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.study_topics t where t.id = topic_id and t.status = 'published'));
create policy "Members update their own topic reaction" on public.study_topic_reactions for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Members remove their own topic reaction" on public.study_topic_reactions for delete to authenticated using (user_id = (select auth.uid()));
grant select on public.study_topics, public.study_topic_comments, public.study_topic_reactions to anon, authenticated;
grant insert, update, delete on public.study_topics to authenticated;
grant insert, delete on public.study_topic_comments to authenticated;
grant insert, update, delete on public.study_topic_reactions to authenticated;