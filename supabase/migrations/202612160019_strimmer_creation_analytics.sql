-- Creator Studio content analytics: views and download events.
-- This migration is committed to the TypeScript rebuild branch only.
-- It has NOT been applied to the live Supabase project.

alter table public.strimmer_analytics_events
  drop constraint if exists strimmer_analytics_events_event_name_check;

alter table public.strimmer_analytics_events
  add constraint strimmer_analytics_events_event_name_check
  check (event_name = any (array[
    'page_view','app_open','feed_view','explore_view','messages_view',
    'creator_studio_view','profile_view','search','publish_click','sign_in','sign_up',
    'creation_view','creation_download'
  ]::text[]));

drop policy if exists "Anyone can record limited Strimmer analytics" on public.strimmer_analytics_events;
create policy "Anyone can record limited Strimmer analytics"
on public.strimmer_analytics_events
for insert to anon, authenticated
with check (
  event_name = any (array[
    'page_view','app_open','feed_view','explore_view','messages_view',
    'creator_studio_view','profile_view','search','publish_click','sign_in','sign_up',
    'creation_view','creation_download'
  ]::text[])
  and length(coalesce(page_path, '')) <= 300
  and jsonb_typeof(metadata) = 'object'
  and octet_length(metadata::text) <= 2000
  and (user_id is null or user_id = (select auth.uid()))
);

create index if not exists strimmer_analytics_creation_events_idx
  on public.strimmer_analytics_events (event_name, created_at desc);

create index if not exists strimmer_analytics_user_creation_events_idx
  on public.strimmer_analytics_events (user_id, event_name, created_at desc);

create or replace function public.strimmer_record_creation_event(
  p_creation_id uuid,
  p_event_type text,
  p_session_id text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_creation public.creations%rowtype;
  v_event_name text;
begin
  if p_event_type not in ('view','download') then
    raise exception 'Unsupported creation event';
  end if;

  if p_session_id is null or length(p_session_id) < 16 or length(p_session_id) > 100
     or p_session_id !~ '^[A-Za-z0-9-]+$' then
    raise exception 'Invalid analytics session';
  end if;

  select * into v_creation
  from public.creations
  where id = p_creation_id
    and status = 'published'
    and review_status = 'approved'
    and file_path is not null;

  if not found then
    raise exception 'Published creation not found';
  end if;

  v_event_name := case p_event_type
    when 'view' then 'creation_view'
    else 'creation_download'
  end;

  if p_event_type = 'download' and v_creation.price > 0 then
    if v_user_id is null or not exists (
      select 1
      from public.strimmer_marketplace_orders o
      where o.creation_id = p_creation_id
        and o.buyer_id = v_user_id
        and o.status = 'paid'
    ) then
      raise exception 'A verified purchase is required to record this download';
    end if;
  end if;

  -- Deduplicate repeated clicks/reloads from the same browser session.
  if exists (
    select 1 from public.strimmer_analytics_events e
    where e.event_name = v_event_name
      and e.metadata ->> 'creation_id' = p_creation_id::text
      and e.metadata ->> 'session_id' = p_session_id
      and e.created_at > now() - interval '5 minutes'
  ) then
    return false;
  end if;

  insert into public.strimmer_analytics_events (user_id, event_name, page_path, metadata)
  values (
    v_user_id,
    v_event_name,
    '/marketplace',
    jsonb_build_object('creation_id', p_creation_id::text, 'session_id', p_session_id)
  );
  return true;
end;
$$;

revoke all on function public.strimmer_record_creation_event(uuid, text, text) from public;
grant execute on function public.strimmer_record_creation_event(uuid, text, text) to anon, authenticated;

create or replace function public.strimmer_creator_creation_analytics(p_period text default '30d')
returns table (
  creation_id uuid,
  title text,
  category text,
  views bigint,
  downloads bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_since timestamptz;
begin
  if v_user_id is null then
    raise exception 'Sign in to view creator analytics';
  end if;

  if p_period not in ('7d','30d','90d','all') then
    raise exception 'Unsupported analytics period';
  end if;

  v_since := case p_period
    when '7d' then now() - interval '7 days'
    when '30d' then now() - interval '30 days'
    when '90d' then now() - interval '90 days'
    else '-infinity'::timestamptz
  end;

  return query
  select c.id,
         c.title,
         c.category,
         count(distinct e.metadata ->> 'session_id') filter (where e.event_name = 'creation_view') as views,
         count(e.id) filter (where e.event_name = 'creation_download') as downloads
  from public.creations c
  left join public.strimmer_analytics_events e
    on e.metadata ->> 'creation_id' = c.id::text
   and e.event_name in ('creation_view','creation_download')
   and e.created_at >= v_since
  where c.creator_id = v_user_id
    and c.status = 'published'
    and c.review_status = 'approved'
  group by c.id, c.title, c.category
  order by views desc, downloads desc, c.title;
end;
$$;

revoke all on function public.strimmer_creator_creation_analytics(text) from public, anon;
grant execute on function public.strimmer_creator_creation_analytics(text) to authenticated;
