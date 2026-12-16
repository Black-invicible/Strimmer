const db=window.StrimmerSupabase;
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toast=m=>window.showToast?window.showToast(m):alert(m);
const user=()=>window.StrimmerUser;
const initials=n=>(String(n||"S").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("")||"S").toUpperCase();
const remaining=expiry=>Math.max(0,new Date(expiry).getTime()-Date.now());
const timeLeft=expiry=>{const ms=remaining(expiry),h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000);return h+"h "+m+"m left";};
let statusRows=[];
async function loadStatuses(){
 const hosts=[$("status-list"),$("messages-status-list")].filter(Boolean);if(!hosts.length)return;
 if(!user()?.id){hosts.forEach(host=>host.innerHTML='<p class="social-empty">Log in to view and post statuses.</p>');return;}
 try{
  const {data,error}=await db.from("strimmer_statuses").select("id,user_id,media_path,media_type,caption,created_at,expires_at").gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(150);
  if(error)throw error;
  statusRows=data||[];
  if(!statusRows.length){hosts.forEach(host=>host.innerHTML='<p class="social-empty">No active statuses yet. Share the first moment.</p>');return;}
  const ids=[...new Set(statusRows.map(s=>s.user_id))];
  const {data:profiles,error:profileError}=await db.from("profiles").select("id,username,display_name,avatar_url").in("id",ids);
  if(profileError)throw profileError;
  const people=new Map((profiles||[]).map(p=>[p.id,p]));
  const grouped=new Map();
  statusRows.forEach(s=>{if(!grouped.has(s.user_id))grouped.set(s.user_id,[]);grouped.get(s.user_id).push(s);});
  const markup=[...grouped.entries()].map(([uid,items])=>{
   const p=people.get(uid)||{},name=p.display_name||p.username||"Strimmer member";
   return '<button type="button" class="status-person" data-status-user="'+esc(uid)+'"><span class="status-ring">'+(p.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="">':'<span>'+esc(initials(name))+'</span>')+'</span><strong data-profile-open="'+esc(uid)+'" role="link" tabindex="0">'+esc(uid===user().id?"Your status":name)+'</strong><small>'+items.length+' update'+(items.length===1?"":"s")+'</small></button>';
  }).join("");
  hosts.forEach(host=>{host.innerHTML=markup;host.querySelectorAll("[data-status-user]").forEach(b=>b.addEventListener("click",()=>openStatus(b.dataset.statusUser,people)));});
 }catch(error){hosts.forEach(host=>host.innerHTML='<p class="social-empty">Could not load statuses: '+esc(error.message)+'</p>');}
}
async function openStatus(uid,people){
 const list=statusRows.filter(s=>s.user_id===uid&&remaining(s.expires_at)>0);
 if(!list.length){await loadStatuses();return;}
 const p=people.get(uid)||{},name=p.display_name||p.username||"Strimmer member";
 const content=$("status-viewer-content");
 const render=async index=>{
  const s=list[index];if(!s||remaining(s.expires_at)<=0){$("status-viewer").close();await loadStatuses();return;}
  const {data,error}=await db.storage.from("strimmer-statuses").createSignedUrl(s.media_path,Math.max(1,Math.min(1800,Math.floor(remaining(s.expires_at)/1000))));
  if(error)throw error;
  const media=s.media_type==="video"?'<video src="'+esc(data.signedUrl)+'" controls autoplay playsinline></video>':'<img src="'+esc(data.signedUrl)+'" alt="Status from '+esc(name)+'">';
  content.innerHTML='<div class="status-viewer-meta"><strong data-profile-open="'+esc(uid)+'" role="link" tabindex="0">'+esc(name)+'</strong><span>'+esc(timeLeft(s.expires_at))+'</span></div>'+media+(s.caption?'<p class="status-viewer-caption">'+esc(s.caption)+'</p>':'')+'<div class="status-viewer-meta"><span>'+new Date(s.created_at).toLocaleString()+'</span><span>'+(index+1)+' / '+list.length+'</span></div>'+(index+1<list.length?'<button type="button" class="btn btn-outline" id="status-next">Next status →</button>':"")+(uid===user().id?'<button type="button" class="btn btn-outline" id="status-delete" data-status-id="'+esc(s.id)+'">Delete my status</button>':"");
  const next=$("status-next");if(next)next.addEventListener("click",()=>render(index+1).catch(e=>toast(e.message)));
  const del=$("status-delete");if(del)del.addEventListener("click",async()=>{try{const {error:removeError}=await db.storage.from("strimmer-statuses").remove([s.media_path]);if(removeError)throw removeError;const {error:rowError}=await db.from("strimmer_statuses").delete().eq("id",s.id).eq("user_id",user().id);if(rowError)throw rowError;$("status-viewer").close();await loadStatuses();toast("Status deleted.");}catch(e){toast(e.message||"Could not delete status.");}});
 };
 try{await render(0);$("status-viewer").showModal();}catch(error){toast(error.message||"Could not open this status.");}
}
$("status-viewer-close")?.addEventListener("click",()=>$("status-viewer").close());
$("status-viewer")?.addEventListener("click",e=>{if(e.target===$("status-viewer"))$("status-viewer").close();});
$("status-file")?.addEventListener("change",async e=>{
 const file=e.target.files?.[0];if(!file)return;
 if(!user()?.id){toast("Log in before posting a status.");e.target.value="";return;}
 const isImage=file.type.startsWith("image/"),isVideo=file.type.startsWith("video/");
 if(!isImage&&!isVideo){toast("Choose an image or video file.");e.target.value="";return;}
 if(file.size>50*1024*1024){toast("Status files must be 50 MB or smaller.");e.target.value="";return;}
 const input=e.target,caption=$("status-caption").value.trim();input.disabled=true;
 try{
  const uid=user().id,ext=(file.name.split(".").pop()|| (isImage?"jpg":"mp4")).toLowerCase().replace(/[^a-z0-9]/g,"");
  const path=uid+"/"+crypto.randomUUID()+"."+ext;
  const {error:uploadError}=await db.storage.from("strimmer-statuses").upload(path,file,{contentType:file.type,upsert:false});
  if(uploadError)throw new Error("Status upload failed: "+uploadError.message);
  const {error}=await db.from("strimmer_statuses").insert({user_id:uid,media_path:path,media_type:isVideo?"video":"image",caption});
  if(error){await db.storage.from("strimmer-statuses").remove([path]);throw new Error("Status could not be published: "+error.message);}
  $("status-caption").value="";toast("Your status is live. It expires in 15 hours.");await loadStatuses();
 }catch(error){toast(error.message||"Could not upload status.");}
 finally{input.disabled=false;input.value="";}
});
window.addEventListener("strimmer:session",loadStatuses);
loadStatuses();
setInterval(()=>{if(statusRows.some(s=>remaining(s.expires_at)<=0))loadStatuses();},60000);
