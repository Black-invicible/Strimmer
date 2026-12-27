create table if not exists public.strimmer_location_settings (
 user_id uuid primary key references auth.users(id) on delete cascade,
 nearby_discovery_enabled boolean not null default false,
 updated_at timestamptz not null default now()
);
create table if not exists public.strimmer_user_locations (
 user_id uuid primary key references auth.users(id) on delete cascade,
 latitude double precision not null check(latitude between -90 and 90),
 longitude double precision not null check(longitude between -180 and 180),
 accuracy_m double precision check(accuracy_m is null or accuracy_m >= 0),
 updated_at timestamptz not null default now()
);
create table if not exists public.strimmer_live_location_shares (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 latitude double precision not null check(latitude between -90 and 90),
 longitude double precision not null check(longitude between -180 and 180),
 accuracy_m double precision check(accuracy_m is null or accuracy_m >= 0),
 expires_at timestamptz not null,
 stopped_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint strimmer_live_location_share_expiry check(expires_at > created_at)
);
create table if not exists public.strimmer_location_share_members (
 share_id uuid not null references public.strimmer_live_location_shares(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 added_by uuid not null references auth.users(id) on delete cascade,
 accepted_at timestamptz,
 created_at timestamptz not null default now(),
 primary key(share_id,user_id)
);
create table if not exists public.strimmer_place_tags (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 content_type text not null check(content_type in('post','short','story','status','live','marketplace')),
 content_id text not null,
 place_name text not null check(length(trim(place_name)) between 1 and 160),
 area_label text,
 latitude double precision check(latitude is null or latitude between -90 and 90),
 longitude double precision check(longitude is null or longitude between -180 and 180),
 created_at timestamptz not null default now(),
 unique(owner_id,content_type,content_id)
);
create table if not exists public.strimmer_saved_places (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 place_name text not null check(length(trim(place_name)) between 1 and 160),
 area_label text,
 latitude double precision check(latitude is null or latitude between -90 and 90),
 longitude double precision check(longitude is null or longitude between -180 and 180),
 created_at timestamptz not null default now()
);
create index if not exists strimmer_location_share_owner_expiry_idx on public.strimmer_live_location_shares(owner_id,expires_at desc);
create index if not exists strimmer_location_share_members_user_idx on public.strimmer_location_share_members(user_id,share_id);
create index if not exists strimmer_place_tags_content_idx on public.strimmer_place_tags(content_type,content_id);
create index if not exists strimmer_saved_places_user_created_idx on public.strimmer_saved_places(user_id,created_at desc);
alter table public.strimmer_location_settings enable row level security;
alter table public.strimmer_user_locations enable row level security;
alter table public.strimmer_live_location_shares enable row level security;
alter table public.strimmer_location_share_members enable row level security;
alter table public.strimmer_place_tags enable row level security;
alter table public.strimmer_saved_places enable row level security;
create policy "Members manage their own location settings" on public.strimmer_location_settings for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy "Members manage their own exact location" on public.strimmer_user_locations for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy "Owners and active recipients can read live location shares" on public.strimmer_live_location_shares for select to authenticated using(owner_id=(select auth.uid()) or (stopped_at is null and expires_at>now() and exists(select 1 from public.strimmer_location_share_members m where m.share_id=id and m.user_id=(select auth.uid()))));
create policy "Members create their own live location shares" on public.strimmer_live_location_shares for insert to authenticated with check(owner_id=(select auth.uid()));
create policy "Owners update their own live location shares" on public.strimmer_live_location_shares for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy "Owners delete their own live location shares" on public.strimmer_live_location_shares for delete to authenticated using(owner_id=(select auth.uid()));
create policy "Recipients and share creators read their membership rows" on public.strimmer_location_share_members for select to authenticated using(user_id=(select auth.uid()) or added_by=(select auth.uid()));
create policy "Share owners add recipients" on public.strimmer_location_share_members for insert to authenticated with check(added_by=(select auth.uid()) and exists(select 1 from public.strimmer_live_location_shares s where s.id=share_id and s.owner_id=(select auth.uid())));
create policy "Share owners remove recipients" on public.strimmer_location_share_members for delete to authenticated using(added_by=(select auth.uid()));
create policy "Members manage their own place tags" on public.strimmer_place_tags for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy "Members manage their own saved places" on public.strimmer_saved_places for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
grant select,insert,update,delete on public.strimmer_location_settings,public.strimmer_user_locations,public.strimmer_live_location_shares,public.strimmer_place_tags,public.strimmer_saved_places to authenticated;
grant select,insert,delete on public.strimmer_location_share_members to authenticated;
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='strimmer_live_location_shares') then
  alter publication supabase_realtime add table public.strimmer_live_location_shares;
 end if;
end $$;
