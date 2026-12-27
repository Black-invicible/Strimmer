drop function if exists public.strimmer_nearby_members(integer, integer);
create function public.strimmer_nearby_members(
  p_radius_km integer default 50,
  p_limit integer default 40
)
returns table (
  member_id uuid,
  username text,
  display_name text,
  avatar_url text,
  approximate_distance_km integer,
  approximate_latitude double precision,
  approximate_longitude double precision
)
language sql stable security definer set search_path = public, pg_temp as $$
  with requester as (
    select l.latitude, l.longitude
    from public.strimmer_user_locations l
    join public.strimmer_location_settings s on s.user_id=l.user_id
    where l.user_id=auth.uid() and s.nearby_discovery_enabled=true
  ), candidates as (
    select p.id as member_id,p.username,p.display_name,p.avatar_url,l.latitude,l.longitude,
      6371.0*2.0*asin(sqrt(least(1.0,
        power(sin(radians((l.latitude-r.latitude)/2.0)),2.0)
        +cos(radians(r.latitude))*cos(radians(l.latitude))*power(sin(radians((l.longitude-r.longitude)/2.0)),2.0)
      ))) as distance_km
    from requester r join public.strimmer_user_locations l on true
    join public.strimmer_location_settings s on s.user_id=l.user_id and s.nearby_discovery_enabled=true
    join public.profiles p on p.id=l.user_id
    where l.user_id<>auth.uid() and not exists(
      select 1 from public.strimmer_user_blocks b
      where (b.blocker_id=auth.uid() and b.blocked_id=l.user_id) or (b.blocker_id=l.user_id and b.blocked_id=auth.uid())
    )
  )
  select c.member_id,c.username,c.display_name,c.avatar_url,greatest(1,round(c.distance_km)::integer),
    c.latitude + ((mod(abs(hashtext(c.member_id::text))::numeric,10000)/10000.0)-0.5)*0.018,
    c.longitude + ((mod(abs(hashtext(c.member_id::text||':lon'))::numeric,10000)/10000.0)-0.5)*0.018/greatest(0.2,cos(radians(c.latitude)))
  from candidates c
  where c.distance_km<=least(100,greatest(1,coalesce(p_radius_km,50)))
  order by c.distance_km asc limit least(50,greatest(1,coalesce(p_limit,40)));
$$;
revoke all on function public.strimmer_nearby_members(integer,integer) from public;
revoke all on function public.strimmer_nearby_members(integer,integer) from anon;
grant execute on function public.strimmer_nearby_members(integer,integer) to authenticated;
