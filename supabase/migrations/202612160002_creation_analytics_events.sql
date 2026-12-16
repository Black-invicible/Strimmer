-- Creation view and download analytics.
-- This migration is intentionally committed to the TypeScript rebuild branch only.
-- It must be reviewed and applied separately before the new tracking becomes active.

create table if not exists public.strimmer_creation_events (
  id uuid primary key default gen_random_uuid(),
  creation_id uuid not null references public.creations(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  viewer_id uuid references auth.users(id) on delete set null,
  session_id uuid not null,
  event_type text not null check (event_type in ('view', 'download')),
  event_date date not null default current_date,
  created_at timestamptz not null default now(),
  constraint strimmer_creation_events_unique_session_day
    unique (creation_id, event_type, session_id, event_date)
);

create index if not exists strimmer_creation_events_creator_date_idx
  on public.strimmer_creation_events (creator_id, event_date desc, creation_id);

alter table public.strimmer_creation_events enable row level security;

-- No direct client inserts or reads: all event writes and creator-scoped
-- analytics go through the functions below.
revoke all on public.strimmer_creation_events from anon, authenticated;

create or replace function public.strimmer_record_creation_event(
  p_creation_id uuid,
  p_event_type text,
  p_session_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_creator_id uuid;
  v_price numeric;
  v_status text;
  v_review_status text;
begin
  if p_event_type not in ('view', 'download') then
    raise exception 'Unsupported creation event';
  end if;

  if p_session_id is null then
    raise exception 'A session identifier is required';
  end if;

  select c.creator_id, c.price, c.status, c.review_status
    into v_creator_id, v_price, v_status, v_review_status
  from public.creations c
  where c.id = p_creation_id;

  if not found or v_status <> 'published' or v_review_status <> 'approved' then
    return false;
  end if;

  if p_event_type = 'download' and v_price > 0 and not exists (
    select 1 from public.strimmer_marketplace_orders o
    where o.creation_id = p_creation_id
      and o.buyer_id = auth.uid()
      and o.status = 'paid'
  ) then
    raise exception 'A verified purchase is required to record this download';
  end if;

  insert into public.strimmer_creation_events (
    creation_id, creator_id, viewer_id, session_id, event_type
  ) values (
    p_creation_id, v_creator_id, auth.uid(), p_session_id, p_event_type
  )
  on conflict (creation_id, event_type, session_id, event_date) do nothing;

  return true;
end;
$$;

revoke all on function public.strimmer_record_creation_event(uuid, text, uuid) from public;
grant execute on function public.strimmer_record_creation_event(uuid, text, uuid) to anon, authenticated;

create or replace function public.strimmer_creator_creation_analytics(p_period text default '30d')
returns table (
  creation_id uuid,
  title text,
  category text,
  views bigint,
  downloads bigint
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_since timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_period not in ('7d', '30d', '90d', 'all') then
    raise exception 'Unsupported analytics period';
  end if;

  v_since := case p_period
    when '7d' then now() - interval '7 days'
    when '30d' then now() - interval '30 days'
    when '90d' then now() - interval '90 days'
    else '-infinity'::timestamptz
  end;

  return query
  select c.id, c.title, c.category,
    count(e.id) filter (where e.event_type = 'view')::bigint as views,
    count(e.id) filter (where e.event_type = 'download')::bigint as downloads
  from public.creations c
  left join public.strimmer_creation_events e
    on e.creation_id = c.id and e.event_date >= v_since::date
  where c.creator_id = auth.uid()
  group by c.id, c.title, c.category
  order by count(e.id) filter (where e.event_type = 'view') desc, c.created_at desc;
end;
$$;

revoke all on function public.strimmer_creator_creation_analytics(text) from public;
grant execute on function public.strimmer_creator_creation_analytics(text) to authenticated;
