create table if not exists public.strimmer_ai_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ai_name text not null default 'My AI' check (char_length(btrim(ai_name)) between 1 and 40),
  about_user text not null default '' check (char_length(about_user) <= 3000),
  instructions text not null default '' check (char_length(instructions) <= 5000),
  tone text not null default 'friendly' check (tone in ('friendly','professional','casual','warm','concise')),
  is_enabled boolean not null default true,
  auto_reply_enabled boolean not null default false,
  auto_reply_scope text not null default 'everyone' check (auto_reply_scope in ('everyone','following','approved')),
  away_message text not null default 'I am away right now. My AI assistant can help until I return.' check (char_length(away_message) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.strimmer_ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  assistant_type text not null check (assistant_type in ('official','personal')),
  title text not null default 'New conversation' check (char_length(title) <= 120),
  messages jsonb not null default '[]'::jsonb check (jsonb_typeof(messages) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists strimmer_ai_conversations_owner_updated_idx on public.strimmer_ai_conversations(user_id, updated_at desc);
alter table public.strimmer_ai_profiles enable row level security;
alter table public.strimmer_ai_conversations enable row level security;
drop policy if exists "Users manage their own Strimmer AI profile" on public.strimmer_ai_profiles;
create policy "Users manage their own Strimmer AI profile" on public.strimmer_ai_profiles for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage their own Strimmer AI conversations" on public.strimmer_ai_conversations;
create policy "Users manage their own Strimmer AI conversations" on public.strimmer_ai_conversations for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.strimmer_ai_profiles to authenticated;
grant select, insert, update, delete on public.strimmer_ai_conversations to authenticated;
