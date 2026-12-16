// Strimmer public member directory and profile discovery.
import { getProfileById } from "../../src/features/identity/identity-service.js";
const db=window.StrimmerSupabase;
const byId=id=>document.getElementById(id);
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initials=s=>(String(s||"S").trim().split(/\s+/).slice(0,2).map(v=>v[0]).join("")||"S").toUpperCase();
const memberId=()=>window.StrimmerUser?.id||null;
let members=[],page=0,loading=false,hasMore=true,searchTimer=null;
const PAGE_SIZE=24;
const onlineNow=id=>window.StrimmerOnlineUsers?.has(id)||false;
window.addEventListener("strimmer:presence",()=>renderPeople());
function avatar(p,cls="people-avatar"){const attrs=' data-profile-open="'+safe(p.id)+'" role="button" tabindex="0" aria-label="Open '+safe(p.display_name||p.username||"member")+' profile"';return p.avatar_url?'<span class="'+cls+'"'+attrs+'><img src="'+safe(p.avatar_url)+'" alt=""></span>':'<span class="'+cls+'"'+attrs+'>'+safe(initials(p.display_name||p.username))+'</span>';}
function loginRequired(){if(!memberId()){window.StrimmerHandleAccountClick?.();return true;}return false;}
async function loadPeople(reset=true){
 if(loading)return;loading=true;
 const host=byId("people-directory"),more=byId("people-load-more");
 if(reset){page=0;hasMore=true;members=[];host.innerHTML='<p class="social-empty">Finding Strimmer members…</p>';}
 const term=byId("people-search").value.trim();
 try{
  let q=db.from("profiles").select("id,username,display_name,avatar_url,bio,created_at").order("created_at",{ascending:false}).range(page*PAGE_SIZE,page*PAGE_SIZE+PAGE_SIZE-1);
  if(term)q=q.or("display_name.ilike.%"+term.replace(/[%_,]/g," ")+"%,username.ilike.%"+term.replace(/[%_,]/g," ")+"%,bio.ilike.%"+term.replace(/[%_,]/g," ")+"%");
  const {data,error}=await q;if(error)throw error;
  hasMore=(data||[]).length===PAGE_SIZE;
  const blocked=memberId()?await db.from("strimmer_user_blocks").select("blocked_id").eq("blocker_id",memberId()):{data:[],error:null};
  if(blocked.error)throw blocked.error;
  const blockedIds=new Set((blocked.data||[]).map(x=>x.blocked_id));
  const visible=(data||[]).filter(p=>p.id===memberId()||!blockedIds.has(p.id));
  const ids=visible.map(p=>p.id);
  const [{data:follows,error:fe},{data:mine,error:me}] = await Promise.all([
   ids.length?db.from("creator_follows").select("creator_id").in("creator_id",ids):Promise.resolve({data:[],error:null}),
   memberId()&&ids.length?db.from("creator_follows").select("creator_id").eq("follower_id",memberId()).in("creator_id",ids):Promise.resolve({data:[],error:null})
  ]);
  if(fe)throw fe;if(me)throw me;
  const counts=new Map();(follows||[]).forEach(f=>counts.set(f.creator_id,(counts.get(f.creator_id)||0)+1));
  const followed=new Set((mine||[]).map(x=>x.creator_id));
  const next=visible.map(p=>({...p,followers:counts.get(p.id)||0,following:followed.has(p.id)}));
  members=reset?next:members.concat(next);
  if(byId("people-sort").value==="name")members.sort((a,b)=>(a.display_name||a.username||"").localeCompare(b.display_name||b.username||""));
  if(byId("people-sort").value==="followers")members.sort((a,b)=>b.followers-a.followers);
  renderPeople();more.classList.toggle("hidden",!hasMore);
 }catch(error){host.innerHTML='<p class="social-empty">Could not load members. '+safe(error.message)+'</p>';more.classList.add("hidden");}
 finally{loading=false;}
}
function renderPeople(){
 const host=byId("people-directory");
 if(!members.length){host.innerHTML='<p class="social-empty">No members found. Try another search.</p>';return;}
 host.innerHTML=members.map(p=>'<article class="people-card" data-member-card="'+p.id+'">'+avatar(p)+'<div class="people-card-copy"><strong data-profile-open="'+safe(p.id)+'" role="link" tabindex="0">'+safe(p.display_name||p.username||"Strimmer member")+' '+(window.StrimmerIdentityBadge?.(p.id)||"")+'</strong><span>@'+safe(p.username||"member")+'</span><p>'+safe(p.bio||"Creator and member of the Strimmer community.")+'</p><small><i class="presence-dot '+(onlineNow(p.id)?"online":"offline")+'"></i>'+(onlineNow(p.id)?"Online":"Offline")+' · '+p.followers+' follower'+(p.followers===1?"":"s")+'</small></div><div class="people-card-actions"><button type="button" class="btn btn-outline" data-profile="'+p.id+'">View profile</button>'+(memberId()&&p.id!==memberId()?'<button type="button" class="btn btn-gold" data-quick-message="'+p.id+'">Message</button>':"")+'</div></article>').join("");
}
window.StrimmerOpenMemberProfile = id => { if(id) showProfile(id); };
async function showProfile(id){
 const host=byId("people-profile-content");host.innerHTML='<p class="social-empty">Loading profile…</p>';byId("people-profile-modal").showModal();
 try{
  const [{data:p,error},{data:creations,error:ce},{data:posts,error:pe},{count:followers,error:fe},{count:following,error:foe}] = await Promise.all([
   getProfileById(id).then(data=>({data,error:null})),
   db.from("creations").select("id,title,category,description,price,created_at").eq("creator_id",id).eq("status","published").order("created_at",{ascending:false}).limit(12),
   db.from("social_posts").select("id,body,created_at").eq("author_id",id).eq("visibility","public").order("created_at",{ascending:false}).limit(8),
   db.from("creator_follows").select("follower_id",{count:"exact",head:true}).eq("creator_id",id),
   db.from("creator_follows").select("creator_id",{count:"exact",head:true}).eq("follower_id",id)
  ]);
  if(error)throw error;if(ce)throw ce;if(pe)throw pe;if(fe)throw fe;if(foe)throw foe;
  const mine=memberId(),isFollowing=mine&&mine!==id?(await db.from("creator_follows").select("creator_id").eq("follower_id",mine).eq("creator_id",id).maybeSingle()).data: null;
  const c=creations||[],s=posts||[];
  host.innerHTML='<div class="people-profile-hero">'+avatar(p,"people-profile-avatar")+'<span class="eyebrow">STRIMMER MEMBER</span><h2>'+safe(p.display_name||p.username||"Member")+' '+(window.StrimmerIdentityBadge?.(p.id)||"")+'</h2><p class="people-profile-username">@'+safe(p.username||"member")+'</p><p class="people-profile-bio">'+safe(p.bio||"This member has not added a bio yet.")+'</p><div class="people-profile-stats"><span><strong>'+Number(followers??0)+'</strong> Followers</span><span><strong>'+Number(following??0)+'</strong> Following</span><span><strong>'+c.length+'</strong> Creations</span></div><div class="people-profile-actions">'+(mine&&mine!==id?'<button class="btn btn-gold" id="profile-follow-action" data-following="'+(!!isFollowing)+'">'+(isFollowing?"Following · Unfollow":"＋ Follow")+'</button><button class="btn btn-outline" id="profile-message-action">Message</button><button class="btn btn-outline" id="profile-block-action">Block</button><button class="btn btn-outline" id="profile-report-action">Report</button>':"")+'</div></div><div class="people-profile-content"><h3>Published creations</h3>'+(c.length?'<div class="people-profile-creations">'+c.map(x=>'<article><strong>'+safe(x.title)+'</strong><span>'+safe(x.category)+' · '+(Number(x.price)===0?"Free":"₦"+Number(x.price).toLocaleString("en-NG"))+'</span><p>'+safe(x.description||"")+'</p></article>').join("")+'</div>':'<p class="social-empty">No published creations yet.</p>')+'<h3>Recent public posts</h3>'+(s.length?s.map(x=>'<article class="people-profile-post">'+safe(x.body||"")+'<time>'+new Date(x.created_at).toLocaleDateString()+'</time></article>').join(""):'<p class="social-empty">No public posts yet.</p>')+'</div>';
  byId("profile-follow-action")?.addEventListener("click",async e=>{
   if(loginRequired())return;const followingNow=e.currentTarget.dataset.following==="true";
   const r=followingNow?await db.from("creator_follows").delete().eq("follower_id",mine).eq("creator_id",id):await db.from("creator_follows").insert({follower_id:mine,creator_id:id});
   if(r.error){window.showToast?.(r.error.message);return;}
   e.currentTarget.dataset.following=String(!followingNow);e.currentTarget.textContent=followingNow?"＋ Follow":"Following · Unfollow";
   window.showToast?.(followingNow?"You unfollowed this member.":"You are now following this member.");loadPeople(true);

  });
  byId("profile-message-action")?.addEventListener("click",async()=>{try{await window.StrimmerStartConversationWithProfile(p);byId("people-profile-modal").close();}catch(e){window.showToast?.(e.message||"Could not open chat.");}});
  byId("profile-block-action")?.addEventListener("click",async()=>{
   if(loginRequired())return;
   if(!confirm("Block this member? They will be hidden from your People directory."))return;
   const {error}=await db.from("strimmer_user_blocks").insert({blocker_id:mine,blocked_id:id});
   if(error){window.showToast?.(error.message);return;}
   byId("people-profile-modal").close();window.showToast?.("Member blocked.");loadPeople(true);
  });
  byId("profile-report-action")?.addEventListener("click",async()=>{
   if(loginRequired())return;
   const details=prompt("Tell us why you are reporting this member. Please include only relevant details:");
   if(details===null)return;
   const {error}=await db.from("strimmer_user_reports").insert({reporter_id:mine,target_user_id:id,reason:"other",details:details.slice(0,1500)});
   if(error){window.showToast?.(error.message);return;}
   window.showToast?.("Report sent to the Strimmer team. Thank you.");
  });
 }catch(error){host.innerHTML='<p class="social-empty">Could not open this profile. '+safe(error.message)+'</p>';}
}
document.addEventListener("click",e=>{const target=e.target.closest("[data-profile-open]");if(!target)return;e.preventDefault();e.stopPropagation();showProfile(target.dataset.profileOpen);},true);
document.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-profile-open]")){e.preventDefault();e.stopPropagation();showProfile(e.target.dataset.profileOpen);}},true);
byId("people-directory").addEventListener("click",async e=>{
 const profile=e.target.closest("[data-profile]"),message=e.target.closest("[data-quick-message]");
 if(profile){showProfile(profile.dataset.profile);return;}
 if(message){if(loginRequired())return;const p=members.find(x=>x.id===message.dataset.quickMessage);if(!p)return;try{await window.StrimmerStartConversationWithProfile(p);}catch(error){window.showToast?.(error.message||"Could not open chat.");}}
});
byId("people-search").addEventListener("input",()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>loadPeople(true),250);});
byId("people-sort").addEventListener("change",()=>loadPeople(true));
byId("people-load-more").addEventListener("click",()=>{page++;loadPeople(false);});
byId("people-profile-close").addEventListener("click",()=>byId("people-profile-modal").close());
window.addEventListener("strimmer:session",()=>loadPeople(true));
window.addEventListener("strimmer:profile-updated",()=>loadPeople(true));
window.addEventListener("strimmer:creations-changed",()=>loadPeople(true));
document.querySelectorAll('[data-view="people"]').forEach(b=>b.addEventListener("click",()=>loadPeople(true)));
loadPeople(true);

