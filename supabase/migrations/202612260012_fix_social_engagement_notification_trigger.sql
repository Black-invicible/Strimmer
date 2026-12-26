create or replace function public.strimmer_notify_social_engagement()
returns trigger language plpgsql security definer set search_path=public as $$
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