// Restricted administrator queue for manual OPay payment receipts.
const db=window.StrimmerSupabase,$=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=v=>"₦"+Number(v||0).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
const date=v=>v?new Date(v).toLocaleString():"—";
const toast=m=>window.showToast?window.showToast(m):alert(m);
let ready=false,items=[];
function mount(){
 if($("strimmer-opay-admin-panel"))return;
 const panel=document.createElement("section");panel.id="strimmer-opay-admin-panel";panel.className="admin-analytics-panel";
 panel.innerHTML='<div class="admin-analytics-heading"><div><span class="eyebrow">BLACK ORGANIZATION · RESTRICTED ADMIN</span><h3>OPay Payment Verification</h3><p>Check the OPay transaction in the receiving account before approving. A receipt image alone is not proof of payment.</p></div><button class="btn btn-outline" id="opay-admin-refresh" type="button">Refresh queue</button></div><div id="opay-admin-queue"><p class="payout-empty">Loading receipt submissions…</p></div>';
 (document.querySelector("main")||document.body).append(panel);$("opay-admin-refresh").addEventListener("click",load);panel.addEventListener("click",handle);
}
async function call(body){const {data,error}=await db.functions.invoke("strimmer-manual-payments-admin",{body});if(error)throw error;if(data?.error)throw new Error(data.error);return data||{};}
function render(){
 const pending=items.filter(x=>x.status==="pending_review");
 $("opay-admin-queue").innerHTML=pending.length?pending.map(x=>{
  const buyer=x.buyer?.display_name||x.buyer?.username||x.buyer_id;
  return '<article class="admin-art-card" data-submission="'+esc(x.id)+'"><div class="admin-art-card-head"><div><strong>'+money(x.amount)+'</strong><small>'+esc(x.content_title)+' · '+esc(x.target_type)+' · '+date(x.created_at)+'</small><small>Buyer: '+esc(buyer)+' · Sender: '+esc(x.sender_name)+'</small></div><span class="auction-status-pill">Pending review</span></div><p class="admin-art-note">OPay transaction reference: <b>'+esc(x.transfer_reference)+'</b></p>'+(x.receipt_url?'<p><a href="'+esc(x.receipt_url)+'" target="_blank" rel="noopener">Open uploaded receipt ↗</a></p>':'<p>Receipt preview unavailable.</p>')+'<label>Admin note<textarea data-note rows="2" maxlength="1000" placeholder="Optional verification note"></textarea></label><div class="admin-art-actions"><button class="btn btn-gold" data-action="approve" type="button">Approve & unlock</button><button class="btn btn-outline" data-action="reject" type="button">Reject receipt</button></div></article>';
 }).join(""):'<p class="payout-empty">No receipts are waiting for review.</p>';
}
async function load(){
 $("opay-admin-queue").innerHTML='<p class="payout-empty">Refreshing payment queue…</p>';
 try{const out=await call({action:"list"});items=out.submissions||[];render();}
 catch(e){$("opay-admin-queue").innerHTML='<p class="payout-empty">'+esc(e.message||"Could not load receipts.")+'</p>';}
}
async function handle(e){
 const b=e.target.closest("[data-action]");if(!b)return;const card=b.closest("[data-submission]");if(!card)return;
 const decision=b.dataset.action==="approve"?"approved":"rejected";
 if(decision==="approved"&&!confirm("Have you checked the actual OPay transaction and confirmed the amount and reference? Approving will unlock this purchase."))return;
 b.disabled=true;const old=b.textContent;b.textContent="Saving…";
 try{await call({action:"review",submission_id:card.dataset.submission,decision,admin_note:card.querySelector("[data-note]")?.value||""});toast(decision==="approved"?"Payment approved. The content is unlocked for this buyer.":"Receipt rejected. Content remains locked.");await load();}
 catch(err){toast(err.message||"Could not review this receipt.");b.disabled=false;b.textContent=old;}
}
async function init(){
 if(ready||!window.StrimmerUser?.id)return;
 try{const {data,error}=await db.from("strimmer_admin_users").select("user_id").eq("user_id",window.StrimmerUser.id).maybeSingle();if(error||!data)return;ready=true;mount();await load();}
 catch(e){console.warn("OPay admin access check failed",e);}
}
window.addEventListener("strimmer:session",e=>{if(e.detail?.user)init();else{ready=false;$("strimmer-opay-admin-panel")?.remove();}});
if(window.StrimmerUser?.id)init();
