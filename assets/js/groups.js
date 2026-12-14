// Strimmer public groups and group conversations.
const db=window.StrimmerSupabase, $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>window.StrimmerUser?.id||null;
let groups=[],activeGroup=null,channel=null;
function needLogin(){if(!uid()){window.StrimmerHandleAccountClick?.();return true;}return false;}
function toast(m){window.showToast?.(m);}
async function loadGroups(){
 const host=$("groups-list");if(!host)return;
 if(!uid()){host.innerHTML='<p class="social-empty">Log in to discover and join groups.</p>';return;}
 host.innerHTML='<p class="social-empty">Loading groups…</p>';
 try{
  const [{data:g,error},{data:m,error:me}]=await Promise.all([
   db.from("strimmer_groups").select("id,name,description,created_by,created_at").eq("is_public",true).order("created_at",{ascending:false}).limit(100),
   db.from("strimmer_group_members").select("group_id,user_id,role").eq("user_id",uid())
  ]);
  if(error)throw error;if(me)throw me;
  const ids=(g||[]).map(x=>x.created_by);
  const {data:p,error:pe}=ids.length?await db.from("profiles").select("id,display_name,username").in("id",ids):{data:[],error:null};
  if(pe)throw pe;
  const creators=new Map((p||[]).map(x=>[x.id,x.display_name||x.username||"Member"]));
  const memberIds=new Set((m||[]).map(x=>x.group_id));
  const {data:allMembers,error:ae}=g?.length?await db.from("strimmer_group_members").select("group_id").in("group_id",g.map(x=>x.id)):{data:[],error:null};
  if(ae)throw ae;
  const counts=new Map();(allMembers||[]).forEach(x=>counts.set(x.group_id,(counts.get(x.group_id)||0)+1));
  groups=(g||[]).map(x=>({...x,creator_name:creators.get(x.created_by)||"Strimmer member",joined:memberIds.has(x.id),members:counts.get(x.id)||0}));
  host.innerHTML=groups.length?groups.map(g=>'<article class="group-card"><div class="group-mark">♧</div><div class="group-card-copy"><strong>'+esc(g.name)+'</strong><p>'+esc(g.description||"A Strimmer community group.")+'</p><small>'+g.members+' members · by '+esc(g.creator_name)+'</small></div><button class="btn '+(g.joined?'btn-outline':'btn-gold')+'" data-group-action="'+(g.joined?'open':'join')+'" data-group-id="'+g.id+'">'+(g.joined?'Open':'Join')+'</button></article>').join(""):'<p class="social-empty">No groups yet. Create the first community.</p>';
 }catch(e){host.innerHTML='<p class="social-empty">Could not load groups: '+esc(e.message)+'</p>';}
}
async function openGroup(id){
 const g=groups.find(x=>x.id===id);if(!g)return;
 if(!g.joined){toast("Join this group before opening its chat.");return;}
 activeGroup=g;
 $("group-chat-heading").textContent=g.name+" · "+g.members+" members";
 $("group-message-input").disabled=false;$("group-message-form").querySelector("button").disabled=false;
 await loadMessages();
 if(channel)db.removeChannel(channel);
 channel=db.channel("strimmer-group-"+id).on("postgres_changes",{event:"INSERT",schema:"public",table:"strimmer_group_messages",filter:"group_id=eq."+id},()=>loadMessages()).subscribe();
}
async function loadMessages(){
 if(!activeGroup)return;
 const host=$("group-chat-messages");host.innerHTML='<p class="social-empty">Loading conversation…</p>';
 try{
  const {data,error}=await db.from("strimmer_group_messages").select("id,group_id,sender_id,body,created_at").eq("group_id",activeGroup.id).order("created_at",{ascending:true}).limit(100);
  if(error)throw error;
  const ids=[...new Set((data||[]).map(x=>x.sender_id))];
  const {data:profiles,error:pe}=ids.length?await db.from("profiles").select("id,display_name,username").in("id",ids):{data:[],error:null};
  if(pe)throw pe;
  const names=new Map((profiles||[]).map(p=>[p.id,p.display_name||p.username||"Member"]));
  host.innerHTML=(data||[]).length?(data||[]).map(m=>'<article class="group-message '+(m.sender_id===uid()?'mine':'')+'"><div class="group-message-meta">'+esc(names.get(m.sender_id)||"Member")+'</div>'+esc(m.body)+'<time>'+new Date(m.created_at).toLocaleString()+'</time></article>').join(""):'<p class="social-empty">This group is ready. Start the conversation.</p>';
  host.scrollTop=host.scrollHeight;
 }catch(e){host.innerHTML='<p class="social-empty">Could not load group messages: '+esc(e.message)+'</p>';}
}
$("groups-list")?.addEventListener("click",async e=>{
 const b=e.target.closest("[data-group-action]");if(!b)return;if(needLogin())return;
 const g=groups.find(x=>x.id===b.dataset.groupId);if(!g)return;
 try{
  if(b.dataset.groupAction==="join"){
   const {error}=await db.from("strimmer_group_members").insert({group_id:g.id,user_id:uid(),role:"member"});if(error)throw error;
   toast("You joined "+g.name+".");await loadGroups();await openGroup(g.id);
  }else await openGroup(g.id);
 }catch(err){toast(err.message||"Could not join this group.");}
});
$("group-create-open")?.addEventListener("click",()=>{if(!needLogin())$("group-create-modal").showModal();});
$("group-create-form")?.addEventListener("submit",async e=>{
 e.preventDefault();if(needLogin())return;
 const btn=e.currentTarget.querySelector('button[type="submit"]');btn.disabled=true;
 try{
  const name=$("group-name").value.trim(),description=$("group-description").value.trim();
  const {data:g,error}=await db.from("strimmer_groups").insert({name,description,created_by:uid(),is_public:true}).select().single();
  if(error)throw error;
  const {error:me}=await db.from("strimmer_group_members").insert({group_id:g.id,user_id:uid(),role:"owner"});if(me)throw me;
  $("group-create-modal").close();e.currentTarget.reset();toast("Your group has been created.");await loadGroups();await openGroup(g.id);
 }catch(err){toast(err.message||"Could not create the group.");}
 finally{btn.disabled=false;}
});
$("group-message-form")?.addEventListener("submit",async e=>{
 e.preventDefault();if(!activeGroup||needLogin())return;
 const input=$("group-message-input"),body=input.value.trim();if(!body)return;
 const btn=e.currentTarget.querySelector("button");btn.disabled=true;
 try{const {error}=await db.from("strimmer_group_messages").insert({group_id:activeGroup.id,sender_id:uid(),body});if(error)throw error;input.value="";await loadMessages();}
 catch(err){toast(err.message||"Message could not be sent.");}
 finally{btn.disabled=false;}
});
$("groups-refresh")?.addEventListener("click",loadGroups);
document.querySelectorAll('[data-close-dialog="group-create-modal"]').forEach(b=>b.addEventListener("click",()=>$("group-create-modal").close()));
window.addEventListener("strimmer:session",()=>loadGroups());
document.querySelectorAll('[data-view="groups"]').forEach(b=>b.addEventListener("click",loadGroups));
loadGroups();
