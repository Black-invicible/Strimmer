-- Expanded social, status and marketplace activity notifications.
create or replace function public.strimmer_notify_activity_fanout()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_actor uuid; v_owner uuid; v_target uuid; v_actor_name text; v_title text; v_body text; v_kind text; v_target_type text;
begin
  if tg_table_name='social_posts' then
    v_actor:=new.author_id; v_target:=new.id; v_title:='New post from someone you follow'; v_body:='shared a new post.'; v_kind:='new_post'; v_target_type:='post';
  elsif tg_table_name='strimmer_statuses' then
    v_actor:=new.user_id; v_target:=new.id; v_title:='New status'; v_body:='shared a new status.'; v_kind:='new_status'; v_target_type:='status';
  elsif tg_table_name='strimmer_status_reactions' then
    v_actor:=new.user_id; v_target:=new.status_id; select s.user_id into v_owner from public.strimmer_statuses s where s.id=new.status_id;
    v_title:='Someone reacted to your status'; v_body:='reacted to your status.'; v_kind:='status_reaction'; v_target_type:='status';
  elsif tg_table_name='strimmer_status_comments' then
    v_actor:=new.author_id; v_target:=new.status_id; select s.user_id into v_owner from public.strimmer_statuses s where s.id=new.status_id;
    v_title:='New status comment'; v_body:='commented on your status.'; v_kind:='status_comment'; v_target_type:='status';
  elsif tg_table_name='post_comment_likes' then
    v_actor:=new.user_id; select c.author_id,c.post_id into v_owner,v_target from public.post_comments c where c.id=new.comment_id;
    v_title:='Someone liked your comment'; v_body:='liked your comment.'; v_kind:='comment_like'; v_target_type:='post';
  elsif tg_table_name='creations' then
    v_actor:=new.creator_id; v_target:=new.id; v_title:='New marketplace listing'; v_body:='published a new listing: '||coalesce(nullif(new.title,''),'New item')||'.'; v_kind:='marketplace_listing'; v_target_type:='marketplace';
  else return new; end if;
  if v_actor is null then return new; end if;
  select coalesce(p.display_name,p.username,'A Strimmer member') into v_actor_name from public.profiles p where p.id=v_actor;
  v_actor_name:=coalesce(v_actor_name,'A Strimmer member');
  if tg_table_name in ('social_posts','strimmer_statuses','creations') then
    if tg_table_name='strimmer_statuses' and coalesce(new.visibility,'everyone')<>'everyone' then
      insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id,is_read)
      select a.member_id,v_actor,v_kind,v_title,v_actor_name||' '||v_body,v_target_type,v_target,false
      from public.strimmer_status_audience a left join public.strimmer_notification_preferences np on np.user_id=a.member_id
      where a.status_id=v_target and a.member_id<>v_actor and coalesce(np.social_activity,true);
    else
      insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id,is_read)
      select f.follower_id,v_actor,v_kind,v_title,v_actor_name||' '||v_body,v_target_type,v_target,false
      from public.creator_follows f left join public.strimmer_notification_preferences np on np.user_id=f.follower_id
      where f.creator_id=v_actor and f.follower_id<>v_actor and coalesce(np.social_activity,true);
    end if;
  elsif v_owner is not null and v_owner<>v_actor then
    insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id,is_read)
    select v_owner,v_actor,v_kind,v_title,v_actor_name||' '||v_body,v_target_type,v_target,false
    where coalesce((select np.social_activity from public.strimmer_notification_preferences np where np.user_id=v_owner),true);
  end if;
  return new;
end;
$$;
drop trigger if exists strimmer_notify_new_post_followers on public.social_posts;
create trigger strimmer_notify_new_post_followers after insert on public.social_posts for each row execute function public.strimmer_notify_activity_fanout();
drop trigger if exists strimmer_notify_new_status_followers on public.strimmer_statuses;
create trigger strimmer_notify_new_status_followers after insert on public.strimmer_statuses for each row execute function public.strimmer_notify_activity_fanout();
drop trigger if exists strimmer_notify_status_reaction on public.strimmer_status_reactions;
create trigger strimmer_notify_status_reaction after insert on public.strimmer_status_reactions for each row execute function public.strimmer_notify_activity_fanout();
drop trigger if exists strimmer_notify_status_comment on public.strimmer_status_comments;
create trigger strimmer_notify_status_comment after insert on public.strimmer_status_comments for each row execute function public.strimmer_notify_activity_fanout();
drop trigger if exists strimmer_notify_comment_like on public.post_comment_likes;
create trigger strimmer_notify_comment_like after insert on public.post_comment_likes for each row execute function public.strimmer_notify_activity_fanout();
drop trigger if exists strimmer_notify_marketplace_publish_insert on public.creations;
create trigger strimmer_notify_marketplace_publish_insert after insert on public.creations for each row when (new.status='published') execute function public.strimmer_notify_activity_fanout();
drop trigger if exists strimmer_notify_marketplace_publish_update on public.creations;
create trigger strimmer_notify_marketplace_publish_update after update of status on public.creations for each row when (new.status='published' and old.status is distinct from 'published') execute function public.strimmer_notify_activity_fanout();
revoke all on function public.strimmer_notify_activity_fanout() from public,anon,authenticated;
