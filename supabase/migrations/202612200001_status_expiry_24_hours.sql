-- Align new Strimmer Status updates with the familiar 24-hour story lifecycle.
-- Existing statuses keep their original expires_at timestamps.
alter table public.strimmer_statuses
  alter column expires_at set default (now() + interval '24 hours');
