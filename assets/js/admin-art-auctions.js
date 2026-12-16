// Restricted Strimmer art-auction administration desk.
const db=window.StrimmerSupabase;
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=v=>"₦"+Number(v||0).toLocaleString("en-NG",{maximumFractionDigits:2});
const date=v=>v?new Date(v).toLocaleString():"—";
const toast=m=>{if(window.showToast)window.showToast(m);else alert(m);};
let initialized=false;
async function adminCheck(){
 if(!window.StrimmerUser?.id)return false;
 const {data,error}=await db.from("strimmer_admin_users").select("user_id").eq("user_id",window.StrimmerUser.id).maybeSingle();
 return !error&&!!data;
}
function mount(){
 const panel=$("admin-analytics-panel");if(!panel||$("admin-art-desk"))return;
 const tabs=panel.querySelector(".admin-analytics-tabs");
 const tab=document.createElement("button");tab.type="button";tab.id="admin-art-tab";tab.dataset.adminTab="art";tab.textContent="Art Auctions";tabs?.append(tab);
 const view=document.createElement("section");view.id="admin-art-desk";view.className="admin-art-desk hidden";
 view.innerHTML=`
  <div class="admin-art-toolbar"><div><span class="eyebrow">BLACK ORGANIZATION · RESTRICTED</span><h3>Art auction operations</h3><p>Review seller payouts, resolve buyer/seller disputes and manage unpaid auction winners.</p></div><button class="btn btn-outline" id="admin-art-refresh" type="button">Refresh</button></div>
  <div class="admin-art-subtabs"><button class="active" data-art-tab="payouts">Payout requests</button><button data-art-tab="disputes">Disputes</button><button data-art-tab="winners">Unpaid winners</button></div>
  <div id="admin-art-payouts"><div class="payout-empty">Loading payout requests…</div></div>
  <div id="admin-art-disputes" class="hidden"><div class="payout-empty">Loading disputes…</div></div>
  <div id="admin-art-winners" class="hidden"><div class="payout-empty">Loading expired winners…</div></div>`;
 panel.append(view);
 tab.addEventListener("click",()=>{panel.querySelectorAll("[data-admin-tab]").forEach(x=>x.classList.toggle("active",x===tab));["admin-overview-view","admin-users-view","admin-feedback-view","admin-reports-view"].forEach(id=>$(id)?.classList.add("hidden"));view.classList.remove("hidden");refreshAll();});
 panel.querySelectorAll('[data-admin-tab]:not([data-admin-tab="art"])').forEach(b=>b.addEventListener("click",()=>view.classList.add("hidden")));
 view.querySelectorAll("[data-art-tab]").forEach(b=>b.addEventListener("click",()=>{view.querySelectorAll("[data-art-tab]").forEach(x=>x.classList.toggle("active",x===b));["payouts","disputes","winners"].forEach(k=>$("admin-art-"+k).classList.toggle("hidden",k!==b.dataset.artTab));}));
 $("admin-art-refresh").addEventListener("click",refreshAll);
 view.addEventListener("click",handleAction);
}
async function loadPayouts(){
 const host=$("admin-art-payouts");
 const {data,error}=await db.from("strimmer_art_payout_requests").select("id,seller_id,amount,currency,status,admin_note,provider_transfer_code,requested_at,processed_at").order("requested_at",{ascending:false}).limit(100);
 if(error)throw error;
 const rows=data||[];
 const ids=[...new Set(rows.map(x=>x.seller_id))];
 let profiles=[];
 if(ids.length){const p=await db.from("strimmer_art_payout_profiles").select("user_id,bank_name,account_name,account_last4,status").in("user_id",ids);if(p.error)throw p.error;profiles=p.data||[];}
 const map=new Map(profiles.map(x=>[x.user_id,x]));
 host.innerHTML=rows.length?rows.map(r=>{
  const p=map.get(r.seller_id)||{};
  const options={pending_review:["approved","rejected"],approved:["processing","rejected"],processing:["paid","failed"],on_hold:["pending_review"]}[r.status]||[];
  return `<article class="admin-art-card" data-payout-id="${esc(r.id)}">
   <div class="admin-art-card-head"><div><strong>${money(r.amount)} ${esc(r.currency)}</strong><small>Seller ${esc(r.seller_id)} · ${date(r.requested_at)}</small></div><span class="auction-status-pill">${esc(r.status.replaceAll("_"," "))}</span></div>
   <div class="admin-art-bank"><span><b>Bank</b>${esc(p.bank_name||"Not set")}</span><span><b>Account name</b>${esc(p.account_name||"—")}</span><span><b>Account</b>•••• ${esc(p.account_last4||"----")}</span><span><b>Verification</b>${esc(p.status||"—")}</span></div>
   ${r.provider_transfer_code?'<p class="admin-art-note">Transfer reference: '+esc(r.provider_transfer_code)+'</p>':""}
   ${options.length?`<div class="admin-art-actions"><label>Decision<select data-payout-status>${options.map(x=>'<option value="'+x+'">'+x.replaceAll("_"," ")+'</option>').join("")}</select></label><label>Admin note<textarea data-payout-note rows="2" maxlength="1000" placeholder="Optional note to seller">${esc(r.admin_note||"")}</textarea></label><label class="admin-art-transfer-label">Paystack transfer reference<input data-payout-reference maxlength="160" placeholder="Required when marking paid"></label><button class="btn btn-gold" type="button" data-action="save-payout">Save decision</button></div>`:'<p class="admin-art-note">No further action available for this request.</p>'}
  </article>`;
 }).join(""):'<div class="payout-empty">No art payout requests yet.</div>';
}
async function loadDisputes(){
 const host=$("admin-art-disputes");
 const {data,error}=await db.from("strimmer_art_disputes").select("id,auction_id,payment_id,opened_by,seller_id,buyer_id,reason,details,status,resolution_note,created_at").order("created_at",{ascending:false}).limit(100);
 if(error)throw error;
 host.innerHTML=(data||[]).length?data.map(d=>{
  const options=d.status==="open"?["under_review","resolved_buyer","resolved_seller","closed"]:d.status==="under_review"?["resolved_buyer","resolved_seller","closed"]:[];
  return `<article class="admin-art-card" data-dispute-id="${esc(d.id)}"><div class="admin-art-card-head"><div><strong>${esc(d.reason.replaceAll("_"," "))}</strong><small>Auction ${esc(d.auction_id)} · ${date(d.created_at)}</small></div><span class="auction-status-pill">${esc(d.status.replaceAll("_"," "))}</span></div><p>${esc(d.details)}</p><div class="admin-art-parties"><span>Buyer: ${esc(d.buyer_id)}</span><span>Seller: ${esc(d.seller_id)}</span></div>${options.length?`<div class="admin-art-actions"><label>Decision<select data-dispute-status>${options.map(x=>'<option value="'+x+'">'+x.replaceAll("_"," ")+'</option>').join("")}</select></label><label>Resolution note<textarea data-dispute-note rows="2" minlength="5" maxlength="2000" placeholder="Explain the decision"></textarea></label><button class="btn btn-gold" type="button" data-action="resolve-dispute">Save resolution</button></div>`:d.resolution_note?'<p class="admin-art-note">Resolution: '+esc(d.resolution_note)+'</p>':""}</article>`;
 }).join(""):'<div class="payout-empty">No auction disputes have been reported.</div>';
}
async function loadExpired(){
 const host=$("admin-art-winners");
 const {data,error}=await db.from("strimmer_art_auctions").select("id,winner_id,highest_bid_amount,payment_deadline,creation_id,status").eq("status","awaiting_payment").not("payment_deadline","is",null).lt("payment_deadline",new Date().toISOString()).order("payment_deadline",{ascending:true}).limit(100);
 if(error)throw error;
 host.innerHTML=(data||[]).length?data.map(a=>`<article class="admin-art-card" data-auction-id="${esc(a.id)}"><div class="admin-art-card-head"><div><strong>${money(a.highest_bid_amount)} · ${esc(a.status)}</strong><small>Auction ${esc(a.id)} · Artwork ${esc(a.creation_id)}</small></div><span class="auction-status-pill">Payment expired</span></div><p>Winner: ${esc(a.winner_id)} · Deadline: ${date(a.payment_deadline)}</p><button class="btn btn-gold" type="button" data-action="reassign-auction">Offer to next highest bidder</button></article>`).join(""):'<div class="payout-empty">No expired winner payment deadlines.</div>';
}
async function refreshAll(){
 for(const [name,fn] of [["payouts",loadPayouts],["disputes",loadDisputes],["winners",loadExpired]]){
  try{await fn();}catch(e){$("admin-art-"+name).innerHTML='<div class="payout-empty">'+esc(e.message||"Could not load this queue.")+'</div>';}
 }
}
async function handleAction(event){
 const button=event.target.closest("[data-action]");if(!button)return;
 const card=button.closest(".admin-art-card"),action=button.dataset.action;
 button.disabled=true;const old=button.textContent;button.textContent="Saving…";
 try{
  if(action==="save-payout"){
   const status=card.querySelector("[data-payout-status]").value,note=card.querySelector("[data-payout-note]").value,reference=card.querySelector("[data-payout-reference]").value.trim();
   if(status==="paid"&&!reference)throw new Error("Enter the verified Paystack transfer reference.");
   const {error}=await db.rpc("strimmer_admin_update_art_payout",{p_request_id:card.dataset.payoutId,p_status:status,p_admin_note:note,p_transfer_code:reference||null});if(error)throw error;
   toast("Payout request updated.");
  }else if(action==="resolve-dispute"){
   const status=card.querySelector("[data-dispute-status]").value,note=card.querySelector("[data-dispute-note]").value.trim();
   const {error}=await db.rpc("strimmer_admin_resolve_art_dispute",{p_dispute_id:card.dataset.disputeId,p_status:status,p_resolution_note:note});if(error)throw error;
   toast("Dispute decision saved.");
  }else if(action==="reassign-auction"){
   if(!confirm("The previous winner missed the payment deadline. Offer the auction to the next highest bidder for a fresh 48-hour payment window?"))return;
   const {data,error}=await db.rpc("strimmer_admin_reassign_expired_art_auction",{p_auction_id:card.dataset.auctionId});if(error)throw error;
   toast(data?.winner_id?"Auction offered to the next highest bidder.":"No other bids remained; auction closed.");
  }
  await refreshAll();
 }catch(e){toast(e.message||"Could not complete this action.");button.disabled=false;button.textContent=old;}
}
async function initialize(){
 if(initialized||!window.StrimmerUser)return;
 try{if(!await adminCheck())return;initialized=true;mount();$("admin-analytics-panel")?.classList.remove("hidden");}
 catch(e){console.warn("Art admin authorization check failed",e);}
}
window.addEventListener("strimmer:session",e=>{if(e.detail?.user)initialize();else{initialized=false;$("admin-art-tab")?.remove();$("admin-art-desk")?.remove();}});
if(window.StrimmerUser)initialize();
