const supabase=window.StrimmerSupabase;
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=v=>v?new Date(v).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"}):"Never";
let page=1,users=[],hasMore=false;
async function invoke(action,args={}){
 const {data:{session}}=await supabase.auth.getSession();
 if(!session?.access_token)throw new Error("Sign in to your administrator account.");
 const {data,error}=await supabase.functions.invoke("strimmer-admin-analytics",{body:{action,...args}});
 if(error)throw error;
 if(data?.error)throw new Error(data.error);
 return data;
}
function metric(label,value,detail){return '<article class="admin-metric"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(detail)+'</small></article>';}
async function loadOverview(){
 const data=await invoke("overview");
 const u=data.users,a=data.activity;
 $("admin-metric-grid").innerHTML=[
  metric("Total accounts",u.total,"Registered Strimmer users"),
  metric("Active · 24 hours",u.active_24h,"Users who signed in"),
  metric("Active · 7 days",u.active_7d,"Users who signed in"),
  metric("Active · 30 days",u.active_30d,"Users who signed in"),
  metric("New signups · 24 hours",u.signups_24h,"New registrations"),
  metric("New signups · 7 days",u.signups_7d,"New registrations"),
  metric("New signups · 30 days",u.signups_30d,"New registrations"),
  metric("Verified accounts",u.confirmed,"Email confirmed")
 ].join("");
 $("admin-activity-summary").innerHTML='<div><strong>'+esc(a.page_views_24h)+'</strong><span>Views · 24h</span></div><div><strong>'+esc(a.page_views_7d)+'</strong><span>Views · 7d</span></div><div><strong>'+esc(a.page_views_30d)+'</strong><span>Views · 30d</span></div>';
 const max=Math.max(1,...a.daily.map(x=>x.visits));
 $("admin-daily-activity").innerHTML=a.daily.map(x=>'<div class="admin-day"><span>'+esc(x.date.slice(5))+'</span><div><i style="width:'+Math.round(x.visits/max*100)+'%"></i></div><b>'+x.visits+'</b><small>+'+x.signups+' signups</small></div>').join("");
}
function renderUsers(){
 const term=$("admin-user-search").value.trim().toLowerCase();
 const filtered=users.filter(u=>[u.email,u.profile?.display_name,u.profile?.username].some(x=>String(x||"").toLowerCase().includes(term)));
 $("admin-user-count").textContent=filtered.length+" shown · 50 per page";
 $("admin-users-page").textContent="Page "+page;
 $("admin-users-prev").disabled=page<=1;
 $("admin-users-next").disabled=!hasMore;
 $("admin-user-rows").innerHTML=filtered.length?filtered.map(u=>{
  const name=u.profile?.display_name||u.profile?.username||"New Strimmer user";
  const avatar=u.profile?.avatar_url?'<img src="'+esc(u.profile.avatar_url)+'" alt="">':'<span>'+esc(name.slice(0,1).toUpperCase())+'</span>';
  const suspended=u.banned_until&&new Date(u.banned_until)>new Date();
  return '<tr><td><div class="admin-user-identity">'+avatar+'<div><strong data-profile-open="'+u.id+'" role="link" tabindex="0">'+esc(name)+'</strong><small>@'+esc(u.profile?.username||"not set")+(suspended?' · SUSPENDED':'')+'</small></div></div></td><td>'+esc(u.email||"—")+'</td><td>'+esc(date(u.created_at))+'</td><td>'+esc(date(u.last_sign_in_at))+'</td><td><span class="admin-verify '+(u.email_confirmed_at?"verified":"pending")+'">'+(u.email_confirmed_at?"Verified":"Pending")+'</span></td><td><button type="button" class="admin-account-action" data-account-action="'+(suspended?"unsuspend":"suspend")+'" data-user-id="'+esc(u.id)+'">'+(suspended?"Restore account":"Suspend") +'</button></td></tr>';
 }).join(""):'<tr><td colspan="6">No users match this search on this page.</td></tr>';
}
async function loadUsers(nextPage=1){
 $("admin-user-rows").innerHTML='<tr><td colspan="6">Loading users…</td></tr>';
 const data=await invoke("users",{page:nextPage});
 page=data.page;users=data.users||[];hasMore=data.hasMore;renderUsers();
}

async function loadReviewQueue(){
 const host=$("admin-review-queue");if(!host)return;
 try{
  const data=await invoke("review-list"),items=data.creations||[];
  host.innerHTML=items.length?items.map(item=>'<article class="admin-review-card">'+(item.cover_url?'<img src="'+esc(item.cover_url)+'" alt="">':'<div class="admin-review-no-cover">No cover</div>')+'<div class="admin-review-copy"><strong>'+esc(item.title)+'</strong><span>'+esc(item.profiles?.display_name||item.profiles?.username||"Creator")+' · '+esc(item.category)+'</span><p>'+esc(item.description||"No description")+'</p><small>'+esc(item.file_name||"No content file attached")+'</small><div class="admin-review-actions"><button data-review="approved" data-creation-id="'+esc(item.id)+'">Approve & publish</button><button data-review="changes_requested" data-creation-id="'+esc(item.id)+'">Request changes</button><button data-review="rejected" data-creation-id="'+esc(item.id)+'">Reject</button></div></div></article>').join(""):'<div class="payout-empty">No creations are waiting for review.</div>';
 }catch(e){host.innerHTML='<div class="payout-empty">'+esc(e.message||"Could not load review queue.")+'</div>';}
}
$("admin-user-rows")?.addEventListener("click",async e=>{
 const b=e.target.closest("[data-account-action]");if(!b)return;
 const action=b.dataset.accountAction;
 if(!confirm(action==="suspend"?"Suspend this account? The user will be blocked from signing in until you restore access.":"Restore this account's access?"))return;
 b.disabled=true;
 try{await invoke(action,{user_id:b.dataset.userId});await loadUsers(page);window.showToast?.(action==="suspend"?"Account suspended.":"Account restored.");}
 catch(err){window.showToast?.(err.message||"Account action failed.");b.disabled=false;}
});
$("admin-review-queue")?.addEventListener("click",async e=>{
 const b=e.target.closest("[data-review]");if(!b)return;
 b.disabled=true;
 try{await invoke("review",{creation_id:b.dataset.creationId,decision:b.dataset.review});await loadReviewQueue();await loadOverview();window.dispatchEvent(new Event("strimmer:marketplace-refresh"));window.showToast?.(b.dataset.review==="approved"?"Creation approved and published.":"Review decision saved.");}
 catch(err){window.showToast?.(err.message||"Could not update this review.");b.disabled=false;}
});

async function refresh(){
 $("admin-metric-grid").innerHTML='<div class="payout-empty">Refreshing analytics…</div>';
 try{await loadOverview();await loadReviewQueue();if(!$("admin-users-view").classList.contains("hidden"))await loadUsers(page);}
 catch(e){$("admin-metric-grid").innerHTML='<div class="payout-empty">'+esc(e.message||"Could not load analytics.")+'</div>';}
}
async function authorize(){
 const panel=$("admin-analytics-panel");
 if(!panel||!window.StrimmerUser)return;
 try{await loadOverview();await loadReviewQueue();panel.classList.remove("hidden");}
 catch(e){panel.classList.add("hidden");}
}
$("admin-analytics-refresh")?.addEventListener("click",refresh);
$("admin-user-search")?.addEventListener("input",renderUsers);
$("admin-users-prev")?.addEventListener("click",()=>loadUsers(page-1).catch(e=>window.showToast?.(e.message)));
$("admin-users-next")?.addEventListener("click",()=>loadUsers(page+1).catch(e=>window.showToast?.(e.message)));
document.querySelectorAll("[data-admin-tab]").forEach(button=>button.addEventListener("click",async()=>{
 document.querySelectorAll("[data-admin-tab]").forEach(b=>b.classList.toggle("active",b===button));
 const usersTab=button.dataset.adminTab==="users";
 $("admin-overview-view").classList.toggle("hidden",usersTab);
 $("admin-users-view").classList.toggle("hidden",!usersTab);
 if(usersTab)try{await loadUsers(1);}catch(e){$("admin-user-rows").innerHTML='<tr><td colspan="6">'+esc(e.message)+'</td></tr>';}
}));
window.addEventListener("strimmer:session",e=>{if(e.detail?.user)authorize();else $("admin-analytics-panel")?.classList.add("hidden");});
if(window.StrimmerUser)authorize();

// Privacy-conscious usage counters: no message contents, passwords, IPs or payment details are collected.
async function track(event_name,metadata={}){
 try{
  const user=window.StrimmerUser;
  await supabase.from("strimmer_analytics_events").insert({user_id:user?.id||null,event_name,page_path:location.pathname,metadata});
 }catch(e){console.debug("Analytics event skipped",e);}
}
track("page_view");
track("app_open");
window.addEventListener("strimmer:session",e=>{if(e.detail?.user)track("sign_in");});
document.querySelectorAll("[data-view]").forEach(el=>el.addEventListener("click",()=>track(({ "home-feed":"feed_view","discover":"explore_view","messages":"messages_view","creator-studio":"creator_studio_view","profile":"profile_view"})[el.dataset.view]||"page_view")));
$("search-input")?.addEventListener("change",()=>track("search"));
$("publish-btn")?.addEventListener("click",()=>track("publish_click"));
$("hero-publish")?.addEventListener("click",()=>track("publish_click"));
window.addEventListener("strimmer:published",()=>track("publish_click"));
