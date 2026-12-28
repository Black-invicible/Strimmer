create extension if not exists pg_cron with schema pg_catalog;

create table if not exists public.strimmer_live_event_reminder_deliveries (
  id uuid primary key default gen_random_uuid(),
  reminder_id uuid not null references public.strimmer_live_event_reminders(id) on delete cascade,
  session_id uuid not null references public.strimmer_live_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  stage text not null check (stage in ('15_minutes', '1_minute')),
  notification_id uuid not null default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending', 'processing', 'sent', 'failed')),
  attempts integer not null default 0,
  claimed_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (reminder_id, stage),
  unique (notification_id)
);

alter table public.strimmer_live_event_reminder_deliveries enable row level security;
revoke all on public.strimmer_live_event_reminder_deliveries from anon, authenticated;
grant all on public.strimmer_live_event_reminder_deliveries to service_role;

create index if not exists strimmer_live_event_reminder_deliveries_status_idx
  on public.strimmer_live_event_reminder_deliveries (status, claimed_at);

create or replace function public.verify_strimmer_live_reminder_cron_secret(candidate text)
returns boolean
language sql
security definer
set search_path = public, vault
as $$
  select coalesce(
    candidate <> ''
    and candidate = (
      select decrypted_secret
      from vault.decrypted_secrets
      where name = 'strimmer_live_event_reminder_cron_secret'
      limit 1
    ),
    false
  );
$$;
revoke all on function public.verify_strimmer_live_reminder_cron_secret(text) from public, anon, authenticated;
grant execute on function public.verify_strimmer_live_reminder_cron_secret(text) to service_role;

create or replace function public.claim_strimmer_live_event_reminders(p_limit integer default 100)
returns table (
  delivery_id uuid,
  reminder_id uuid,
  session_id uuid,
  user_id uuid,
  stage text,
  notification_id uuid,
  event_title text,
  event_description text,
  scheduled_at timestamptz,
  host_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with due as (
    select r.id as reminder_id, r.session_id, r.user_id, stages.stage
    from public.strimmer_live_event_reminders r
    join public.strimmer_live_sessions s on s.id = r.session_id
    cross join (values
      ('15_minutes'::text, interval '15 minutes'),
      ('1_minute'::text, interval '1 minute')
    ) as stages(stage, lead_time)
    left join public.strimmer_live_event_reminder_deliveries existing
      on existing.reminder_id = r.id and existing.stage = stages.stage
    where s.status = 'scheduled'
      and s.scheduled_at >= now()
      and s.scheduled_at <= now() + stages.lead_time
      and (
        existing.id is null
        or (existing.status = 'failed' and existing.attempts < 5)
        or (existing.status = 'processing' and existing.claimed_at < now() - interval '5 minutes' and existing.attempts < 5)
      )
    order by s.scheduled_at asc
    limit least(greatest(coalesce(p_limit, 100), 1), 500)
    for update of r skip locked
  ),
  claimed as (
    insert into public.strimmer_live_event_reminder_deliveries
      (reminder_id, session_id, user_id, stage, status, attempts, claimed_at)
    select reminder_id, session_id, user_id, stage, 'processing', 1, now()
    from due
    on conflict (reminder_id, stage) do update
      set status = 'processing',
          attempts = public.strimmer_live_event_reminder_deliveries.attempts + 1,
          claimed_at = now(),
          last_error = null
      where public.strimmer_live_event_reminder_deliveries.status = 'failed'
         or (public.strimmer_live_event_reminder_deliveries.status = 'processing'
             and public.strimmer_live_event_reminder_deliveries.claimed_at < now() - interval '5 minutes'
             and public.strimmer_live_event_reminder_deliveries.attempts < 5)
    returning id, reminder_id, session_id, user_id, stage, notification_id
  )
  select claimed.id, claimed.reminder_id, claimed.session_id, claimed.user_id,
         claimed.stage, claimed.notification_id, s.title, s.event_description,
         s.scheduled_at, s.host_id
  from claimed
  join public.strimmer_live_sessions s on s.id = claimed.session_id;
end;
$$;
revoke all on function public.claim_strimmer_live_event_reminders(integer) from public, anon, authenticated;
grant execute on function public.claim_strimmer_live_event_reminders(integer) to service_role;

select vault.create_secret(
  encode(gen_random_bytes(32), 'hex'),
  'strimmer_live_event_reminder_cron_secret',
  'Internal authentication secret for Strimmer scheduled live event reminder worker'
);

select cron.schedule(
  'strimmer-live-event-reminders',
  '* * * * *',
  $job$
    select net.http_post(
      url := 'https://xtxhbfiuxytlsjzbxmgz.supabase.co/functions/v1/strimmer-live-event-reminders',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'strimmer_live_event_reminder_cron_secret' limit 1)
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 10000
    );
  $job$
);