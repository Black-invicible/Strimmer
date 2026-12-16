// Restricted Marketplace payout administration. The database RPCs re-check the allowlist.
const db=window.StrimmerSupabase;
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=v=>"₦"+Number(v||0).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
const date=v=>v?new Date(v).toLocaleString():"—";
const toast=m=>window.showToast?window.showToast(m):alert(m);
let ready=false,rows=[];
async function allowed(){
 if(!window.StrimmerUser?.id)return false;
 const {data,error}=await db.from("strimmer_admin_users").select("user_id").eq("user_id",window.StrimmerUser.id).maybeSingle();
 return !error&&!!data;
}
function mount(){
 if($("marketplace-admin-payout-centre"))return;
 const panel=document.createElement("section");
 panel.id="marketplace-admin-payout-centre";
 panel.className="admin-analytics-panel marketplace-admin-payout-centre";
 panel.innerHTML='<div class="admin-analytics-heading"><div><span class="eyebrow">BLACK ORGANIZATION · RESTRICTED ADMIN</span><h3>Marketplace Payout Centre</h3><p>Review creator earnings withdrawals. Approving a request does not send money.</p></div><button class="btn btn-outline" id="market-admin-refresh" type="button">Refresh queue</button></div><div class="market-admin-summary" id="market-admin-summary"></div><div class="market-admin-filters"><label>Show <select id="market-admin-filter"><option value="all">All requests</option><option value="pending_review">Pending review</option><option value="approved">Approved</option><option value="processing">Processing</option><option value="paid">Paid</option><option value="rejected">Rejected</option><option value="failed">Failed</option></select></label><span id="market-admin-count"></span></div><div id="market-admin-queue"><p class="payout-empty">Loading creator payout requests…</p></div>';
 (document.querySelector("main")||document.body).append(panel);
 $("market-admin-refresh").addEventListener("click",load);
 $("market-admin-filter").addEventListener("change",render);
 panel.addEventListener("click",save);
}
function render(){
 const filter=$("market-admin-filter").value;
 const visible=rows.filter(r=>filter==="all"||r.status===filter);
 $("market-admin-count").textContent=visible.length+" request"+(visible.length===1?"":"s");
 const pending=rows.filter(r=>r.status==="pending_review").length;
 const approved=rows.filter(r=>r.status==="approved"||r.status==="processing").length;
 const paid=rows.filter(r=>r.status==="paid").length;
 $("market-admin-summary").innerHTML=[["Awaiting review",pending],["Approved / processing",approved],["Completed",paid]].map(([k,v])=>'<article><small>'+k+'</small><strong>'+v+'</strong></article>').join("");
 $("market-admin-queue").innerHTML=visible.length?visible.map(r=>{
  const choices={pending_review:["approved","rejected"],approved:["processing","rejected"],processing:["paid","failed"]}[r.status]||[];
  const creator=r.creator_display_name||r.creator_username||r.seller_id;
  return '<article class="admin-art-card market-admin-payout-card" data-request-id="'+esc(r.request_id)+'"><div class="admin-art-card-head"><div><strong>'+money(r.amount)+' '+esc(r.currency)+'</strong><small>'+esc(creator)+' · @'+esc(r.creator_username||"creator")+' · '+date(r.requested_at)+'</small></div><span class="auction-status-pill">'+esc(r.status.replaceAll("_"," "))+'</span></div><div class="admin-art-bank"><span><b>Bank</b>'+esc(r.bank_name||"Not configured")+'</span><span><b>Account name</b>'+esc(r.account_name||"—")+'</span><span><b>Account</b>•••• '+esc(r.account_last4||"----")+'</span><span><b>Account status</b>'+esc(r.payout_account_status||"—")+'</span></div>'+(r.transfer_reference?'<p class="admin-art-note">Transfer reference: '+esc(r.transfer_reference)+'</p>':"")+(r.admin_note?'<p class="admin-art-note">Previous admin note: '+esc(r.admin_note)+'</p>':"")+(choices.length?'<div class="admin-art-actions"><label>Next status<select data-next-status>'+choices.map(x=>'<option value="'+x+'">'+x.replaceAll("_"," ")+'</option>').join("")+'</select></label><label>Admin note<textarea data-admin-note rows="2" maxlength="1000" placeholder="Optional note for the creator">'+esc(r.admin_note||"")+'</textarea></label><label>Transfer reference<input data-transfer-reference maxlength="160" value="'+esc(r.transfer_reference||"")+'" placeholder="Required to mark paid"></label><button class="btn btn-gold" type="button" data-action="update-market-payout">Save decision</button></div>':'<p class="admin-art-note">This request has no further available status transition.</p>')+'</article>';
 }).join(""):'<div class="payout-empty">No payout requests in this filter.</div>';
}
async function load(){
 $("market-admin-queue").innerHTML='<p class="payout-empty">Refreshing…</p>';
 try{const {data,error}=await db.rpc("strimmer_admin_list_marketplace_payouts");if(error)throw error;rows=data||[];render();}
 catch(e){$("market-admin-queue").innerHTML='<p class="payout-empty">'+esc(e.message||"Could not load payout queue.")+'</p>';}
}
async function save(event){
 const button=event.target.closest('[data-action="update-market-payout"]');if(!button)return;
 const card=button.closest("[data-request-id]");
 const status=card.querySelector("[data-next-status]").value;
 const note=card.querySelector("[data-admin-note]").value;
 const reference=card.querySelector("[data-transfer-reference]").value.trim();
 if(status==="paid"&&!reference){toast("Enter the verified bank transfer reference first.");return;}
 if(status==="paid"&&!confirm("Confirm that the creator's bank transfer has actually completed? Only confirm after checking the payment provider."))return;
 button.disabled=true;button.textContent="Saving…";
 try{const {error}=await db.rpc("strimmer_admin_update_marketplace_payout",{p_request_id:card.dataset.requestId,p_status:status,p_admin_note:note,p_transfer_reference:reference||null});if(error)throw error;toast("Marketplace payout request updated.");await load();}
 catch(e){toast(e.message||"Could not update this payout.");button.disabled=false;button.textContent="Save decision";}
}
async function init(){
 if(ready||!window.StrimmerUser)return;
 try{if(!await allowed())return;ready=true;mount();await load();}
 catch(e){console.warn("Marketplace payout admin access check failed",e);}
}
window.addEventListener("strimmer:session",e=>{if(e.detail?.user)init();else{ready=false;$("marketplace-admin-payout-centre")?.remove();}});
if(window.StrimmerUser)init();
