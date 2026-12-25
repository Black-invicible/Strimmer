create table if not exists public.strimmer_creation_events (
  id bigint generated always as identity primary key,
  creation_id uuid not null references public.creations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  session_id text not null,
  event_type text not null check (event_type in ('view','download')),
  created_at timestamptz not null default now()
);
create index if not exists strimmer_creation_events_creation_type_time_idx
  on public.strimmer_creation_events(creation_id,event_type,created_at desc);
create index if not exists strimmer_creation_events_session_dedupe_idx
  on public.strimmer_creation_events(creation_id,event_type,session_id,created_at desc);
alter table public.strimmer_creation_events enable row level security;
revoke all on public.strimmer_creation_events from anon, authenticated;

create or replace function public.strimmer_record_creation_event(
  p_creation_id uuid, p_event_type text, p_session_id text
) returns boolean
language plpgsql security definer
set search_path = ''
as $function$
declare
  v_creator uuid;
begin
  if p_event_type not in ('view','download') then
    raise exception 'Unsupported creation event.';
  end if;
  if p_event_type = 'download' and auth.uid() is null then
    raise exception 'Sign in to record a download event.';
  end if;
  if p_session_id is null or length(p_session_id) < 16 or length(p_session_id) > 128 then
    raise exception 'Invalid analytics session.';
  end if;
  select c.creator_id into v_creator
  from public.creations c
  where c.id = p_creation_id
    and c.status = 'published'
    and c.review_status = 'approved';
  if v_creator is null then return false; end if;
  if exists (
    select 1 from public.strimmer_creation_events e
    where e.creation_id = p_creation_id
      and e.event_type = p_event_type
      and e.session_id = p_session_id
      and e.created_at > now() - interval '5 minutes'
  ) then return false; end if;
  insert into public.strimmer_creation_events(creation_id,actor_id,session_id,event_type)
  values(p_creation_id,auth.uid(),p_session_id,p_event_type);
  return true;
end;
$function$;

create or replace function public.strimmer_creator_creation_analytics(p_period text)
returns table(creation_id uuid,title text,category text,views bigint,downloads bigint)
language sql stable security definer
set search_path = ''
as $function$
  select c.id,c.title,c.category,
    count(e.id) filter (where e.event_type='view')::bigint as views,
    count(e.id) filter (where e.event_type='download')::bigint as downloads
  from public.creations c
  left join public.strimmer_creation_events e
    on e.creation_id=c.id
    and (p_period='all' or e.created_at >= now() - case
      when p_period='7d' then interval '7 days'
      when p_period='30d' then interval '30 days'
      when p_period='90d' then interval '90 days'
      else interval '30 days' end)
  where auth.uid() is not null and c.creator_id=auth.uid()
  group by c.id,c.title,c.category;
$function$;

revoke all on function public.strimmer_record_creation_event(uuid,text,text) from public;
grant execute on function public.strimmer_record_creation_event(uuid,text,text) to anon,authenticated;
revoke all on function public.strimmer_creator_creation_analytics(text) from public;
grant execute on function public.strimmer_creator_creation_analytics(text) to authenticated;
