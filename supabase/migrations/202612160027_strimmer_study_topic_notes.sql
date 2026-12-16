create table if not exists public.study_topic_notes (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.study_topics(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 180),
  content text not null check (char_length(trim(content)) between 1 and 30000),
  note_order integer not null default 1 check (note_order > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint study_topic_notes_order_unique unique(topic_id,note_order)
);
create index if not exists study_topic_notes_topic_idx on public.study_topic_notes(topic_id,note_order);
alter table public.study_topic_notes enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='study_topic_notes' and policyname='Notes on published study topics are visible') then
    create policy "Notes on published study topics are visible" on public.study_topic_notes for select to anon, authenticated using (exists (select 1 from public.study_topics t where t.id=topic_id and t.status='published'));
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='study_topic_notes' and policyname='Topic creators add notes') then
    create policy "Topic creators add notes" on public.study_topic_notes for insert to authenticated with check (author_id=(select auth.uid()) and exists (select 1 from public.study_topics t where t.id=topic_id and t.creator_id=(select auth.uid())));
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='study_topic_notes' and policyname='Topic creators update notes') then
    create policy "Topic creators update notes" on public.study_topic_notes for update to authenticated using (author_id=(select auth.uid()) and exists (select 1 from public.study_topics t where t.id=topic_id and t.creator_id=(select auth.uid()))) with check (author_id=(select auth.uid()) and exists (select 1 from public.study_topics t where t.id=topic_id and t.creator_id=(select auth.uid())));
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='study_topic_notes' and policyname='Topic creators delete notes') then
    create policy "Topic creators delete notes" on public.study_topic_notes for delete to authenticated using (author_id=(select auth.uid()) and exists (select 1 from public.study_topics t where t.id=topic_id and t.creator_id=(select auth.uid())));
  end if;
end $$;
grant select on public.study_topic_notes to anon,authenticated;
grant insert,update,delete on public.study_topic_notes to authenticated;