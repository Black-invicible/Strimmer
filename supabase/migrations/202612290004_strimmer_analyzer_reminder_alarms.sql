create table if not exists public.strimmer_analyzer_alarms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  reminder_type text not null default 'custom' check (reminder_type in ('post','prayer','bible','goal','custom')),
  scheduled_for timestamptz not null,
  repeat_daily boolean not null default false,
  enabled boolean not null default true,
  last_triggered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists strimmer_analyzer_alarms_due_idx on public.strimmer_analyzer_alarms(enabled,scheduled_for) where enabled=true;
create index if not exists strimmer_analyzer_alarms_owner_idx on public.strimmer_analyzer_alarms(user_id,scheduled_for);
alter table public.strimmer_analyzer_alarms enable row level security;
drop policy if exists "Members manage their own Analyzer alarms" on public.strimmer_analyzer_alarms;
create policy "Members manage their own Analyzer alarms" on public.strimmer_analyzer_alarms
for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
grant select,insert,update,delete on public.strimmer_analyzer_alarms to authenticated;