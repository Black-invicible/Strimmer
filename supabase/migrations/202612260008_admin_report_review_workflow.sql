alter table public.strimmer_user_reports add column if not exists status text not null default 'open';
alter table public.strimmer_user_reports add column if not exists admin_note text not null default '';
alter table public.strimmer_user_reports add column if not exists reviewed_at timestamptz;
do $$ begin
 if not exists(select 1 from pg_constraint where conname='strimmer_user_reports_status_check') then
  alter table public.strimmer_user_reports add constraint strimmer_user_reports_status_check check(status in ('open','reviewed','dismissed'));
 end if;
end $$;
drop policy if exists "Admins update member reports" on public.strimmer_user_reports;
create policy "Admins update member reports" on public.strimmer_user_reports for update to authenticated
using(exists(select 1 from public.strimmer_admin_users a where a.user_id=(select auth.uid())))
with check(exists(select 1 from public.strimmer_admin_users a where a.user_id=(select auth.uid())));
