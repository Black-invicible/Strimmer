create table if not exists public.strimmer_music_playlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 80),
  description text not null default '' check (char_length(description) <= 300),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.strimmer_music_playlist_tracks (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.strimmer_music_playlists(id) on delete cascade,
  creation_id uuid not null references public.creations(id) on delete cascade,
  position integer not null default 0 check (position >= 0),
  added_at timestamptz not null default now(),
  unique (playlist_id, creation_id)
);
create index if not exists strimmer_music_playlist_tracks_order_idx on public.strimmer_music_playlist_tracks(playlist_id, position);
create table if not exists public.strimmer_music_playlist_follows (
  playlist_id uuid not null references public.strimmer_music_playlists(id) on delete cascade,
  follower_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (playlist_id, follower_id)
);
alter table public.strimmer_music_playlists enable row level security;
alter table public.strimmer_music_playlist_tracks enable row level security;
alter table public.strimmer_music_playlist_follows enable row level security;
drop policy if exists "Public playlists readable" on public.strimmer_music_playlists;
create policy "Public playlists readable" on public.strimmer_music_playlists for select using (is_public or owner_id = auth.uid());
drop policy if exists "Owners manage playlists" on public.strimmer_music_playlists;
create policy "Owners manage playlists" on public.strimmer_music_playlists for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "Playlist tracks visible with playlist" on public.strimmer_music_playlist_tracks;
create policy "Playlist tracks visible with playlist" on public.strimmer_music_playlist_tracks for select using (exists(select 1 from public.strimmer_music_playlists p where p.id = playlist_id and (p.is_public or p.owner_id = auth.uid())));
drop policy if exists "Playlist owners manage tracks" on public.strimmer_music_playlist_tracks;
create policy "Playlist owners manage tracks" on public.strimmer_music_playlist_tracks for all using (exists(select 1 from public.strimmer_music_playlists p where p.id = playlist_id and p.owner_id = auth.uid())) with check (exists(select 1 from public.strimmer_music_playlists p where p.id = playlist_id and p.owner_id = auth.uid()));
drop policy if exists "Playlist follows visible" on public.strimmer_music_playlist_follows;
create policy "Playlist follows visible" on public.strimmer_music_playlist_follows for select using (follower_id = auth.uid() or exists(select 1 from public.strimmer_music_playlists p where p.id = playlist_id and p.is_public));
drop policy if exists "Members follow public playlists" on public.strimmer_music_playlist_follows;
create policy "Members follow public playlists" on public.strimmer_music_playlist_follows for insert with check (follower_id = auth.uid() and exists(select 1 from public.strimmer_music_playlists p where p.id = playlist_id and p.is_public and p.owner_id <> auth.uid()));
drop policy if exists "Members unfollow playlists" on public.strimmer_music_playlist_follows;
create policy "Members unfollow playlists" on public.strimmer_music_playlist_follows for delete using (follower_id = auth.uid());
create or replace function public.strimmer_validate_playlist_track()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if not exists (
    select 1 from public.creations c
    where c.id = new.creation_id and c.status = 'published'
      and c.review_status = 'approved' and c.price = 0
      and c.category in ('Music','Audio') and c.file_path is not null
  ) then
    raise exception 'Only approved, published, free Music or Audio creations can be added to playlists.';
  end if;
  return new;
end;
$$;
drop trigger if exists strimmer_validate_playlist_track_trigger on public.strimmer_music_playlist_tracks;
create trigger strimmer_validate_playlist_track_trigger before insert or update of creation_id
on public.strimmer_music_playlist_tracks for each row execute function public.strimmer_validate_playlist_track();