async function showBlockedMembers(){
 if(loginRequired())return;
 const modal=byId("blocked-members-modal"),host=byId("blocked-members-list");
 modal.showModal();host.innerHTML='<p class="social-empty">Loading blocked members…</p>';
 const {data:rows,error}=await db.from("strimmer_user_blocks").select("blocked_id").eq("blocker_id",memberId());
 if(error){host.innerHTML='<p class="social-empty">'+safe(error.message)+'</p>';return;}
 const ids=(rows||[]).map(x=>x.blocked_id);
 if(!ids.length){host.innerHTML='<p class="social-empty">You have not blocked anyone.</p>';return;}
 const {data:profiles,error:pe}=await db.from("profiles").select("id,display_name,username").in("id",ids);
 if(pe){host.innerHTML='<p class="social-empty">'+safe(pe.message)+'</p>';return;}
 host.innerHTML=(profiles||[]).map(p=>'<article class="group-card"><div class="group-card-copy"><strong>'+safe(p.display_name||p.username||"Member")+'</strong><small>@'+safe(p.username||"member")+'</small></div><button class="btn btn-outline" data-unblock="'+p.id+'">Unblock</button></article>').join("");
}
byId("blocked-members-btn")?.addEventListener("click",showBlockedMembers);
byId("blocked-members-close")?.addEventListener("click",()=>byId("blocked-members-modal").close());
byId("blocked-members-list")?.addEventListener("click",async e=>{
 const b=e.target.closest("[data-unblock]");if(!b)return;
 const {error}=await db.from("strimmer_user_blocks").delete().eq("blocker_id",memberId()).eq("blocked_id",b.dataset.unblock);
 if(error){window.showToast?.(error.message);return;}
 window.showToast?.("Member unblocked.");showBlockedMembers();loadPeople(true);
});
