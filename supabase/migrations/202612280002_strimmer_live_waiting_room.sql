create table if not exists public.strimmer_live_waiting_room_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.strimmer_live_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists strimmer_live_waiting_room_messages_session_created_idx
  on public.strimmer_live_waiting_room_messages (session_id, created_at);

alter table public.strimmer_live_waiting_room_messages enable row level security;
grant select, insert on public.strimmer_live_waiting_room_messages to authenticated;

drop policy if exists "Public scheduled event waiting room messages are readable" on public.strimmer_live_waiting_room_messages;
create policy "Public scheduled event waiting room messages are readable"
  on public.strimmer_live_waiting_room_messages for select to authenticated
  using (
    exists (
      select 1 from public.strimmer_live_sessions s
      where s.id = session_id and s.status = 'scheduled'
        and (s.audience = 'public' or s.host_id = (select auth.uid()))
    )
  );

drop policy if exists "Joined public waiting room members can chat" on public.strimmer_live_waiting_room_messages;
create policy "Joined public waiting room members can chat"
  on public.strimmer_live_waiting_room_messages for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and char_length(btrim(body)) between 1 and 500
    and exists (
      select 1 from public.strimmer_live_sessions s
      where s.id = session_id and s.status = 'scheduled'
        and (s.audience = 'public' or s.host_id = (select auth.uid()))
    )
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'strimmer_live_waiting_room_messages'
     ) then
    alter publication supabase_realtime add table public.strimmer_live_waiting_room_messages;
  end if;
end $$;