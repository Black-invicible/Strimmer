drop policy if exists "Live sessions are visible to public viewers and hosts" on public.strimmer_live_sessions;
create policy "Live sessions are visible to public viewers and hosts"
on public.strimmer_live_sessions for select to anon, authenticated
using (host_id = auth.uid() or (status = 'live' and audience = 'public'));