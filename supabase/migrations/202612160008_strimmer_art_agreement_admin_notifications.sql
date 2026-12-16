create or replace function private.notify_art_agreement_execution()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.status='executed' and old.status is distinct from new.status then
  insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id)
  values(new.buyer_id,null,'art_agreement_executed','Artwork agreement completed','Both parties have completed the artwork sale agreement. Keep your signed agreement for your records.','art-auction',new.auction_id);
  if new.seller_id<>new.buyer_id then
   insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id)
   values(new.seller_id,new.buyer_id,'art_agreement_executed','Artwork agreement completed','Both parties have completed the artwork sale agreement. Keep your signed agreement for your records.','art-auction',new.auction_id);
  end if;
 end if;
 return new;
end;
$$;
revoke all on function private.notify_art_agreement_execution() from public,anon,authenticated;
drop trigger if exists strimmer_notify_art_agreement_executed on public.strimmer_art_agreements;
create trigger strimmer_notify_art_agreement_executed after update of status on public.strimmer_art_agreements for each row execute function private.notify_art_agreement_execution();

create or replace function private.notify_admin_art_payout_request()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_admin record;
begin
 for v_admin in select user_id from public.strimmer_admin_users loop
  insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id)
  values(v_admin.user_id,new.seller_id,'art_admin_payout','New artist payout request','An artist submitted a payout request for ₦'||to_char(new.amount,'FM999,999,999,990.00')||'. Review it in the Art Auction Control Centre.','art-payout',new.id);
 end loop;
 return new;
end;
$$;
revoke all on function private.notify_admin_art_payout_request() from public,anon,authenticated;
drop trigger if exists strimmer_notify_admin_art_payout_request on public.strimmer_art_payout_requests;
create trigger strimmer_notify_admin_art_payout_request after insert on public.strimmer_art_payout_requests for each row execute function private.notify_admin_art_payout_request();
