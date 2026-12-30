create or replace function public.strimmer_review_group_join_request(
  request_id uuid,
  review_decision text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $function$
declare
  request_row public.strimmer_group_join_requests%rowtype;
  reviewer_id uuid := auth.uid();
begin
  if reviewer_id is null then
    raise exception 'Sign in to review join requests.';
  end if;

  if review_decision not in ('approved', 'rejected') then
    raise exception 'Choose approve or reject.';
  end if;

  select * into request_row
  from public.strimmer_group_join_requests
  where id = request_id
  for update;

  if not found then
    raise exception 'This join request no longer exists.';
  end if;

  if request_row.status <> 'pending' then
    raise exception 'This join request has already been reviewed.';
  end if;

  if not public.strimmer_is_group_manager(request_row.group_id) then
    raise exception 'Only group owners and admins can review join requests.';
  end if;

  if review_decision = 'approved' then
    insert into public.strimmer_group_members(group_id, user_id, role)
    values (request_row.group_id, request_row.user_id, 'member')
    on conflict (group_id, user_id) do nothing;
  end if;

  update public.strimmer_group_join_requests
  set status = review_decision,
      reviewed_by = reviewer_id,
      reviewed_at = now()
  where id = request_row.id;

  return request_row.group_id;
end;
$function$;

revoke all on function public.strimmer_review_group_join_request(uuid, text) from public;
grant execute on function public.strimmer_review_group_join_request(uuid, text) to authenticated;
