-- Strimmer Live: enforce host-configured chat safety and moderation.
create table if not exists public.strimmer_live_chat_settings (
 session_id uuid primary key references public.strimmer_live_sessions(id) on delete cascade,
 host_id uuid not null references auth.users(id) on delete cascade,
 slow_mode_seconds integer not null default 0 check (slow_mode_seconds in (0,5,10,15,30,60)),
 blocked_words text[] not null default '{}',
 updated_at timestamptz not null default now()
);
alter table public.strimmer_live_chat_settings enable row level security;
drop policy if exists "Hosts and live moderators manage chat settings" on public.strimmer_live_chat_settings;
create policy "Hosts and live moderators manage chat settings" on public.strimmer_live_chat_settings for all to authenticated
using (host_id=auth.uid() or exists(select 1 from public.strimmer_live_moderators m where m.session_id=strimmer_live_chat_settings.session_id and m.moderator_id=auth.uid()))
with check (host_id=auth.uid() or exists(select 1 from public.strimmer_live_moderators m where m.session_id=strimmer_live_chat_settings.session_id and m.moderator_id=auth.uid()));
create table if not exists public.strimmer_live_moderation_actions (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references public.strimmer_live_sessions(id) on delete cascade,
 host_id uuid not null references auth.users(id) on delete cascade,
 target_user_id uuid not null references auth.users(id) on delete cascade,
 action_type text not null check(action_type in ('timeout','ban')),
 reason text not null default '',
 expires_at timestamptz,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
create index if not exists strimmer_live_moderation_active_idx on public.strimmer_live_moderation_actions(session_id,target_user_id,expires_at);
alter table public.strimmer_live_moderation_actions enable row level security;
drop policy if exists "Hosts and moderators manage live moderation actions" on public.strimmer_live_moderation_actions;
create policy "Hosts and moderators manage live moderation actions" on public.strimmer_live_moderation_actions for all to authenticated
using (host_id=auth.uid() or exists(select 1 from public.strimmer_live_moderators m where m.session_id=strimmer_live_moderation_actions.session_id and m.moderator_id=auth.uid()))
with check (created_by=auth.uid() and (host_id=auth.uid() or exists(select 1 from public.strimmer_live_moderators m where m.session_id=strimmer_live_moderation_actions.session_id and m.moderator_id=auth.uid())) and target_user_id<>host_id);
create or replace function public.enforce_strimmer_live_chat_safety()
returns trigger language plpgsql security definer set search_path=public
as $$
declare v_settings public.strimmer_live_chat_settings%rowtype; v_host uuid; v_action public.strimmer_live_moderation_actions%rowtype; v_last timestamptz; v_word text;
begin
 select host_id into v_host from public.strimmer_live_sessions where id=new.session_id and status='live';
 if v_host is null then raise exception 'This live chat is closed.'; end if;
 if new.user_id=v_host then return new; end if;
 select * into v_action from public.strimmer_live_moderation_actions where session_id=new.session_id and target_user_id=new.user_id and (action_type='ban' or expires_at is null or expires_at>now()) order by created_at desc limit 1;
 if found then
  if v_action.action_type='ban' then raise exception 'You are banned from this live chat.'; end if;
  raise exception 'You are temporarily muted in this live chat until %.',to_char(v_action.expires_at at time zone 'UTC','HH24:MI UTC');
 end if;
 select * into v_settings from public.strimmer_live_chat_settings where session_id=new.session_id;
 if found then
  foreach v_word in array v_settings.blocked_words loop
   if length(trim(v_word))>0 and position(lower(trim(v_word)) in lower(new.body))>0 then raise exception 'Your message contains a word blocked by this live host.'; end if;
  end loop;
  if v_settings.slow_mode_seconds>0 then
   select max(created_at) into v_last from public.strimmer_live_comments where session_id=new.session_id and user_id=new.user_id;
   if v_last is not null and v_last>now()-make_interval(secs=>v_settings.slow_mode_seconds) then raise exception 'Slow mode is on. Please wait before sending another message.'; end if;
  end if;
 end if;
 return new;
end; $$;
drop trigger if exists strimmer_live_chat_safety_before_insert on public.strimmer_live_comments;
create trigger strimmer_live_chat_safety_before_insert before insert on public.strimmer_live_comments for each row execute function public.enforce_strimmer_live_chat_safety();