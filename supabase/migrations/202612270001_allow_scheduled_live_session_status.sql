-- Scheduled broadcasts use a dedicated state before they go live.
ALTER TABLE public.strimmer_live_sessions
  DROP CONSTRAINT IF EXISTS strimmer_live_sessions_status_check;

ALTER TABLE public.strimmer_live_sessions
  ADD CONSTRAINT strimmer_live_sessions_status_check
  CHECK (status = ANY (ARRAY['scheduled'::text, 'live'::text, 'ended'::text]));
