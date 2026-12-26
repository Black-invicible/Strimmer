-- Strimmer social comment replies and manual wallet payout workflow.
-- Additive changes only: preserve existing comments, wallet balances and payout history.

alter table public.post_comments
  add column if not exists parent_comment_id uuid null
  references public.post_comments(id) on delete cascade;

create index if not exists post_comments_parent_created_idx
  on public.post_comments(parent_comment_id, created_at asc)
  where parent_comment_id is not null;

create or replace function private.validate_post_comment_parent()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_parent_post uuid;
begin
  if new.parent_comment_id is null then return new; end if;
  select c.post_id into v_parent_post
  from public.post_comments c where c.id = new.parent_comment_id;
  if v_parent_post is null or v_parent_post <> new.post_id then
    raise exception 'A reply must belong to the same post as its parent comment.';
  end if;
  if new.parent_comment_id = new.id then
    raise exception 'A comment cannot reply to itself.';
  end if;
  return new;
end;
$$;
revoke all on function private.validate_post_comment_parent() from public, anon, authenticated;
drop trigger if exists validate_post_comment_parent on public.post_comments;
create trigger validate_post_comment_parent
before insert or update of parent_comment_id, post_id on public.post_comments
for each row execute function private.validate_post_comment_parent();

create or replace function private.notify_post_comment()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_post_owner uuid;
  v_parent_author uuid;
begin
  select p.author_id into v_post_owner
  from public.social_posts p where p.id = new.post_id;

  if new.parent_comment_id is not null then
    select c.author_id into v_parent_author
    from public.post_comments c where c.id = new.parent_comment_id;
    if v_parent_author is not null and v_parent_author <> new.author_id then
      insert into public.strimmer_notifications(recipient_id, actor_id, kind, title, body, target_type, target_id)
      values(v_parent_author, new.author_id, 'post_comment_reply', 'New reply to your comment', left(new.body, 120), 'post', new.post_id);
    end if;
    if v_post_owner is not null and v_post_owner <> new.author_id and v_post_owner is distinct from v_parent_author then
      insert into public.strimmer_notifications(recipient_id, actor_id, kind, title, body, target_type, target_id)
      values(v_post_owner, new.author_id, 'post_comment_reply', 'New reply on your post', left(new.body, 120), 'post', new.post_id);
    end if;
  elsif v_post_owner is not null and v_post_owner <> new.author_id then
    insert into public.strimmer_notifications(recipient_id, actor_id, kind, title, body, target_type, target_id)
    values(v_post_owner, new.author_id, 'post_comment', 'New comment on your post', left(new.body, 120), 'post', new.post_id);
  end if;
  return new;
end;
$$;

alter table public.strimmer_wallet_payout_requests
  add column if not exists admin_note text,
  add column if not exists transfer_reference text;

create index if not exists strimmer_wallet_payout_queue_idx
  on public.strimmer_wallet_payout_requests(status, requested_at desc);
