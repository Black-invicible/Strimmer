do $$
begin
  alter publication supabase_realtime add table public.stream_gifts;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.strimmer_live_sessions;
exception when duplicate_object then null;
end $$;