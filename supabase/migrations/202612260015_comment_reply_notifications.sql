drop trigger if exists strimmer_notify_post_mentions on public.social_posts;
create trigger strimmer_notify_post_mentions after insert on public.social_posts for each row execute function public.strimmer_notify_mentioned_members();
drop trigger if exists strimmer_notify_comment_mentions on public.post_comments;
create trigger strimmer_notify_comment_mentions after insert on public.post_comments for each row execute function public.strimmer_notify_mentioned_members();

create or replace function public.strimmer_notify_comment_reply()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_parent_author uuid; v_post_author uuid; v_actor_name text; v_enabled boolean;
begin
 if new.parent_comment_id is null then return new; end if;
 select author_id into v_parent_author from public.post_comments where id=new.parent_comment_id;
 select author_id into v_post_author from public.social_posts where id=new.post_id;
 if v_parent_author is null or v_parent_author=new.author_id or v_parent_author=v_post_author then return new; end if;
 select coalesce(display_name,username,'A Strimmer member') into v_actor_name from public.profiles where id=new.author_id;
 select coalesce(social_activity,true) into v_enabled from public.strimmer_notification_preferences where user_id=v_parent_author;
 if coalesce(v_enabled,true) then
  insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id,is_read)
  values(v_parent_author,new.author_id,'comment_reply','New reply',coalesce(v_actor_name,'A Strimmer member')||' replied to your comment.','post',new.post_id,false);
 end if;
 return new;
end; $$;
create trigger strimmer_notify_comment_reply_trigger after insert on public.post_comments for each row execute function public.strimmer_notify_comment_reply();