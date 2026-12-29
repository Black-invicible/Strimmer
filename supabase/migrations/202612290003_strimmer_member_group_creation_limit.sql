-- Allow every authenticated member to create up to 50 groups, enforced under concurrency.
create or replace function public.strimmer_enforce_group_creation_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $function$
declare
  owned_count integer;
begin
  if new.created_by is distinct from (select auth.uid()) then
    raise exception 'You can only create groups for your own account.'
      using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(new.created_by::text, 0));
  select count(*) into owned_count from public.strimmer_groups where created_by = new.created_by;
  if owned_count >= 50 then
    raise exception 'You have reached the limit of 50 groups per account.'
      using errcode = '23514';
  end if;
  return new;
end;
$function$;
drop trigger if exists strimmer_group_creation_limit on public.strimmer_groups;
create trigger strimmer_group_creation_limit before insert on public.strimmer_groups
for each row execute function public.strimmer_enforce_group_creation_limit();
revoke all on function public.strimmer_enforce_group_creation_limit() from public, anon;
grant execute on function public.strimmer_enforce_group_creation_limit() to authenticated;
drop policy if exists "Members create public groups" on public.strimmer_groups;
create policy "Members create public groups" on public.strimmer_groups
for insert to authenticated with check (
  created_by = (select auth.uid()) and is_public = true and group_type = 'community'
);
