-- WhatsApp-style status replies and reactions for Strimmer
create table if not exists public.strimmer_status_comments (
  id uuid primary key default gen_random_uuid(),
  status_id uuid not null references public.strimmer_statuses(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists strimmer_status_comments_status_created_idx
  on public.strimmer_status_comments(status_id, created_at asc);
alter table public.strimmer_status_comments enable row level security;
grant select, insert, delete on public.strimmer_status_comments to authenticated;
drop policy if exists "Members read active status comments" on public.strimmer_status_comments;
create policy "Members read active status comments" on public.strimmer_status_comments
  for select to authenticated using (exists (
    select 1 from public.strimmer_statuses s where s.id=status_id and s.expires_at>now()
  ));
drop policy if exists "Members reply to active statuses" on public.strimmer_status_comments;
create policy "Members reply to active statuses" on public.strimmer_status_comments
  for insert to authenticated with check (
    author_id=(select auth.uid()) and exists (
      select 1 from public.strimmer_statuses s where s.id=status_id and s.expires_at>now()
    )
  );
drop policy if exists "Members delete own status replies" on public.strimmer_status_comments;
create policy "Members delete own status replies" on public.strimmer_status_comments
  for delete to authenticated using (author_id=(select auth.uid()));

create table if not exists public.strimmer_status_reactions (
  status_id uuid not null references public.strimmer_statuses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('❤️','😂','😮','😢','🔥','👏')),
  created_at timestamptz not null default now(),
  primary key(status_id,user_id)
);
create index if not exists strimmer_status_reactions_status_idx
  on public.strimmer_status_reactions(status_id);
alter table public.strimmer_status_reactions enable row level security;
grant select, insert, update, delete on public.strimmer_status_reactions to authenticated;
drop policy if exists "Members read active status reactions" on public.strimmer_status_reactions;
create policy "Members read active status reactions" on public.strimmer_status_reactions
  for select to authenticated using (exists (
    select 1 from public.strimmer_statuses s where s.id=status_id and s.expires_at>now()
  ));
drop policy if exists "Members react to active statuses" on public.strimmer_status_reactions;
create policy "Members react to active statuses" on public.strimmer_status_reactions
  for insert to authenticated with check (
    user_id=(select auth.uid()) and exists (
      select 1 from public.strimmer_statuses s where s.id=status_id and s.expires_at>now()
    )
  );
drop policy if exists "Members update own status reaction" on public.strimmer_status_reactions;
create policy "Members update own status reaction" on public.strimmer_status_reactions
  for update to authenticated using (user_id=(select auth.uid()))
  with check (user_id=(select auth.uid()) and reaction in ('❤️','😂','😮','😢','🔥','👏'));
drop policy if exists "Members remove own status reaction" on public.strimmer_status_reactions;
create policy "Members remove own status reaction" on public.strimmer_status_reactions
  for delete to authenticated using (user_id=(select auth.uid()));
