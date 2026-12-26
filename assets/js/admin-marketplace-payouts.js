// Administrator-only Marketplace payout controls. Money movement is verified through Paystack.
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
 const panel=document.createElement("section");panel.id="marketplace-admin-payout-centre";panel.className="admin-analytics-panel marketplace-admin-payout-centre";
 panel.innerHTML='<div class="admin-analytics-heading"><div><span class="eyebrow">BLACK ORGANIZATION · RESTRICTED ADMIN</span><h3>Marketplace Payout Centre</h3><p>Approve requests, send the bank transfer manually outside Strimmer, and record the transfer reference.</p></div><button class="btn btn-outline" id="market-admin-refresh" type="button">Refresh queue</button></div><div class="market-admin-summary" id="market-admin-summary"></div><div class="market-admin-filters"><label>Show <select id="market-admin-filter"><option value="all">All requests</option><option value="pending_review">Pending review</option><option value="approved">Approved</option><option value="processing">Processing</option><option value="paid">Paid</option><option value="rejected">Rejected</option><option value="failed">Failed</option></select></label><span id="market-admin-count"></span></div><div id="market-admin-queue"><p class="payout-empty">Loading creator payout requests…</p></div>';
 (document.querySelector("main")||document.body).append(panel);
 $("market-admin-refresh").addEventListener("click",load);$("market-admin-filter").addEventListener("change",render);panel.addEventListener("click",handle);
}
function render(){
 const filter=$("market-admin-filter").value,visible=rows.filter(r=>filter==="all"||r.status===filter);
 $("market-admin-count").textContent=visible.length+" request"+(visible.length===1?"":"s");
 const count=s=>rows.filter(r=>r.status===s).length;
 $("market-admin-summary").innerHTML=[["Awaiting review",count("pending_review")],["Approved",count("approved")],["Processing",count("processing")],["Completed",count("paid")]].map(([k,v])=>'<article><small>'+k+'</small><strong>'+v+'</strong></article>').join("");
 $("market-admin-queue").innerHTML=visible.length?visible.map(r=>{
  const p=r.profile||{},b=r.payout_profile||{},creator=p.display_name||p.username||r.seller_id;
  let action="";
  if(r.status==="pending_review")action='<div class="admin-art-actions"><label>Admin note<textarea data-note rows="2" maxlength="1000" placeholder="Optional review note">'+esc(r.admin_note||"")+'</textarea></label><button class="btn btn-gold" data-action="approve">Approve request</button><button class="btn btn-outline" data-action="reject">Reject request</button></div>';
  else if(r.status==="approved")action='<div class="admin-art-actions"><label>Transfer reference<input data-reference maxlength="120" placeholder="OPay / bank transfer reference"></label><label>Admin note<textarea data-note rows="2" maxlength="1000" placeholder="Optional completion note"></textarea></label><button class="btn btn-gold" data-action="paid">Mark as paid manually</button></div>';
  else if(r.status==="processing")action='<p class="admin-art-note">This payout has a previous processing record. Check the bank transfer manually before making any further payment.</p>';
  return '<article class="admin-art-card market-admin-payout-card" data-request-id="'+esc(r.id)+'"><div class="admin-art-card-head"><div><strong>'+money(r.amount)+' '+esc(r.currency)+'</strong><small>'+esc(creator)+' · @'+esc(p.username||"creator")+' · '+date(r.requested_at)+'</small></div><span class="auction-status-pill">'+esc(r.status.replaceAll("_"," "))+'</span></div><div class="admin-art-bank"><span><b>Bank</b>'+esc(b.bank_name||"Not configured")+'</span><span><b>Account name</b>'+esc(b.account_name||"—")+'</span><span><b>Account</b>•••• '+esc(b.account_number||("•••• "+(b.account_last4||"----")) )+'</span><span><b>Account status</b>'+esc(b.status||"—")+'</span></div>'+(r.transfer_reference?'<p class="admin-art-note">Paystack reference: '+esc(r.transfer_reference)+'</p>':"")+(r.transfer_status?'<p class="admin-art-note">Transfer status: '+esc(r.transfer_status)+' · Initiated '+date(r.transfer_initiated_at)+'</p>':"")+(r.admin_note?'<p class="admin-art-note">Admin note: '+esc(r.admin_note)+'</p>':"")+action+'</article>';
 }).join(""):'<div class="payout-empty">No payout requests in this filter.</div>';
}
async function load(){
 $("market-admin-queue").innerHTML='<p class="payout-empty">Refreshing…</p>';
 try{const {data,error}=await db.functions.invoke("strimmer-marketplace-payouts",{body:{action:"list"}});if(error)throw error;if(data?.error)throw new Error(data.error);rows=data?.requests||[];render();}
 catch(e){$("market-admin-queue").innerHTML='<p class="payout-empty">'+esc(e.message||"Could not load payout queue.")+'</p>';}
}
async function handle(event){
 const button=event.target.closest("[data-action]");if(!button)return;
 const card=button.closest("[data-request-id]");if(!card)return;
 const action=button.dataset.action;button.disabled=true;const old=button.textContent;button.textContent="Working…";
 try{
  if(action==="approve"||action==="reject"){
   const status=action==="approve"?"approved":"rejected",note=card.querySelector("[data-note]")?.value||"";
   const {error}=await db.rpc("strimmer_admin_update_marketplace_payout",{p_request_id:card.dataset.requestId,p_status:status,p_admin_note:note,p_transfer_reference:null});
   if(error)throw error;toast(status==="approved"?"Payout approved. It has not been sent yet.":"Payout request rejected.");
  }else if(action==="paid"){
   const reference=card.querySelector("[data-reference]")?.value?.trim()||"",note=card.querySelector("[data-note]")?.value||"";
   if(!reference){toast("Enter the bank transfer reference before marking paid.");return;}
   if(!confirm("Have you sent the bank transfer manually and confirmed it reached the creator?"))return;
   const {error}=await db.rpc("strimmer_admin_update_marketplace_payout",{p_request_id:card.dataset.requestId,p_status:"paid",p_admin_note:note,p_transfer_reference:reference});
   if(error)throw error;toast("Payout recorded as manually paid.");
  }
  await load();
 }catch(e){toast(e.message||"Payout action failed.");}
 finally{button.disabled=false;button.textContent=old;}
}
async function init(){
 if(ready||!window.StrimmerUser)return;
 try{if(!await allowed())return;ready=true;mount();await load();}catch(e){console.warn("Marketplace payout admin access check failed",e);}
}
window.addEventListener("strimmer:session",e=>{if(e.detail?.user)init();else{ready=false;$("marketplace-admin-payout-centre")?.remove();}});
if(window.StrimmerUser)init();
