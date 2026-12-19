create table if not exists public.strimmer_native_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique,
  platform text not null check (platform in ('android','ios')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists strimmer_native_push_tokens_user_idx
  on public.strimmer_native_push_tokens(user_id);

alter table public.strimmer_native_push_tokens enable row level security;

drop policy if exists "Users view own native push tokens" on public.strimmer_native_push_tokens;
create policy "Users view own native push tokens"
  on public.strimmer_native_push_tokens for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users register own native push tokens" on public.strimmer_native_push_tokens;
create policy "Users register own native push tokens"
  on public.strimmer_native_push_tokens for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own native push tokens" on public.strimmer_native_push_tokens;
create policy "Users update own native push tokens"
  on public.strimmer_native_push_tokens for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users remove own native push tokens" on public.strimmer_native_push_tokens;
create policy "Users remove own native push tokens"
  on public.strimmer_native_push_tokens for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.strimmer_native_push_tokens to authenticated;
