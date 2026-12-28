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
    insert into public.strimmer_live_event_reminder_deliveries as d
      (reminder_id, session_id, user_id, stage, status, attempts, claimed_at)
    select due.reminder_id, due.session_id, due.user_id, due.stage, 'processing', 1, now()
    from due
    on conflict on constraint strimmer_live_event_reminder_deliveries_reminder_id_stage_key do update
      set status = 'processing',
          attempts = d.attempts + 1,
          claimed_at = now(),
          last_error = null
      where d.status = 'failed'
         or (d.status = 'processing'
             and d.claimed_at < now() - interval '5 minutes'
             and d.attempts < 5)
    returning d.id, d.reminder_id, d.session_id, d.user_id, d.stage, d.notification_id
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