alter table public.social_posts
  add column if not exists moderation_status text not null default 'visible',
  add column if not exists moderated_at timestamptz,
  add column if not exists moderated_by uuid references auth.users(id);
alter table public.social_posts add constraint social_posts_moderation_status_check check (moderation_status in ('visible','hidden','removed'));
alter table public.strimmer_user_reports add column if not exists post_id uuid references public.social_posts(id) on delete set null;
create table if not exists public.strimmer_post_hashtags (post_id uuid not null references public.social_posts(id) on delete cascade, hashtag text not null, created_at timestamptz not null default now(), primary key(post_id,hashtag));
create index if not exists strimmer_post_hashtags_tag_idx on public.strimmer_post_hashtags(hashtag,created_at desc);
alter table public.strimmer_post_hashtags enable row level security;
create policy "Public can read post hashtags" on public.strimmer_post_hashtags for select using (true);
create table if not exists public.strimmer_admin_audit_log (id uuid primary key default gen_random_uuid(),admin_id uuid not null references auth.users(id),action text not null,target_type text not null,target_id uuid,details jsonb not null default '{}'::jsonb,created_at timestamptz not null default now());
create index if not exists strimmer_admin_audit_log_created_idx on public.strimmer_admin_audit_log(created_at desc);
alter table public.strimmer_admin_audit_log enable row level security;
create policy "Admins read audit log" on public.strimmer_admin_audit_log for select using (exists(select 1 from public.strimmer_admin_users a where a.user_id=auth.uid()));
alter table public.post_reactions drop constraint if exists post_reactions_reaction_check;
alter table public.post_reactions add constraint post_reactions_reaction_check check (reaction=any(array['like','love','laugh','wow','sad','angry']::text[]));
create or replace function public.strimmer_sync_post_hashtags() returns trigger language plpgsql security definer set search_path=public as $$
begin
 delete from public.strimmer_post_hashtags where post_id=new.id;
 insert into public.strimmer_post_hashtags(post_id,hashtag)
 select new.id,lower(regexp_replace(m[1],'^#','')) from regexp_matches(coalesce(new.body,''),'#([[:alnum:]_]{2,40})','g') as m on conflict do nothing;
 return new;
end; $$;
create trigger strimmer_sync_post_hashtags_trigger after insert or update of body on public.social_posts for each row execute function public.strimmer_sync_post_hashtags();
create or replace function public.strimmer_notify_social_engagement() returns trigger language plpgsql security definer set search_path=public as $$
declare v_owner uuid; v_actor uuid; v_actor_name text; v_enabled boolean; v_body text; v_kind text; v_title text;
begin
 if tg_table_name='post_comments' then v_actor:=new.author_id; v_body:='commented on your post.'; v_kind:='post_comment'; v_title:='New comment';
 else v_actor:=new.user_id; v_body:='reacted to your post.'; v_kind:='post_reaction'; v_title:='New reaction'; end if;
 select author_id into v_owner from public.social_posts where id=new.post_id;
 if v_owner is null or v_owner=v_actor then return new; end if;
 select coalesce(display_name,username,'A Strimmer member') into v_actor_name from public.profiles where id=v_actor;
 select coalesce(social_activity,true) into v_enabled from public.strimmer_notification_preferences where user_id=v_owner;
 if coalesce(v_enabled,true) then
  insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id,is_read)
  values(v_owner,v_actor,v_kind,v_title,coalesce(v_actor_name,'A Strimmer member')||' '||v_body,'post',new.post_id,false);
 end if;
 return new;
end; $$;
create trigger strimmer_notify_post_comment after insert on public.post_comments for each row execute function public.strimmer_notify_social_engagement();
create trigger strimmer_notify_post_reaction after insert on public.post_reactions for each row execute function public.strimmer_notify_social_engagement();
create or replace function public.strimmer_admin_moderate_post(p_post_id uuid,p_status text,p_note text default '') returns public.social_posts language plpgsql security definer set search_path=public as $$
declare v_post public.social_posts;
begin
 if not exists(select 1 from public.strimmer_admin_users where user_id=auth.uid()) then raise exception 'Administrator access required'; end if;
 if p_status not in ('visible','hidden','removed') then raise exception 'Invalid moderation status'; end if;
 update public.social_posts set moderation_status=p_status,moderated_at=now(),moderated_by=auth.uid(),updated_at=now() where id=p_post_id returning * into v_post;
 if not found then raise exception 'Post not found'; end if;
 insert into public.strimmer_admin_audit_log(admin_id,action,target_type,target_id,details) values(auth.uid(),'social_post_'||p_status,'social_post',p_post_id,jsonb_build_object('note',left(coalesce(p_note,''),1000)));
 return v_post;
end; $$;
revoke all on function public.strimmer_admin_moderate_post(uuid,text,text) from public;
grant execute on function public.strimmer_admin_moderate_post(uuid,text,text) to authenticated;
create or replace function public.strimmer_admin_recent_audit(p_limit integer default 30) returns table(id uuid,admin_id uuid,action text,target_type text,target_id uuid,details jsonb,created_at timestamptz,admin_name text) language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from public.strimmer_admin_users where user_id=auth.uid()) then raise exception 'Administrator access required'; end if;
 return query select l.id,l.admin_id,l.action,l.target_type,l.target_id,l.details,l.created_at,coalesce(p.display_name,p.username,'Administrator')
 from public.strimmer_admin_audit_log l left join public.profiles p on p.id=l.admin_id order by l.created_at desc limit greatest(1,least(coalesce(p_limit,30),100));
end; $$;
revoke all on function public.strimmer_admin_recent_audit(integer) from public;
grant execute on function public.strimmer_admin_recent_audit(integer) to authenticated;
create or replace function public.strimmer_trending_hashtags(p_limit integer default 12) returns table(hashtag text,post_count bigint) language sql stable security definer set search_path=public as $$
 select h.hashtag,count(*)::bigint from public.strimmer_post_hashtags h join public.social_posts p on p.id=h.post_id
 where p.visibility='public' and p.moderation_status='visible' and p.created_at>now()-interval '30 days'
 group by h.hashtag order by count(*) desc,h.hashtag limit greatest(1,least(coalesce(p_limit,12),30));
$$;
revoke all on function public.strimmer_trending_hashtags(integer) from public;
grant execute on function public.strimmer_trending_hashtags(integer) to anon,authenticated;