create table if not exists public.strimmer_push_subscriptions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 endpoint text not null unique,
 subscription jsonb not null,
 device_label text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 last_used_at timestamptz
);
create index if not exists strimmer_push_subscriptions_user_idx on public.strimmer_push_subscriptions(user_id);
alter table public.strimmer_push_subscriptions enable row level security;
drop policy if exists "Users view own push devices" on public.strimmer_push_subscriptions;
create policy "Users view own push devices" on public.strimmer_push_subscriptions for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "Users register own push devices" on public.strimmer_push_subscriptions;
create policy "Users register own push devices" on public.strimmer_push_subscriptions for insert to authenticated with check ((select auth.uid())=user_id);
drop policy if exists "Users update own push devices" on public.strimmer_push_subscriptions;
create policy "Users update own push devices" on public.strimmer_push_subscriptions for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
drop policy if exists "Users remove own push devices" on public.strimmer_push_subscriptions;
create policy "Users remove own push devices" on public.strimmer_push_subscriptions for delete to authenticated using ((select auth.uid())=user_id);
grant select,insert,update,delete on public.strimmer_push_subscriptions to authenticated;

create table if not exists public.strimmer_notification_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 private_messages boolean not null default true,
 group_messages boolean not null default true,
 social_activity boolean not null default true,
 account_alerts boolean not null default true,
 updated_at timestamptz not null default now()
);
alter table public.strimmer_notification_preferences enable row level security;
drop policy if exists "Users manage own notification preferences" on public.strimmer_notification_preferences;
create policy "Users manage own notification preferences" on public.strimmer_notification_preferences for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
grant select,insert,update,delete on public.strimmer_notification_preferences to authenticated;