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
 panel.innerHTML='<div class="admin-analytics-heading"><div><span class="eyebrow">BLACK ORGANIZATION · RESTRICTED ADMIN</span><h3>Marketplace Payout Centre</h3><p>Approve requests, send approved payouts through Paystack, and verify the final bank-transfer result. OTP protection stays enabled.</p></div><button class="btn btn-outline" id="market-admin-refresh" type="button">Refresh queue</button></div><div class="market-admin-summary" id="market-admin-summary"></div><div class="market-admin-filters"><label>Show <select id="market-admin-filter"><option value="all">All requests</option><option value="pending_review">Pending review</option><option value="approved">Approved</option><option value="processing">Processing</option><option value="paid">Paid</option><option value="rejected">Rejected</option><option value="failed">Failed</option></select></label><span id="market-admin-count"></span></div><div id="market-admin-queue"><p class="payout-empty">Loading creator payout requests…</p></div>';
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
  else if(r.status==="approved")action='<div class="admin-art-actions"><p>Approval does not send money until you press Send payout.</p><button class="btn btn-gold" data-action="initiate">Send payout through Paystack</button></div>';
  else if(r.status==="processing"){
   action='<div class="admin-art-actions">'+(r.transfer_status==="otp"?'<label>Paystack OTP<input data-otp inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="Enter OTP"></label><button class="btn btn-gold" data-action="otp">Finalize with OTP</button>':'<p>Transfer is awaiting Paystack confirmation. Do not send it again.</p>')+'<button class="btn btn-outline" data-action="verify">Verify transfer status</button></div>';
  }
  return '<article class="admin-art-card market-admin-payout-card" data-request-id="'+esc(r.id)+'"><div class="admin-art-card-head"><div><strong>'+money(r.amount)+' '+esc(r.currency)+'</strong><small>'+esc(creator)+' · @'+esc(p.username||"creator")+' · '+date(r.requested_at)+'</small></div><span class="auction-status-pill">'+esc(r.status.replaceAll("_"," "))+'</span></div><div class="admin-art-bank"><span><b>Bank</b>'+esc(b.bank_name||"Not configured")+'</span><span><b>Account name</b>'+esc(b.account_name||"—")+'</span><span><b>Account</b>•••• '+esc(b.account_last4||"----")+'</span><span><b>Account status</b>'+esc(b.status||"—")+'</span></div>'+(r.transfer_reference?'<p class="admin-art-note">Paystack reference: '+esc(r.transfer_reference)+'</p>':"")+(r.transfer_status?'<p class="admin-art-note">Transfer status: '+esc(r.transfer_status)+' · Initiated '+date(r.transfer_initiated_at)+'</p>':"")+(r.admin_note?'<p class="admin-art-note">Admin note: '+esc(r.admin_note)+'</p>':"")+action+'</article>';
 }).join(""):'<div class="payout-empty">No payout requests in this filter.</div>';
}
async function load(){
 $("market-admin-queue").innerHTML='<p class="payout-empty">Refreshing…</p>';
 try{const {data,error}=await db.functions.invoke("strimmer-marketplace-payouts",{body:{action:"list"}});if(error)throw error;if(data?.error)throw new Error(data.error);rows=data?.requests||[];render();}
 catch(e){$("market-admin-queue").innerHTML='<p class="payout-empty">'+esc(e.message||"Could not load payout queue.")+'</p>';}
}
async function callAction(action,card,extra={}){
 const {data,error}=await db.functions.invoke("strimmer-marketplace-payouts",{body:{action,request_id:card.dataset.requestId,...extra}});
 if(error)throw error;if(data?.error)throw new Error(data.error);return data||{};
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
  }else if(action==="initiate"){
   if(!confirm("Send this approved creator payout to the verified bank recipient through Paystack?"))return;
   const out=await callAction("initiate",card);toast(out.message||"Transfer submitted.");
  }else if(action==="otp"){
   const otp=card.querySelector("[data-otp]")?.value?.trim();if(!otp){toast("Enter the Paystack OTP first.");return;}
   const out=await callAction("finalize_otp",card,{otp});toast(out.message||"OTP accepted.");
  }else if(action==="verify"){
   const out=await callAction("verify",card);toast(out.message||(out.payout_status==="paid"?"Paystack confirmed payment.":"Transfer status refreshed."));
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
