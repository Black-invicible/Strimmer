alter table public.direct_messages
  add column if not exists voice_access_mode text not null default 'replayable',
  add column if not exists voice_consumed_at timestamptz;

alter table public.direct_messages
  drop constraint if exists direct_messages_voice_access_mode_check;
alter table public.direct_messages
  add constraint direct_messages_voice_access_mode_check
  check (voice_access_mode in ('listen_once','replayable'));

create or replace function public.strimmer_claim_voice_once(p_message_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_path text;
begin
  update public.direct_messages dm
     set voice_consumed_at = now()
   where dm.id = p_message_id
     and dm.message_type = 'voice'
     and dm.voice_access_mode = 'listen_once'
     and dm.voice_consumed_at is null
     and dm.sender_id <> auth.uid()
     and exists (
       select 1 from public.direct_conversations c
        where c.id = dm.conversation_id
          and auth.uid() in (c.user_a, c.user_b)
     )
  returning dm.attachment_path into v_path;
  return v_path;
end;
$$;

create or replace function public.strimmer_finish_voice_once(p_message_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  return exists (
    select 1
      from public.direct_messages dm
      join public.direct_conversations c on c.id = dm.conversation_id
     where dm.id = p_message_id
       and dm.message_type = 'voice'
       and dm.voice_access_mode = 'listen_once'
       and dm.voice_consumed_at is not null
       and dm.sender_id <> auth.uid()
       and auth.uid() in (c.user_a, c.user_b)
  );
end;
$$;

revoke all on function public.strimmer_claim_voice_once(uuid) from public;
revoke all on function public.strimmer_finish_voice_once(uuid) from public;
grant execute on function public.strimmer_claim_voice_once(uuid) to authenticated;
grant execute on function public.strimmer_finish_voice_once(uuid) to authenticated;

drop policy if exists "Recipients remove consumed one-time voice messages" on storage.objects;
create policy "Recipients remove consumed one-time voice messages"
on storage.objects for delete to authenticated
using (
  bucket_id = 'strimmer-chat-media'
  and exists (
    select 1
      from public.direct_messages dm
      join public.direct_conversations c on c.id = dm.conversation_id
     where dm.attachment_path = name
       and dm.message_type = 'voice'
       and dm.voice_access_mode = 'listen_once'
       and dm.voice_consumed_at is not null
       and dm.sender_id <> auth.uid()
       and auth.uid() in (c.user_a, c.user_b)
  )
);
