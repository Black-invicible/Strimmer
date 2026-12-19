-- Limit call-session updates to call lifecycle fields; participants cannot reassign call identities.
revoke update on public.strimmer_calls from authenticated;
grant update (status, answered_at, ended_at, ended_by, duration_seconds) on public.strimmer_calls to authenticated;
