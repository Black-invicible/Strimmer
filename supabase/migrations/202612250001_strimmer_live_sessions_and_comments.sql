-- Strimmer Live: broadcast sessions and realtime chat.
create table if not exists public.strimmer_live_sessions (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users(id) on delete cascade,
  room_name text not null unique,
  title text not null default 'Live on Strimmer',
  category text not null default 'Just Chatting',
  audience text not null default 'public' check (audience in ('public','followers')),
  cover_url text,
  allow_gifts boolean not null default true,
  allow_comments boolean not null default true,
  save_replay boolean not null default false,
  status text not null default 'live' check (status in ('live','ended')),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
create index if not exists strimmer_live_sessions_status_started_idx
  on public.strimmer_live_sessions(status, started_at desc);
create index if not exists strimmer_live_sessions_host_idx
  on public.strimmer_live_sessions(host_id);

alter table public.strimmer_live_sessions enable row level security;
drop policy if exists "Live sessions are visible to public viewers and hosts" on public.strimmer_live_sessions;
create policy "Live sessions are visible to public viewers and hosts"
  on public.strimmer_live_sessions for select to authenticated
  using (host_id = auth.uid() or (status = 'live' and audience = 'public'));
drop policy if exists "Members can start their own live sessions" on public.strimmer_live_sessions;
create policy "Members can start their own live sessions"
  on public.strimmer_live_sessions for insert to authenticated
  with check (host_id = auth.uid());
drop policy if exists "Hosts can update their own live sessions" on public.strimmer_live_sessions;
create policy "Hosts can update their own live sessions"
  on public.strimmer_live_sessions for update to authenticated
  using (host_id = auth.uid()) with check (host_id = auth.uid());

create table if not exists public.strimmer_live_comments (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.strimmer_live_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists strimmer_live_comments_session_created_idx
  on public.strimmer_live_comments(session_id, created_at);
alter table public.strimmer_live_comments enable row level security;
drop policy if exists "Live comments are visible while session is live" on public.strimmer_live_comments;
create policy "Live comments are visible while session is live"
  on public.strimmer_live_comments for select to authenticated
  using (exists (select 1 from public.strimmer_live_sessions s where s.id = session_id and s.status = 'live' and (s.audience = 'public' or s.host_id = auth.uid())));
drop policy if exists "Members can comment on live sessions" on public.strimmer_live_comments;
create policy "Members can comment on live sessions"
  on public.strimmer_live_comments for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.strimmer_live_sessions s where s.id = session_id and s.status = 'live' and s.allow_comments = true and (s.audience = 'public' or s.host_id = auth.uid())));

do $$
begin
  alter publication supabase_realtime add table public.strimmer_live_comments;
exception when duplicate_object then null;
end $$;
