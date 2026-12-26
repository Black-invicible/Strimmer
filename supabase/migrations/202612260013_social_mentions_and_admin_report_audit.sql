create or replace function public.strimmer_notify_mentioned_members()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_username text; v_actor uuid; v_target uuid; v_target_type text; v_actor_name text;
begin
 v_actor:=new.author_id;
 if tg_table_name='social_posts' then v_target:=new.id; v_target_type:='post'; else v_target:=new.post_id; v_target_type:='post'; end if;
 select coalesce(display_name,username,'A Strimmer member') into v_actor_name from public.profiles where id=v_actor;
 for v_username in select distinct lower(m[1]) from regexp_matches(coalesce(new.body,''),'@([A-Za-z0-9_]{2,30})','g') as m loop
  insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id,is_read)
  select p.id,v_actor,'mention','You were mentioned',coalesce(v_actor_name,'A Strimmer member')||' mentioned you in a '||case when tg_table_name='social_posts' then 'post.' else 'comment.' end,v_target_type,v_target,false
  from public.profiles p left join public.strimmer_notification_preferences np on np.user_id=p.id
  where lower(p.username)=v_username and p.id<>v_actor and coalesce(np.social_activity,true) on conflict do nothing;
 end loop;
 return new;
end; $$;
create trigger strimmer_notify_post_mentions after insert or update of body on public.social_posts for each row execute function public.strimmer_notify_mentioned_members();
create trigger strimmer_notify_comment_mentions after insert or update of body on public.post_comments for each row execute function public.strimmer_notify_mentioned_members();
create or replace function public.strimmer_admin_review_user_report(p_report_id uuid,p_status text,p_note text default '')
returns public.strimmer_user_reports language plpgsql security definer set search_path=public as $$
declare v_report public.strimmer_user_reports;
begin
 if not exists(select 1 from public.strimmer_admin_users where user_id=auth.uid()) then raise exception 'Administrator access required'; end if;
 if p_status not in ('reviewed','dismissed') then raise exception 'Invalid report status'; end if;
 update public.strimmer_user_reports set status=p_status,admin_note=left(coalesce(p_note,''),1000),reviewed_at=now() where id=p_report_id returning * into v_report;
 if not found then raise exception 'Report not found'; end if;
 insert into public.strimmer_admin_audit_log(admin_id,action,target_type,target_id,details)
 values(auth.uid(),'report_'||p_status,'user_report',p_report_id,jsonb_build_object('note',left(coalesce(p_note,''),1000),'reported_user',v_report.target_user_id,'post_id',v_report.post_id));
 return v_report;
end; $$;
revoke all on function public.strimmer_admin_review_user_report(uuid,text,text) from public;
grant execute on function public.strimmer_admin_review_user_report(uuid,text,text) to authenticated;