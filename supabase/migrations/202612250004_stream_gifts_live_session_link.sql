alter table public.stream_gifts
  add column if not exists live_session_id uuid references public.strimmer_live_sessions(id) on delete set null;
create index if not exists stream_gifts_live_session_created_idx
  on public.stream_gifts(live_session_id, created_at desc)
  where live_session_id is not null;
