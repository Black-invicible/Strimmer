// Private admin inbox for member feedback.
const db=window.StrimmerSupabase;
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let admin=false;
function toast(m){window.showToast?.(m);}
async function init(){
 const panel=$("admin-analytics-panel");if(!panel||!window.StrimmerUser?.id)return;
 try{
  const {data,error}=await db.from("strimmer_admin_users").select("user_id").eq("user_id",window.StrimmerUser.id).maybeSingle();
  if(error||!data)return;admin=true;
  const tabs=panel.querySelector(".admin-analytics-tabs");
  if(!tabs||$("admin-feedback-tab"))return;
  const tab=document.createElement("button");tab.id="admin-feedback-tab";tab.dataset.adminTab="feedback";tab.textContent="Feedback";tabs.append(tab);
  const view=document.createElement("div");view.id="admin-feedback-view";view.className="hidden";view.innerHTML='<div class="admin-feedback-list" id="admin-feedback-list"><div class="payout-empty">Loading feedback…</div></div>';panel.append(view);
  const reportTab=document.createElement("button");reportTab.id="admin-reports-tab";reportTab.dataset.adminTab="reports";reportTab.textContent="Reports";tabs.append(reportTab);
  const reportView=document.createElement("div");reportView.id="admin-reports-view";reportView.className="hidden";reportView.innerHTML=\`<div class="admin-feedback-list" id="admin-reports-list"><div class="payout-empty">Loading reports…</div></div>\`;panel.append(reportView);
  reportTab.addEventListener("click",()=>{panel.querySelectorAll("[data-admin-tab]").forEach(x=>x.classList.toggle("active",x===reportTab));["admin-overview-view","admin-users-view","admin-feedback-view","admin-reports-view"].forEach(id=>$(id)?.classList.toggle("hidden",id!=="admin-reports-view"));loadReports();});

  tab.addEventListener("click",()=>{panel.querySelectorAll("[data-admin-tab]").forEach(x=>x.classList.toggle("active",x===tab));["admin-overview-view","admin-users-view","admin-feedback-view","admin-reports-view"].forEach(id=>$(id)?.classList.toggle("hidden",id!=="admin-feedback-view"));loadFeedback();});
  panel.querySelectorAll('[data-admin-tab="overview"],[data-admin-tab="users"]').forEach(b=>b.addEventListener("click",()=>{view.classList.add("hidden");$("admin-reports-view")?.classList.add("hidden");}));
 }catch(e){console.warn("Feedback admin unavailable",e);}
}
async function loadFeedback(){
 if(!admin)return;const host=$("admin-feedback-list");if(!host)return;
 host.innerHTML='<div class="payout-empty">Loading feedback…</div>';
 const {data,error}=await db.from("strimmer_feedback").select("id,user_id,category,message,page_path,status,created_at").order("created_at",{ascending:false}).limit(100);
 if(error){host.innerHTML='<div class="payout-empty">'+esc(error.message)+'</div>';return;}
 host.innerHTML=(data||[]).length?(data||[]).map(f=>'<article class="admin-feedback-item"><header><strong>'+esc(f.category.replace("_"," "))+'</strong><small>'+new Date(f.created_at).toLocaleString()+'</small></header><p>'+esc(f.message)+'</p><small>Page: '+esc(f.page_path||"Not recorded")+' · Member ID: '+esc(f.user_id)+'</small><div style="margin-top:10px"><select data-feedback-status="'+f.id+'"><option value="new" '+(f.status==="new"?"selected":"")+'>New</option><option value="reviewing" '+(f.status==="reviewing"?"selected":"")+'>Reviewing</option><option value="planned" '+(f.status==="planned"?"selected":"")+'>Planned</option><option value="resolved" '+(f.status==="resolved"?"selected":"")+'>Resolved</option><option value="closed" '+(f.status==="closed"?"selected":"")+'>Closed</option></select></div></article>').join(""):'<div class="payout-empty">No feedback received yet.</div>';
 host.querySelectorAll("[data-feedback-status]").forEach(sel=>sel.addEventListener("change",async()=>{
  const {error}=await db.from("strimmer_feedback").update({status:sel.value}).eq("id",sel.dataset.feedbackStatus);
  if(error)toast(error.message);else toast("Feedback status updated.");
 }));
}
window.addEventListener("strimmer:session",init);
document.addEventListener("DOMContentLoaded",init);
setTimeout(init,1200);

async function loadReports(){
 if(!admin)return;const host=$("admin-reports-list");if(!host)return;
 host.innerHTML='<div class="payout-empty">Loading reports…</div>';
 const {data,error}=await db.from("strimmer_user_reports").select("id,reporter_id,target_user_id,reason,details,created_at").order("created_at",{ascending:false}).limit(100);
 if(error){host.innerHTML='<div class="payout-empty">'+esc(error.message)+'</div>';return;}
 host.innerHTML=(data||[]).length?(data||[]).map(r=>'<article class="admin-feedback-item"><header><strong>Member report · '+esc(r.reason)+'</strong><small>'+new Date(r.created_at).toLocaleString()+'</small></header><p>'+esc(r.details||"No additional details provided.")+'</p><small>Reporter: '+esc(r.reporter_id)+' · Reported member: '+esc(r.target_user_id)+'</small></article>').join(""):'<div class="payout-empty">No member reports received.</div>';
}
