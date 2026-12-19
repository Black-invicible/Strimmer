-- Strimmer Calls v1.1: authenticated one-to-one call sessions and realtime WebRTC signaling.
create table if not exists public.strimmer_calls (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  caller_id uuid not null references auth.users(id) on delete cascade,
  callee_id uuid not null references auth.users(id) on delete cascade,
  call_type text not null check (call_type in ('audio','video')),
  status text not null default 'ringing' check (status in ('ringing','accepted','declined','missed','ended','cancelled')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz,
  ended_by uuid references auth.users(id) on delete set null,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  constraint strimmer_calls_distinct_participants check (caller_id <> callee_id)
);
create index if not exists strimmer_calls_callee_recent_idx on public.strimmer_calls(callee_id, created_at desc);
create index if not exists strimmer_calls_caller_recent_idx on public.strimmer_calls(caller_id, created_at desc);
create index if not exists strimmer_calls_conversation_recent_idx on public.strimmer_calls(conversation_id, created_at desc);
create table if not exists public.strimmer_call_signals (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null references public.strimmer_calls(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  signal_type text not null check (signal_type in ('offer','answer','ice-candidate','hangup')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint strimmer_call_signals_distinct_participants check (sender_id <> recipient_id)
);
create index if not exists strimmer_call_signals_call_created_idx on public.strimmer_call_signals(call_id, created_at);
create index if not exists strimmer_call_signals_recipient_created_idx on public.strimmer_call_signals(recipient_id, created_at desc);
alter table public.strimmer_calls enable row level security;
alter table public.strimmer_call_signals enable row level security;
drop policy if exists "Call participants can read their calls" on public.strimmer_calls;
create policy "Call participants can read their calls" on public.strimmer_calls for select to authenticated using ((select auth.uid()) in (caller_id, callee_id));
drop policy if exists "Caller can create calls in their conversation" on public.strimmer_calls;
create policy "Caller can create calls in their conversation" on public.strimmer_calls for insert to authenticated with check (
  caller_id = (select auth.uid()) and exists (
    select 1 from public.direct_conversations c where c.id = conversation_id
    and ((c.user_a = caller_id and c.user_b = callee_id) or (c.user_b = caller_id and c.user_a = callee_id))
  )
);
drop policy if exists "Call participants can update their calls" on public.strimmer_calls;
create policy "Call participants can update their calls" on public.strimmer_calls for update to authenticated using ((select auth.uid()) in (caller_id, callee_id)) with check ((select auth.uid()) in (caller_id, callee_id));
drop policy if exists "Call participants can read signaling" on public.strimmer_call_signals;
create policy "Call participants can read signaling" on public.strimmer_call_signals for select to authenticated using (
  (select auth.uid()) in (sender_id, recipient_id) and exists (
    select 1 from public.strimmer_calls c where c.id = call_id and (select auth.uid()) in (c.caller_id, c.callee_id)
  )
);
drop policy if exists "Call participants can send signaling" on public.strimmer_call_signals;
create policy "Call participants can send signaling" on public.strimmer_call_signals for insert to authenticated with check (
  sender_id = (select auth.uid()) and exists (
    select 1 from public.strimmer_calls c where c.id = call_id and
    ((c.caller_id = sender_id and c.callee_id = recipient_id) or (c.callee_id = sender_id and c.caller_id = recipient_id))
  )
);
grant select, insert, update on public.strimmer_calls to authenticated;
grant select, insert on public.strimmer_call_signals to authenticated;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='strimmer_calls') then
    alter publication supabase_realtime add table public.strimmer_calls;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='strimmer_call_signals') then
    alter publication supabase_realtime add table public.strimmer_call_signals;
  end if;
end $$;
