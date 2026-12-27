create unique index if not exists strimmer_live_location_one_active_share_per_owner on public.strimmer_live_location_shares(owner_id) where stopped_at is null;
create or replace function public.strimmer_start_live_location_share(
 p_recipient_ids uuid[],p_duration_minutes integer,p_latitude double precision,p_longitude double precision,p_accuracy_m double precision default null
) returns uuid language plpgsql security invoker set search_path=public,pg_temp as $$
declare v_owner uuid:=auth.uid(); v_share_id uuid; v_count integer;
begin
 if v_owner is null then raise exception 'Sign in to share your location.'; end if;
 if p_duration_minutes is null or p_duration_minutes not in(15,60,480) then raise exception 'Choose a valid sharing duration.'; end if;
 if p_latitude is null or p_latitude < -90 or p_latitude > 90 or p_longitude is null or p_longitude < -180 or p_longitude > 180 then raise exception 'A valid device location is required.'; end if;
 if p_accuracy_m is not null and p_accuracy_m<0 then raise exception 'Invalid location accuracy.'; end if;
 if p_recipient_ids is null then raise exception 'Choose at least one recipient.'; end if;
 select count(distinct recipient_id) into v_count from unnest(p_recipient_ids) as recipient_id;
 if v_count<1 or v_count>8 then raise exception 'Choose between 1 and 8 recipients.'; end if;
 if exists(select 1 from unnest(p_recipient_ids) as recipient_id where recipient_id is null or recipient_id=v_owner) then raise exception 'Invalid recipient selection.'; end if;
 if exists(select 1 from unnest(p_recipient_ids) as recipient_id where not exists(select 1 from public.direct_conversations c where(c.user_a=v_owner and c.user_b=recipient_id)or(c.user_b=v_owner and c.user_a=recipient_id))) then raise exception 'Live location can only be shared with people you already chat with.'; end if;
 if exists(select 1 from unnest(p_recipient_ids) as recipient_id join public.strimmer_user_blocks b on(b.blocker_id=v_owner and b.blocked_id=recipient_id)or(b.blocker_id=recipient_id and b.blocked_id=v_owner)) then raise exception 'You cannot share location with a blocked account.'; end if;
 update public.strimmer_live_location_shares set stopped_at=now(),updated_at=now() where owner_id=v_owner and stopped_at is null and expires_at<=now();
 if exists(select 1 from public.strimmer_live_location_shares where owner_id=v_owner and stopped_at is null) then raise exception 'You already have a live location session. Stop it before starting another.'; end if;
 insert into public.strimmer_live_location_shares(owner_id,latitude,longitude,accuracy_m,expires_at) values(v_owner,p_latitude,p_longitude,p_accuracy_m,now()+make_interval(mins=>p_duration_minutes)) returning id into v_share_id;
 insert into public.strimmer_location_share_members(share_id,user_id,added_by) select v_share_id,recipient_id,v_owner from (select distinct unnest(p_recipient_ids) as recipient_id) recipients;
 return v_share_id;
end; $$;
revoke all on function public.strimmer_start_live_location_share(uuid[],integer,double precision,double precision,double precision) from public,anon,authenticated;
grant execute on function public.strimmer_start_live_location_share(uuid[],integer,double precision,double precision,double precision) to authenticated;
