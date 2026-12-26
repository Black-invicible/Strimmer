create or replace function private.prevent_blocked_direct_conversation()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_a uuid;
  v_b uuid;
begin
  v_a := new.user_a;
  v_b := new.user_b;
  if exists (
    select 1 from public.strimmer_user_blocks b
    where (b.blocker_id=v_a and b.blocked_id=v_b)
       or (b.blocker_id=v_b and b.blocked_id=v_a)
  ) then
    raise exception 'This conversation is unavailable because one member has blocked the other.'
      using errcode='42501';
  end if;
  return new;
end;
$function$;

create or replace function private.prevent_message_to_blocked_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_a uuid;
  v_b uuid;
begin
  select c.user_a,c.user_b into v_a,v_b
  from public.direct_conversations c where c.id=new.conversation_id;
  if v_a is null or v_b is null then
    raise exception 'Conversation not found.' using errcode='23503';
  end if;
  if exists (
    select 1 from public.strimmer_user_blocks b
    where (b.blocker_id=v_a and b.blocked_id=v_b)
       or (b.blocker_id=v_b and b.blocked_id=v_a)
  ) then
    raise exception 'Message not sent. One member has blocked the other.'
      using errcode='42501';
  end if;
  return new;
end;
$function$;

drop trigger if exists strimmer_blocked_conversation_guard on public.direct_conversations;
create trigger strimmer_blocked_conversation_guard
before insert or update of user_a,user_b on public.direct_conversations
for each row execute function private.prevent_blocked_direct_conversation();

drop trigger if exists strimmer_blocked_message_guard on public.direct_messages;
create trigger strimmer_blocked_message_guard
before insert on public.direct_messages
for each row execute function private.prevent_message_to_blocked_user();
revoke all on function private.prevent_blocked_direct_conversation() from public,anon,authenticated;
revoke all on function private.prevent_message_to_blocked_user() from public,anon,authenticated;
