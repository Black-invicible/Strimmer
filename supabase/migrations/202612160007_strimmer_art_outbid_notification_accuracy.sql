create or replace function private.notify_strimmer_art_event()
returns trigger language plpgsql security definer set search_path=''
as $$
declare
 v_actor uuid; v_recipient uuid; v_auction public.strimmer_art_auctions%rowtype; v_previous uuid; v_admin record;
begin
 if tg_table_name='strimmer_art_bids' then
  v_actor:=new.bidder_id;
  select * into v_auction from public.strimmer_art_auctions where id=new.auction_id;
  if v_auction.seller_id is not null and v_auction.seller_id<>v_actor then
   insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id)
   values(v_auction.seller_id,v_actor,'art_new_bid','New bid on your artwork','A bidder placed a new bid of ₦'||to_char(new.amount,'FM999,999,999,990.00')||'.','art-auction',new.auction_id);
  end if;
  -- The auction row still contains the previous leader here: this trigger runs after bid insert but before the RPC updates the auction row.
  select b.bidder_id into v_previous from public.strimmer_art_bids b where b.id=v_auction.highest_bid_id and b.bidder_id<>v_actor;
  if v_previous is not null then
   insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id)
   values(v_previous,v_actor,'art_outbid','You have been outbid','Another bidder has placed a higher bid. Visit the auction to bid again.','art-auction',new.auction_id);
  end if;
  return new;
 elsif tg_table_name='strimmer_art_auctions' then
  if new.status is distinct from old.status then
   if new.status='live' then
    insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id) values(new.seller_id,null,'art_auction_live','Your art auction is live','Your artwork is now open for bidding.','art-auction',new.id);
   elsif new.status='ended' then
    insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id) values(new.seller_id,null,'art_auction_ended','Your art auction has ended','The auction ended without a winning bid.','art-auction',new.id);
   elsif new.status='awaiting_payment' and new.winner_id is not null then
    insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id) values(new.winner_id,null,'art_auction_won','You won the art auction','You are the highest bidder. Complete payment before '||to_char(new.payment_deadline at time zone 'UTC','DD Mon YYYY HH24:MI')||' UTC.','art-auction',new.id);
    if new.seller_id<>new.winner_id then
     insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id) values(new.seller_id,new.winner_id,'art_auction_winner','Your artwork has a winning bidder','A winner has been selected. Await verified payment before delivery or transfer.','art-auction',new.id);
    end if;
   end if;
  end if;
  return new;
 elsif tg_table_name='strimmer_art_payments' then
  if new.status='paid' and old.status is distinct from new.status then
   insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id) values(new.buyer_id,null,'art_payment_confirmed','Art payment confirmed','Your payment was verified. Review and complete the artwork agreement.','art-auction',new.auction_id);
   if new.seller_id<>new.buyer_id then
    insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id) values(new.seller_id,new.buyer_id,'art_sale_paid','Your artwork sale has been paid','The buyer payment has been verified. Complete the required agreement steps.','art-auction',new.auction_id);
   end if;
  end if;
  return new;
 elsif tg_table_name='strimmer_art_disputes' then
  if tg_op='INSERT' then
   v_recipient:=case when new.opened_by=new.buyer_id then new.seller_id else new.buyer_id end;
   insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id) values(v_recipient,new.opened_by,'art_dispute_opened','An art sale dispute was opened','A dispute has been raised on an auction you were involved in.','art-auction',new.auction_id);
   for v_admin in select user_id from public.strimmer_admin_users loop
    insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id) values(v_admin.user_id,new.opened_by,'art_admin_dispute','New art auction dispute','A buyer or seller has opened a dispute requiring administrator review.','art-auction',new.auction_id);
   end loop;
  elsif new.status is distinct from old.status then
   insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id) values(new.buyer_id,null,'art_dispute_update','Your art dispute was updated','Dispute status: '||replace(new.status,'_',' ')||'. '||coalesce(new.resolution_note,''),'art-auction',new.auction_id);
   if new.seller_id<>new.buyer_id then
    insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id) values(new.seller_id,null,'art_dispute_update','Your art dispute was updated','Dispute status: '||replace(new.status,'_',' ')||'. '||coalesce(new.resolution_note,''),'art-auction',new.auction_id);
   end if;
  end if;
  return new;
 elsif tg_table_name='strimmer_art_payout_requests' then
  if new.status is distinct from old.status then
   insert into public.strimmer_notifications(recipient_id,actor_id,kind,title,body,target_type,target_id) values(new.seller_id,null,'art_payout_update','Your art payout request was updated','Payout status: '||replace(new.status,'_',' ')||'. '||coalesce(new.admin_note,''),'art-payout',new.id);
  end if;
  return new;
 end if;
 return new;
end;
$$;
revoke all on function private.notify_strimmer_art_event() from public,anon,authenticated;