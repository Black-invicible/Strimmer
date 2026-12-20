-- Platform-wide announcements managed by verified Strimmer administrators.
create table if not exists public.strimmer_platform_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 140),
  body text not null check (char_length(trim(body)) between 5 and 4000),
  category text not null default 'announcement' check (category in ('announcement','feature','event','maintenance','important')),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  published_at timestamptz,
  expires_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint strimmer_announcement_expiry_valid check (expires_at is null or published_at is null or expires_at > published_at)
);
create index if not exists strimmer_platform_announcements_live_idx on public.strimmer_platform_announcements(status,published_at desc) where status='published';
alter table public.strimmer_platform_announcements enable row level security;
drop policy if exists "Members read live platform announcements" on public.strimmer_platform_announcements;
create policy "Members read live platform announcements" on public.strimmer_platform_announcements for select to authenticated using (status='published' and published_at is not null and published_at <= now() and (expires_at is null or expires_at > now()));
drop policy if exists "Admins manage platform announcements" on public.strimmer_platform_announcements;
create policy "Admins manage platform announcements" on public.strimmer_platform_announcements for all to authenticated using (exists(select 1 from public.strimmer_admin_users a where a.user_id=(select auth.uid()))) with check (exists(select 1 from public.strimmer_admin_users a where a.user_id=(select auth.uid())));
revoke all on public.strimmer_platform_announcements from anon, public;
grant select, insert, update, delete on public.strimmer_platform_announcements to authenticated;
create or replace function public.strimmer_admin_list_announcements()
returns setof public.strimmer_platform_announcements
language plpgsql stable security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.strimmer_admin_users a where a.user_id=auth.uid()) then raise exception 'Administrator access required.' using errcode='42501'; end if;
 return query select * from public.strimmer_platform_announcements order by created_at desc limit 100;
end; $$;
revoke all on function public.strimmer_admin_list_announcements() from public,anon;
grant execute on function public.strimmer_admin_list_announcements() to authenticated;
create or replace function public.strimmer_latest_platform_announcement()
returns setof public.strimmer_platform_announcements
language sql stable security invoker set search_path='' as $$
 select * from public.strimmer_platform_announcements
 where status='published' and published_at is not null and published_at<=now() and (expires_at is null or expires_at>now())
 order by published_at desc limit 1;
$$;
revoke all on function public.strimmer_latest_platform_announcement() from public,anon;
grant execute on function public.strimmer_latest_platform_announcement() to authenticated;