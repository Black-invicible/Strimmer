-- Creation view and download tracking for Creator Studio.
-- Branch migration only: review and apply separately before production use.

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
  p_event_name text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_creation public.creations%rowtype;
begin
  if v_user_id is null then
    raise exception 'Sign in to record creator analytics events';
  end if;

  if p_event_name not in ('creation_view', 'creation_download') then
    raise exception 'Unsupported creation event';
  end if;

  select * into v_creation
  from public.creations
  where id = p_creation_id
    and status = 'published'
    and review_status = 'approved';

  if not found then
    raise exception 'Published creation not found';
  end if;

  if p_event_name = 'creation_download' then
    if v_creation.price > 0 and not exists (
      select 1
      from public.strimmer_marketplace_orders o
      where o.creation_id = p_creation_id
        and o.buyer_id = v_user_id
        and o.status = 'paid'
    ) then
      raise exception 'A verified purchase is required to record this download';
    end if;
  end if;

  -- Avoid inflating counts from repeated clicks/reloads by the same member.
  if exists (
    select 1 from public.strimmer_analytics_events e
    where e.user_id = v_user_id
      and e.event_name = p_event_name
      and e.metadata ->> 'creation_id' = p_creation_id::text
      and e.created_at > now() - interval '5 minutes'
  ) then
    return false;
  end if;

  insert into public.strimmer_analytics_events (user_id, event_name, page_path, metadata)
  values (
    v_user_id,
    p_event_name,
    '/marketplace',
    jsonb_build_object('creation_id', p_creation_id::text)
  );
  return true;
end;
$$;

revoke all on function public.strimmer_record_creation_event(uuid, text) from public, anon;
grant execute on function public.strimmer_record_creation_event(uuid, text) to authenticated;

create or replace function public.strimmer_get_creator_content_analytics(p_period text default '30d')
returns table (
  creation_id uuid,
  title text,
  category text,
  event_name text,
  event_day date,
  event_count bigint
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
  select c.id, c.title, c.category, e.event_name,
         (e.created_at at time zone 'UTC')::date as event_day,
         count(*)::bigint
  from public.strimmer_analytics_events e
  join public.creations c
    on c.id::text = e.metadata ->> 'creation_id'
  where c.creator_id = v_user_id
    and e.event_name in ('creation_view','creation_download')
    and e.created_at >= v_since
  group by c.id, c.title, c.category, e.event_name, (e.created_at at time zone 'UTC')::date
  order by event_day desc, c.title;
end;
$$;

revoke all on function public.strimmer_get_creator_content_analytics(text) from public, anon;
grant execute on function public.strimmer_get_creator_content_analytics(text) to authenticated;
