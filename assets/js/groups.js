// Strimmer public groups and group conversations.
const database=()=>window.StrimmerSupabase, $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>window.StrimmerUser?.id||null;
let groups=[],activeGroup=null,channel=null,activeGroupReactionMessage=null,groupTypingTimer=null,groupTypingLastSent=0,groupTypingHideTimer=null,activeGroupReplyTo=null;
function needLogin(){if(!uid()){window.StrimmerHandleAccountClick?.();return true;}return false;}
function toast(m){window.showToast?.(m);}

function groupOutboxNode(){let n=$("group-outbox-status");if(!n){n=document.createElement("small");n.id="group-outbox-status";n.className="chat-outbox-status";$("group-message-form").insertAdjacentElement("afterend",n);}return n;}
function updateGroupOutboxStatus(){const n=groupOutboxNode(),count=window.StrimmerOutbox?.pending("group",activeGroup?.id||"").length||0;n.textContent=!navigator.onLine?"Offline · new group text messages will be queued":count?count+" message"+(count===1?"":"s")+" waiting to send":"Online · group messages synced";n.classList.toggle("is-offline",!navigator.onLine);n.classList.toggle("has-queued",count>0);}
async function sendGroupMessage(payload,groupId=activeGroup?.id){
 const ready={...payload,client_message_id:payload.client_message_id||crypto.randomUUID()};
 if(!navigator.onLine){await window.StrimmerOutbox.enqueue("group",groupId,ready);updateGroupOutboxStatus();return "queued";}
 try{const {error}=await database().from("strimmer_group_messages").upsert(ready,{onConflict:"client_message_id",ignoreDuplicates:true});if(error)throw error;updateGroupOutboxStatus();return "sent";}
 catch(error){if(window.StrimmerOutbox?.isTransient(error)){await window.StrimmerOutbox.enqueue("group",groupId,ready);updateGroupOutboxStatus();return "queued";}throw error;}
}
window.StrimmerOutbox?.register("group",async item=>{const {error}=await database().from("strimmer_group_messages").upsert(item.payload,{onConflict:"client_message_id",ignoreDuplicates:true});if(error)throw error;});
window.addEventListener("strimmer:outbox-updated",()=>{updateGroupOutboxStatus();if(activeGroup)loadMessages();});
window.addEventListener("online",()=>{window.StrimmerOutbox?.flush("group");updateGroupOutboxStatus();});
window.addEventListener("offline",updateGroupOutboxStatus);



const CHAT_MEDIA_BUCKET="strimmer-chat-media",CHAT_MEDIA_MAX=25*1024*1024;
function chatMediaMime(file){if(file.type)return file.type;const ext=(file.name.split(".").pop()||"").toLowerCase();return ({jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",gif:"image/gif",mp4:"video/mp4",webm:"video/webm",mov:"video/quicktime",pdf:"application/pdf",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",ppt:"application/vnd.ms-powerpoint",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",txt:"text/plain",rtf:"text/rtf",csv:"text/csv",xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})[ext]||"";}
async function uploadChatMedia(client,file,path,statusId){
 const mime=chatMediaMime(file),allowed=["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","video/quicktime","application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.ms-powerpoint","application/vnd.openxmlformats-officedocument.presentationml.presentation","text/plain","text/rtf","application/rtf","text/csv","application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];
 if(!allowed.includes(mime))throw Error("File type not supported. Choose an image, video, PDF, Word, PowerPoint, Excel, CSV or text file.");
 if(file.size>CHAT_MEDIA_MAX)throw Error("This file is too large. The maximum size is 25 MB.");
 if(!file.size)throw Error("This file is empty.");
 const {data:{session},error:sessionError}=await client.auth.getSession();if(sessionError||!session?.access_token)throw Error("Your session expired. Sign in again.");
 const safeName=file.name.replace(/[\\/]/g,"_").replace(/[^a-zA-Z0-9._ -]/g,"_").slice(0,100)||"attachment";
 const fullPath=path+"/"+crypto.randomUUID()+"-"+safeName;
 const url=client.supabaseUrl+"/storage/v1/object/"+CHAT_MEDIA_BUCKET+"/"+fullPath.split("/").map(encodeURIComponent).join("/");
 await new Promise((resolve,reject)=>{const xhr=new XMLHttpRequest();xhr.open("POST",url);xhr.setRequestHeader("Authorization","Bearer "+session.access_token);xhr.setRequestHeader("apikey",client.supabaseKey);xhr.setRequestHeader("Content-Type",mime);xhr.setRequestHeader("x-upsert","false");xhr.upload.onprogress=e=>{const n=document.getElementById(statusId);if(n&&e.lengthComputable)n.textContent="Uploading "+safeName+" · "+Math.round(e.loaded/e.total*100)+"%";};xhr.onload=()=>{if(xhr.status>=200&&xhr.status<300)resolve();else{let msg="Storage upload failed ("+xhr.status+").";try{msg=JSON.parse(xhr.responseText).message||JSON.parse(xhr.responseText).error||msg;}catch{}reject(new Error(msg));}};xhr.onerror=()=>reject(new Error("Network error while uploading. Check your connection and try again."));xhr.onabort=()=>reject(new Error("Upload cancelled."));xhr.send(file);});
 return {path:fullPath,mime,name:safeName,type:mime.startsWith("image/")?"image":mime.startsWith("video/")?"video":"file"};
}
async function chatMediaMarkup(client,message){
 if(!message.attachment_path)return "";
 const {data,error}=await client.storage.from(CHAT_MEDIA_BUCKET).createSignedUrl(message.attachment_path,3600);
 if(error||!data?.signedUrl)return '<div class="chat-attachment-missing">Attachment unavailable</div>';
 const url=esc(data.signedUrl),name=esc(message.attachment_name||"Attachment"),mime=message.attachment_type||"";
 if(message.message_type==="image")return '<a class="chat-attachment-image" href="'+url+'" target="_blank" rel="noopener"><img src="'+url+'" alt="'+name+'" loading="lazy"></a><small class="chat-attachment-name">'+name+'</small>';
 if(message.message_type==="video")return '<video class="chat-attachment-video" controls preload="metadata" src="'+url+'"></video><small class="chat-attachment-name">'+name+'</small>';
 return '<a class="chat-attachment-file" href="'+url+'" target="_blank" rel="noopener" download="'+name+'"><span>📄</span><span><strong>'+name+'</strong><small>'+esc(mime||"Document")+'</small></span><span>↓</span></a>';
}

const formatVoiceDuration = seconds => { const n=Math.max(0,Math.floor(Number(seconds)||0)); return Math.floor(n/60)+":"+String(n%60).padStart(2,"0"); };
function groupVoicePlayerMarkup(url,seconds){return '<div class="voice-note-player" data-voice-player><button type="button" data-voice-play aria-label="Play voice note">▶</button><span data-voice-current>0:00</span><input type="range" data-voice-seek min="0" max="100" value="0" aria-label="Voice note progress"><span data-voice-duration>'+formatVoiceDuration(seconds)+'</span><audio preload="metadata" src="'+esc(url)+'"></audio></div>';}
function wireGroupVoicePlayers(host){host.querySelectorAll("[data-voice-player]").forEach(p=>{if(p.dataset.ready)return;p.dataset.ready="1";const a=p.querySelector("audio"),b=p.querySelector("[data-voice-play]"),r=p.querySelector("[data-voice-seek]"),c=p.querySelector("[data-voice-current]"),d=p.querySelector("[data-voice-duration]");const sync=()=>{c.textContent=formatVoiceDuration(a.currentTime);if(Number.isFinite(a.duration)&&a.duration>0){r.value=String(a.currentTime/a.duration*100);d.textContent=formatVoiceDuration(a.duration);}};a.addEventListener("loadedmetadata",sync);a.addEventListener("timeupdate",sync);a.addEventListener("ended",()=>{b.textContent="▶";a.currentTime=0;sync();});b.addEventListener("click",async()=>{if(a.paused){try{await a.play();b.textContent="Ⅱ";}catch(e){toast("Could not play voice note: "+e.message);}}else{a.pause();b.textContent="▶";}});r.addEventListener("input",()=>{if(Number.isFinite(a.duration))a.currentTime=Number(r.value)/100*a.duration;});a.addEventListener("pause",()=>b.textContent="▶");a.addEventListener("play",()=>b.textContent="Ⅱ");});}
async function loadGroups(){
 const host=$("groups-list");if(!host)return;
 if(!uid()){host.innerHTML='<p class="social-empty">Log in to discover and join groups.</p>';return;}
 host.innerHTML='<p class="social-empty">Loading groups…</p>';
 const db=database();if(!db){host.innerHTML='<p class="social-empty">Groups are still connecting. Refresh in a moment.</p>';return;}
 try{
  const [{data:g,error},{data:m,error:me}]=await Promise.all([
   db.from("strimmer_groups").select("id,name,description,created_by,created_at,is_public,group_type").order("created_at",{ascending:false}).limit(100),
   db.from("strimmer_group_members").select("group_id,user_id,role").eq("user_id",uid())
  ]);
  if(error)throw error;if(me)throw me;
  const ids=(g||[]).map(x=>x.created_by);
  const {data:p,error:pe}=ids.length?await db.from("profiles").select("id,display_name,username").in("id",ids):{data:[],error:null};
  if(pe)throw pe;
  const creators=new Map((p||[]).map(x=>[x.id,{name:x.display_name||x.username||"Member",id:x.id}]));
  const memberIds=new Set((m||[]).map(x=>x.group_id));
  const {data:allMembers,error:ae}=g?.length?await db.from("strimmer_group_members").select("group_id").in("group_id",g.map(x=>x.id)):{data:[],error:null};
  if(ae)throw ae;
  const counts=new Map();(allMembers||[]).forEach(x=>counts.set(x.group_id,(counts.get(x.group_id)||0)+1));
  groups=(g||[]).map(x=>({...x,creator_name:creators.get(x.created_by)||"Strimmer member",joined:memberIds.has(x.id),members:counts.get(x.id)||0,staff:false}));
  host.innerHTML=groups.length?groups.map(g=>'<article class="group-card '+(g.staff?'staff-group-card':'')+'"><div class="group-mark">'+(g.staff?'♛':'♧')+'</div><div class="group-card-copy"><strong>'+esc(g.name)+(g.staff?' <span class="staff-private-label">BLACK ORGANIZATION STAFF · PRIVATE</span>':'')+'</strong><p>'+esc(g.description||"A Strimmer community group.")+'</p><small>'+(g.staff?'Staff access by invitation only':g.members+' members')+' · by <button type="button" class="group-message-author" data-profile-open="'+g.created_by+'">'+esc(g.creator_name?.name||g.creator_name)+'</button> '+(window.StrimmerIdentityBadge?.(g.created_by)||"")+'</small></div><button class="btn '+(g.staff&&!g.joined?'btn-outline':g.joined?'btn-outline':'btn-gold')+'" '+(g.staff&&!g.joined?'disabled':'')+' data-group-action="'+(g.staff&&!g.joined?'locked':g.joined?'open':'join')+'" data-group-id="'+g.id+'">'+(g.staff&&!g.joined?'Admin invitation only':g.joined?'Open':'Join')+'</button></article>').join(""):'<p class="social-empty">No groups yet. Create the first community.</p>';
 }catch(e){host.innerHTML='<p class="social-empty">Could not load groups: '+esc(e.message)+'</p>';}
}
async function openGroup(id){
 const g=groups.find(x=>x.id===id);if(!g)return;
 const db=database();if(!db){toast("Groups are still connecting. Refresh and try again.");return;}
 if(!g.joined){toast("Join this group before opening its chat.");return;}
 clearGroupReply();activeGroup=g;$("group-history-search").disabled=false;$("group-saved-toggle").disabled=false;$("group-history-search").value="";$("group-saved-panel").classList.add("hidden");
 $("group-chat-heading").innerHTML=esc(g.name)+(g.staff?" · Private staff group":" · "+g.members+" members")+'<small id="group-presence-status" class="chat-presence-status">Checking online members…</small>';updateGroupPresence();
 await renderGroupManagement();
 $("group-message-input").disabled=false;$("group-message-form").querySelectorAll("button").forEach(b=>b.disabled=false);$("group-sticker-toggle").disabled=false;$("group-voice-record-start").disabled=false;
 await loadMessages();updateGroupOutboxStatus();window.StrimmerOutbox?.flush("group");
 if(channel)db.removeChannel(channel);
 channel=db.channel("strimmer-group-"+id).on("postgres_changes",{event:"INSERT",schema:"public",table:"strimmer_group_messages",filter:"group_id=eq."+id},payload=>{if(payload.new?.sender_id!==uid())window.StrimmerPlayNotificationTone?.();loadMessages();}).on("postgres_changes",{event:"*",schema:"public",table:"strimmer_group_message_reads",filter:"group_id=eq."+id},()=>loadMessages()).on("postgres_changes",{event:"*",schema:"public",table:"strimmer_group_message_reactions"},()=>loadMessages()).on("broadcast",{event:"typing"},({payload})=>{if(payload?.user_id===uid())return;const node=$("group-typing-indicator");if(node){node.textContent=payload?.typing?(payload.display_name||"A member")+" is typing…":"";clearTimeout(groupTypingHideTimer);if(payload?.typing)groupTypingHideTimer=setTimeout(()=>node.textContent="",2400);}}).subscribe(status=>{if(status==="SUBSCRIBED"){loadMessages();window.StrimmerOutbox?.flush("group");}else if(["CHANNEL_ERROR","TIMED_OUT","CLOSED"].includes(status)){updateGroupOutboxStatus();}});
}

async function renderGroupManagement(){
 const host=$("group-management-panel");if(!host||!activeGroup)return;
 const db=database();if(!db){host.innerHTML="";return;}
 const me=uid();
 const {data:mine}=await db.from("strimmer_group_members").select("role").eq("group_id",activeGroup.id).eq("user_id",me).maybeSingle();
 const owner=activeGroup.created_by===me,manager=owner||["owner","admin"].includes(mine?.role);
 if(!activeGroup.staff||!manager){host.innerHTML="";return;}
 const {data:members,error}=await db.from("strimmer_group_members").select("user_id,role,joined_at").eq("group_id",activeGroup.id).order("joined_at",{ascending:true});
 if(error){host.innerHTML='<p class="group-management-note">'+esc(error.message)+'</p>';return;}
 const ids=(members||[]).map(x=>x.user_id);
 const {data:profiles}=ids.length?await db.from("profiles").select("id,username,display_name").in("id",ids):{data:[]};
 const map=new Map((profiles||[]).map(p=>[p.id,p]));
 host.innerHTML='<div class="group-management-head"><div><strong>Staff access management</strong><small>Only approved staff added by group admins can enter.</small></div><span class="staff-private-label">PRIVATE</span></div><form id="staff-add-form" class="staff-add-form"><input id="staff-add-username" placeholder="Enter staff username" autocomplete="off" required><button class="btn btn-gold" type="submit">Add staff</button></form><div class="staff-roster">'+(members||[]).map(m=>{const p=map.get(m.user_id)||{};return '<div class="staff-roster-row"><div><strong>'+esc(p.display_name||p.username||"Staff member")+'</strong><small>@'+esc(p.username||"member")+' · '+esc(m.role)+'</small></div><div class="staff-roster-actions">'+(owner&&m.role==="member"?'<button type="button" data-staff-promote="'+m.user_id+'">Make group admin</button>':"")+(owner&&m.role==="admin"?'<button type="button" data-staff-demote="'+m.user_id+'">Remove admin role</button>':"")+(m.user_id!==me&&m.role!=="owner"?'<button type="button" data-staff-remove="'+m.user_id+'">Remove</button>':"")+'</div></div>';}).join("")+'</div>';
 $("staff-add-form")?.addEventListener("submit",async e=>{e.preventDefault();const button=e.currentTarget.querySelector("button");button.disabled=true;try{const username=$("staff-add-username").value.trim().replace(/^@/,"");const {data:person,error:pe}=await db.from("profiles").select("id,username").eq("username",username).maybeSingle();if(pe)throw pe;if(!person)throw Error("No Strimmer account found with that username.");const {error}=await db.from("strimmer_group_members").insert({group_id:activeGroup.id,user_id:person.id,role:"member"});if(error){if(error.code==="23505")throw Error("This person is already in the staff group.");throw error;}toast("@"+person.username+" has been added to the staff group.");await renderGroupManagement();await loadGroups();}catch(err){toast(err.message||"Could not add staff member.");}finally{button.disabled=false;}});
 host.querySelectorAll("[data-staff-promote]").forEach(button=>button.addEventListener("click",async()=>{try{const {error}=await db.from("strimmer_group_members").update({role:"admin"}).eq("group_id",activeGroup.id).eq("user_id",button.dataset.staffPromote);if(error)throw error;toast("Group admin role assigned. This does not grant app-admin access.");await renderGroupManagement();}catch(err){toast(err.message||"Could not promote this member.");}}));
 host.querySelectorAll("[data-staff-demote]").forEach(button=>button.addEventListener("click",async()=>{try{const {error}=await db.from("strimmer_group_members").update({role:"member"}).eq("group_id",activeGroup.id).eq("user_id",button.dataset.staffDemote);if(error)throw error;toast("Group admin role removed.");await renderGroupManagement();}catch(err){toast(err.message||"Could not change this role.");}}));
 host.querySelectorAll("[data-staff-remove]").forEach(button=>button.addEventListener("click",async()=>{if(!confirm("Remove this person from the Black Organization Staff group?"))return;try{const {error}=await db.from("strimmer_group_members").delete().eq("group_id",activeGroup.id).eq("user_id",button.dataset.staffRemove);if(error)throw error;toast("Staff member removed from the group.");await renderGroupManagement();await loadGroups();}catch(err){toast(err.message||"Could not remove this member.");}}));
}

async function loadMessages(searchTerm="",focusId=null){
 if(!activeGroup)return;
 const db=database();if(!db)return;
 const host=$("group-chat-messages");host.innerHTML='<p class="social-empty">Loading conversation…</p>';
 try{
  let q=db.from("strimmer_group_messages").select("id,group_id,sender_id,body,message_type,attachment_path,attachment_type,attachment_name,attachment_duration_seconds,created_at,reply_to_message_id,edited_at,deleted_at,pinned_at").eq("group_id",activeGroup.id).order("created_at",{ascending:true}).limit(100);
  if(searchTerm)q=q.ilike("body","%"+searchTerm+"%");
  const {data,error}=await q;
  if(error)throw error;
  const messages=data||[];
  if(focusId&&!messages.some(m=>m.id===focusId)){const {data:focus}=await db.from("strimmer_group_messages").select("id,group_id,sender_id,body,message_type,attachment_path,attachment_type,attachment_name,attachment_duration_seconds,created_at,reply_to_message_id,edited_at,deleted_at,pinned_at").eq("id",focusId).eq("group_id",activeGroup.id).maybeSingle();if(focus)messages.push(focus);messages.sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));}
  const messageIds=messages.map(x=>x.id),incoming=messages.filter(x=>x.sender_id!==uid());
  if(incoming.length){
   const incomingIds=incoming.map(x=>x.id);
   const {data:mineReads,error:readError}=await db.from("strimmer_group_message_reads").select("message_id,read_at").eq("user_id",uid()).in("message_id",incomingIds);
   if(readError)throw readError;
   const known=new Set((mineReads||[]).map(x=>x.message_id));
   const missing=incoming.filter(x=>!known.has(x.id)).map(x=>({message_id:x.id,group_id:activeGroup.id,user_id:uid()}));
   if(missing.length){const {error:insertError}=await db.from("strimmer_group_message_reads").upsert(missing,{onConflict:"message_id,user_id",ignoreDuplicates:true});if(insertError)throw insertError;}
   if(document.visibilityState==="visible"){
    const {error:updateError}=await db.from("strimmer_group_message_reads").update({read_at:new Date().toISOString()}).eq("user_id",uid()).eq("group_id",activeGroup.id).in("message_id",incomingIds).is("read_at",null);
    if(updateError)throw updateError;
   }
  }
  const [{data:receipts,error:receiptError},{data:reactions,error:reactionError},{data:stars,error:starError}]=await Promise.all([
   messageIds.length?db.from("strimmer_group_message_reads").select("message_id,user_id,delivered_at,read_at").in("message_id",messageIds):Promise.resolve({data:[],error:null}),
   messageIds.length?db.from("strimmer_group_message_reactions").select("message_id,user_id,reaction").in("message_id",messageIds):Promise.resolve({data:[],error:null}),
   messageIds.length?db.from("strimmer_group_message_stars").select("message_id").eq("user_id",uid()).in("message_id",messageIds):Promise.resolve({data:[],error:null})
  ]);
  if(receiptError)throw receiptError;if(reactionError)throw reactionError;if(starError)throw starError;
  const starredIds=new Set((stars||[]).map(x=>x.message_id));
  const profileIds=[...new Set([...messages.map(x=>x.sender_id),...(receipts||[]).map(x=>x.user_id)])];
  const {data:profiles,error:profileError}=profileIds.length?await db.from("profiles").select("id,display_name,username").in("id",profileIds):{data:[],error:null};
  if(profileError)throw profileError;
  const names=new Map((profiles||[]).map(p=>[p.id,p.display_name||p.username||"Member"]));
  const byId=new Map(messages.map(m=>[m.id,m]));
host.innerHTML=messages.length?(await Promise.all(messages.map(async m=>{
const rs=(reactions||[]).filter(r=>r.message_id===m.id),pills=[...new Set(rs.map(r=>r.reaction))].map(x=>'<span class="chat-reaction-pill">'+x+' '+rs.filter(r=>r.reaction===x).length+'</span>').join("");let media="";
if(!m.deleted_at&&m.message_type==="voice"&&m.attachment_path){const {data:signed}=await db.storage.from("strimmer-voice-notes").createSignedUrl(m.attachment_path,3600);if(signed?.signedUrl)media=groupVoicePlayerMarkup(signed.signedUrl,m.attachment_duration_seconds);}else if(!m.deleted_at&&["image","video","file"].includes(m.message_type)&&m.attachment_path)media=await chatMediaMarkup(db,m);
const body=m.deleted_at?'<em class="message-deleted">This message was deleted</em>':(m.message_type==="voice"?'<span class="voice-note-label">🎙 Voice message</span>'+media:(["image","video","file"].includes(m.message_type)?media:(m.message_type==="sticker"?'<span class="chat-sticker-art">'+esc(m.body)+'</span>':esc(m.body))));
const reply=byId.get(m.reply_to_message_id),quote=reply?'<div class="message-reply-quote">↪ '+esc(reply.deleted_at?"Deleted message":reply.body.slice(0,120))+'</div>':"",mine=m.sender_id===uid();
const actions='<div class="message-action-row"><button data-group-action="reply" data-id="'+m.id+'">Reply</button><button data-group-action="forward" data-id="'+m.id+'">Forward</button>'+(mine&&!m.deleted_at&&["text","sticker"].includes(m.message_type)?'<button data-group-action="edit" data-id="'+m.id+'">Edit</button><button data-group-action="delete" data-id="'+m.id+'">Delete</button>':"")+'<button data-group-action="pin" data-id="'+m.id+'">'+(m.pinned_at?"Unpin":"Pin")+'</button></div>';
const rr=(receipts||[]).filter(r=>r.message_id===m.id),readers=rr.filter(r=>r.read_at),namesList=readers.map(r=>names.get(r.user_id)||"Member"),receipt=mine&&rr.length?'<div class="group-message-receipt">Delivered to '+rr.length+' · Read by '+readers.length+(readers.length?' · '+esc(namesList.join(", ")):"")+'</div>':(mine?'<div class="group-message-receipt">Sent</div>':"");
return '<article class="group-message '+(mine?'mine':'')+'" data-group-message-id="'+m.id+'">'+(m.pinned_at?'<small class="message-pinned">📌 Pinned</small>':"")+'<div class="group-message-meta">'+'<button type="button" class="group-message-author" data-profile-open="'+m.sender_id+'">'+esc(names.get(m.sender_id)||"Member")+'</button>'+'</div>'+quote+body+'<time>'+new Date(m.created_at).toLocaleString()+(m.edited_at&&!m.deleted_at?' · edited':"")+'</time>'+receipt+'<div class="chat-message-reactions">'+pills+'</div>'+actions+'<button class="message-star-toggle" data-group-action="star" data-id="'+m.id+'">'+(starredIds.has(m.id)?"★ Saved":"☆ Save")+"</button></article>";
}))).join(""):'<p class="social-empty">This group is ready. Start the conversation.</p>';
if(!searchTerm){(window.StrimmerOutbox?.pending("group",activeGroup?.id||"")||[]).forEach(item=>{const bubble=document.createElement("div");bubble.className="chat-bubble mine chat-message-pending";bubble.dataset.localQueuedId=item.id;const body=document.createElement("div");body.textContent=item.payload.body||"Message";const note=document.createElement("small");note.textContent="Waiting for connection · not sent yet";bubble.append(body,note);host.appendChild(bubble);});}
wireGroupVoicePlayers(host);host.scrollTop=host.scrollHeight;wireGroupVoicePlayers(host);host.scrollTop=host.scrollHeight;
 }catch(e){host.innerHTML='<p class="social-empty">Could not load group messages: '+esc(e.message)+'</p>';}
}
async function sendGroupSticker(sticker){
 if(!activeGroup||needLogin())return;
 const state=await sendGroupMessage({group_id:activeGroup.id,sender_id:uid(),body:sticker,message_type:"sticker",reply_to_message_id:activeGroupReplyTo?.id||null});
 clearGroupReply();$("group-sticker-picker").classList.add("hidden");await loadMessages();if(state==="queued")toast("Sticker saved and will send when you reconnect.");
}

async function reactToGroupMessage(id,reaction){
 const db=database();if(!db)throw Error("Groups are still connecting.");
 const {error}=await db.from("strimmer_group_message_reactions").upsert({message_id:id,user_id:uid(),reaction},{onConflict:"message_id,user_id"});
 if(error)throw error;$("group-reaction-picker").classList.add("hidden");await loadMessages();
}
$("group-sticker-toggle")?.addEventListener("click",()=>$("group-sticker-picker").classList.toggle("hidden"));
$("group-sticker-picker")?.addEventListener("click",async e=>{const b=e.target.closest("[data-group-sticker]");if(!b)return;try{await sendGroupSticker(b.dataset.groupSticker);}catch(err){toast(err.message||"Sticker could not be sent.");}});
$("group-chat-messages")?.addEventListener("click",async e=>{const a=e.target.closest("[data-group-action]");if(!a)return;const id=a.dataset.id,k=a.dataset.groupAction,db=database();try{const {data:m,error}=await db.from("strimmer_group_messages").select("*").eq("id",id).single();if(error)throw error;if(k==="reply"){setGroupReply(m);return;}if(k==="forward"){if(!["text","sticker"].includes(m.message_type)||m.deleted_at)throw Error("Only text messages and stickers can be forwarded for now.");const u=prompt("Forward to which Strimmer username?");if(!u)return;const {data:p,error:pe}=await db.from("profiles").select("id").eq("username",u.replace(/^@/,"")).maybeSingle();if(pe)throw pe;if(!p)throw Error("Username not found.");const [x,y]=[uid(),p.id].sort();let {data:cv,error:ce}=await db.from("direct_conversations").select("id").eq("user_a",x).eq("user_b",y).maybeSingle();if(ce)throw ce;if(!cv){const ins=await db.from("direct_conversations").insert({user_a:x,user_b:y}).select("id").single();if(ins.error&&ins.error.code!=="23505")throw ins.error;if(ins.data)cv=ins.data;else{const again=await db.from("direct_conversations").select("id").eq("user_a",x).eq("user_b",y).single();if(again.error)throw again.error;cv=again.data;}}const {error:se}=await db.from("direct_messages").insert({conversation_id:cv.id,sender_id:uid(),body:"↪ Forwarded message\n"+m.body,message_type:"text"});if(se)throw se;toast("Forwarded to private chat.");return;}if(k==="edit"){if(m.sender_id!==uid()||!["text","sticker"].includes(m.message_type))throw Error("You can only edit your own text messages and stickers.");const body=prompt("Edit message:",m.body);if(body===null)return;if(!body.trim())throw Error("Message cannot be empty.");const {error:ue}=await db.from("strimmer_group_messages").update({body:body.trim(),edited_at:new Date().toISOString()}).eq("id",id);if(ue)throw ue;}if(k==="delete"){if(m.sender_id!==uid())throw Error("You can only delete your own messages.");if(!confirm("Delete this message for everyone?"))return;const {error:ue}=await db.from("strimmer_group_messages").update({body:"",deleted_at:new Date().toISOString()}).eq("id",id);if(ue)throw ue;}if(k==="pin"){const {error:ue}=await db.from("strimmer_group_messages").update({pinned_at:m.pinned_at?null:new Date().toISOString()}).eq("id",id);if(ue)throw ue;}if(k==="star"){const {data:existing,error:se}=await db.from("strimmer_group_message_stars").select("message_id").eq("user_id",uid()).eq("message_id",id).maybeSingle();if(se)throw se;if(existing){const {error:de}=await db.from("strimmer_group_message_stars").delete().eq("user_id",uid()).eq("message_id",id);if(de)throw de;}else{const {error:ie}=await db.from("strimmer_group_message_stars").insert({user_id:uid(),message_id:id,group_id:activeGroup.id});if(ie)throw ie;}}await loadMessages();}catch(err){toast(err.message||"Group message action failed.");}});
function ensureGroupReplyBar(){let b=$("group-reply-preview");if(b)return b;b=document.createElement("div");b.id="group-reply-preview";b.className="chat-reply-preview hidden";$("group-message-form").before(b);return b;}
function setGroupReply(m){activeGroupReplyTo=m;const b=ensureGroupReplyBar();b.innerHTML='<span>Replying to: '+esc(m.deleted_at?"Deleted message":m.body.slice(0,120))+'</span><button type="button">×</button>';b.classList.remove("hidden");b.querySelector("button").onclick=clearGroupReply;$("group-message-input").focus();}
function clearGroupReply(){activeGroupReplyTo=null;$("group-reply-preview")?.classList.add("hidden");}


let groupSearchTimer=null;
$("group-history-search")?.addEventListener("input",()=>{clearTimeout(groupSearchTimer);const term=$("group-history-search").value.trim();groupSearchTimer=setTimeout(()=>loadMessages(term),300);});
$("group-saved-toggle")?.addEventListener("click",async()=>{const panel=$("group-saved-panel");panel.classList.toggle("hidden");if(panel.classList.contains("hidden"))return;try{const {data:stars,error}=await database().from("strimmer_group_message_stars").select("message_id,created_at").eq("user_id",uid()).eq("group_id",activeGroup.id).order("created_at",{ascending:false}).limit(100);if(error)throw error;const ids=(stars||[]).map(x=>x.message_id);if(!ids.length){panel.innerHTML='<p class="social-empty">No saved messages in this group yet.</p>';return;}const {data:messages,error:me}=await database().from("strimmer_group_messages").select("id,body,message_type,deleted_at,created_at").in("id",ids);if(me)throw me;const map=new Map((messages||[]).map(x=>[x.id,x]));panel.innerHTML=ids.map(id=>{const m=map.get(id);return m?'<button class="saved-message-item" data-group-saved-message="'+id+'"><strong>★ '+(m.deleted_at?"Deleted message":esc(m.message_type==="text"?m.body:(m.message_type==="sticker"?m.body:"Attachment"))).slice(0,100)+'</strong><small>'+new Date(m.created_at).toLocaleString()+'</small></button>':"";}).join("")||'<p class="social-empty">No saved messages found.</p>';}catch(e){panel.innerHTML='<p class="social-empty">'+esc(e.message)+'</p>';}}); 
$("group-saved-panel")?.addEventListener("click",async e=>{const b=e.target.closest("[data-group-saved-message]");if(!b)return;$("group-history-search").value="";$("group-saved-panel").classList.add("hidden");await loadMessages("",b.dataset.groupSavedMessage);document.querySelector('[data-group-message-id="'+b.dataset.groupSavedMessage+'"]')?.scrollIntoView({behavior:"smooth",block:"center"});});

$("group-chat-messages")?.addEventListener("dblclick",async e=>{const b=e.target.closest("[data-group-message-id]");if(!b)return;try{await reactToGroupMessage(b.dataset.groupMessageId,"❤️");}catch(err){toast(err.message||"Reaction failed.");}});
$("group-chat-messages")?.addEventListener("contextmenu",e=>{const b=e.target.closest("[data-group-message-id]");if(!b)return;e.preventDefault();activeGroupReactionMessage=b.dataset.groupMessageId;$("group-reaction-picker").classList.remove("hidden");});
$("group-reaction-picker")?.addEventListener("click",async e=>{const b=e.target.closest("[data-group-reaction]");if(!b||!activeGroupReactionMessage)return;try{await reactToGroupMessage(activeGroupReactionMessage,b.dataset.groupReaction);}catch(err){toast(err.message||"Reaction failed.");}});
$("groups-list")?.addEventListener("click",async e=>{
 const b=e.target.closest("[data-group-action]");if(!b)return;if(needLogin())return;
 const g=groups.find(x=>x.id===b.dataset.groupId);if(!g)return;
 try{
  const db=database();if(!db)throw Error("Groups are still connecting. Refresh and try again.");
  if(b.dataset.groupAction==="join"){
   const {error}=await db.from("strimmer_group_members").insert({group_id:g.id,user_id:uid(),role:"member"});if(error)throw error;
   toast("You joined "+g.name+".");await loadGroups();await openGroup(g.id);
  }else await openGroup(g.id);
 }catch(err){toast(err.message||"Could not join this group.");}
});
async function refreshGroupCreationLimit(){const button=$("group-create-open");if(!button||!uid()||!database())return;try{const {count,error}=await database().from("strimmer_groups").select("id",{count:"exact",head:true}).eq("created_by",uid());if(error)throw error;const total=Number(count||0);button.innerHTML='<span aria-hidden="true">＋</span> Create group <small class="group-create-count">'+total+'/50</small>';button.disabled=total>=50;button.title=total>=50?"You have reached your 50-group limit":(50-total)+" groups remaining";}catch(error){button.disabled=false;button.title="Create a group";}}
$("group-create-open")?.addEventListener("click",async()=>{if(needLogin())return;await refreshGroupCreationLimit();const {count,error}=await database().from("strimmer_groups").select("id",{count:"exact",head:true}).eq("created_by",uid());if(error){toast(error.message||"Could not check your group limit.");return;}if(Number(count||0)>=50){toast("You have reached your limit of 50 groups.");return;}$("group-create-modal").showModal();});
$("group-create-form")?.addEventListener("submit",async e=>{
 e.preventDefault();if(needLogin())return;
 const btn=e.currentTarget.querySelector('button[type="submit"]');if(!btn){toast("Create-group form is incomplete. Refresh Strimmer and try again.");return;}btn.disabled=true;
 try{
  const db=database();if(!db)throw Error("Strimmer is still connecting to the group service. Refresh and try again.");
  const name=$("group-name")?.value.trim(),description=$("group-description")?.value.trim()||"";
  if(!name)throw Error("Enter a group name.");
  const {count:ownedCount,error:countError}=await db.from("strimmer_groups").select("id",{count:"exact",head:true}).eq("created_by",uid());
  if(countError)throw countError;
  if(Number(ownedCount||0)>=50)throw Error("You have reached your limit of 50 groups.");
  const {data:g,error}=await db.from("strimmer_groups").insert({name,description,created_by:uid(),is_public:true,group_type:"community"}).select("id,name,description,created_by,created_at,is_public,group_type").single();
  if(error)throw error;
  if(!g?.id)throw Error("The group was not returned after creation. Refresh Groups and check whether it was created.");
  const {error:me}=await db.from("strimmer_group_members").insert({group_id:g.id,user_id:uid(),role:"owner"});if(me)throw me;
  $("group-create-modal").close();e.currentTarget.reset();toast("Your group has been created.");await refreshGroupCreationLimit();await loadGroups();await openGroup(g.id);
 }catch(err){toast(err.message||"Could not create the group.");}
 finally{btn.disabled=false;}
});

let groupVoiceRecorder=null,groupVoiceChunks=[],groupVoiceStartedAt=0,groupVoiceTimer=null;
$("group-voice-record-start")?.addEventListener("click",async()=>{
 if(!activeGroup||needLogin())return;
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast("Voice recording requires microphone support in a secure browser.");return;}
 const groupId=activeGroup.id,senderId=uid();
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:true}),mime=["audio/webm;codecs=opus","audio/ogg;codecs=opus","audio/mp4"].find(t=>MediaRecorder.isTypeSupported(t))||"";
  groupVoiceRecorder=new MediaRecorder(stream,mime?{mimeType:mime}:{});groupVoiceChunks=[];groupVoiceStartedAt=Date.now();
  groupVoiceRecorder.ondataavailable=e=>{if(e.data?.size)groupVoiceChunks.push(e.data);};
  groupVoiceRecorder.onstop=async()=>{
   clearInterval(groupVoiceTimer);groupVoiceTimer=null;stream.getTracks().forEach(t=>t.stop());
   const blob=new Blob(groupVoiceChunks,{type:groupVoiceRecorder.mimeType||"audio/webm"}),duration=Math.max(1,Math.round((Date.now()-groupVoiceStartedAt)/1000));
   $("group-voice-record-status").textContent="Uploading voice note…";
   if(!blob.size){$("group-voice-record-status").textContent="";toast("The recording is empty. Please record again.");return;}
   let path="";
   try{
    const id=crypto.randomUUID(),baseMime=(blob.type||"audio/webm").split(";")[0],ext=baseMime.includes("ogg")?"ogg":baseMime.includes("mp4")?"m4a":baseMime.includes("mpeg")?"mp3":"webm";
    path=senderId+"/"+groupId+"/"+id+"."+ext;
    const {error:uploadError}=await database().storage.from("strimmer-voice-notes").upload(path,blob,{contentType:baseMime,upsert:false});
    if(uploadError)throw new Error("Audio upload failed: "+uploadError.message);
    const {error}=await database().from("strimmer_group_messages").insert({group_id:groupId,sender_id:senderId,body:"Voice message",message_type:"voice",attachment_path:path,attachment_type:baseMime,attachment_duration_seconds:duration});
    if(error){await database().storage.from("strimmer-voice-notes").remove([path]);throw new Error("Message save failed: "+error.message);}
    $("group-voice-record-status").textContent="Voice note sent · "+formatVoiceDuration(duration);if(activeGroup?.id===groupId)await loadMessages();
   }catch(error){$("group-voice-record-status").textContent="";toast(error.message||"Voice note could not be sent.");}
  };
  groupVoiceRecorder.start(250);$("group-voice-record-start").classList.add("hidden");$("group-voice-record-stop").classList.remove("hidden");$("group-voice-record-status").textContent="Recording · 0:00";
  groupVoiceTimer=setInterval(()=>$("group-voice-record-status").textContent="Recording · "+formatVoiceDuration((Date.now()-groupVoiceStartedAt)/1000),500);
 }catch(error){toast(error.message||"Microphone access was denied.");}
});
$("group-voice-record-stop")?.addEventListener("click",()=>{
 if(groupVoiceRecorder&&groupVoiceRecorder.state!=="inactive")groupVoiceRecorder.stop();
 clearInterval(groupVoiceTimer);groupVoiceTimer=null;$("group-voice-record-stop").classList.add("hidden");$("group-voice-record-start").classList.remove("hidden");
});
const groupAttachmentInput=$("group-attachment-input");
groupAttachmentInput?.addEventListener("change",async()=>{const file=groupAttachmentInput.files?.[0];if(!file)return;if(!activeGroup||needLogin()){toast("Join a group and sign in before attaching a file.");groupAttachmentInput.value="";return;}const groupId=activeGroup.id,senderId=uid(),button=$("group-attachment-button"),status=$("group-upload-status");groupAttachmentInput.disabled=true;status.textContent="Preparing "+file.name+"…";let uploadedPath="";try{const uploaded=await uploadChatMedia(database(),file,senderId+"/"+groupId,status.id);uploadedPath=uploaded.path;status.textContent="Saving message…";const {error}=await database().from("strimmer_group_messages").insert({group_id:groupId,sender_id:senderId,body:uploaded.name,message_type:uploaded.type,attachment_path:uploaded.path,attachment_type:uploaded.mime,attachment_name:uploaded.name,reply_to_message_id:activeGroupReplyTo?.id||null});if(error)throw error;clearGroupReply();status.textContent="Attachment sent.";if(activeGroup?.id===groupId)await loadMessages();}catch(error){if(uploadedPath)await database().storage.from(CHAT_MEDIA_BUCKET).remove([uploadedPath]);status.textContent="";toast(error.message||"Could not send attachment.");}finally{groupAttachmentInput.disabled=false;groupAttachmentInput.value="";}});
$("group-message-form")?.addEventListener("submit",async e=>{
 e.preventDefault();if(!activeGroup||needLogin())return;const input=$("group-message-input"),body=input.value.trim();if(!body)return;const btn=e.currentTarget.querySelector("button");btn.disabled=true;
 try{const state=await sendGroupMessage({group_id:activeGroup.id,sender_id:uid(),body,message_type:"text",reply_to_message_id:activeGroupReplyTo?.id||null});clearGroupReply();clearTimeout(groupTypingTimer);sendGroupTyping(false);input.value="";await loadMessages();if(state==="queued")toast("Message saved on this device. It will send when your connection returns.");}
 catch(err){toast(err.message||"Message could not be sent.");}finally{btn.disabled=false;updateGroupOutboxStatus();}
});

$("groups-refresh")?.addEventListener("click",loadGroups);
document.querySelectorAll('[data-close-dialog="group-create-modal"]').forEach(b=>b.addEventListener("click",()=>$("group-create-modal").close()));
window.addEventListener("strimmer:session",()=>loadGroups());
window.addEventListener("strimmer:presence",updateGroupPresence);
async function updateGroupPresence(){const node=$("group-presence-status");if(!node||!activeGroup)return;try{const {data,error}=await database().from("strimmer_group_members").select("user_id").eq("group_id",activeGroup.id);if(error)throw error;const online=(data||[]).filter(m=>m.user_id!==uid()&&window.StrimmerOnlineUsers?.has(m.user_id)).length;node.textContent=online?online+" member"+(online===1?"":"s")+" online":"No other members online";node.classList.toggle("is-online",online>0);}catch{node.textContent="Group presence unavailable";}}
function sendGroupTyping(typing){if(!channel)return;channel.send({type:"broadcast",event:"typing",payload:{user_id:uid(),display_name:window.StrimmerProfile?.display_name||window.StrimmerProfile?.username||"Member",typing}}).catch(()=>{});}
$("group-message-input")?.addEventListener("input",()=>{if(!activeGroup)return;const value=$("group-message-input").value.trim();if(!value){clearTimeout(groupTypingTimer);sendGroupTyping(false);return;}if(Date.now()-groupTypingLastSent>1100){sendGroupTyping(true);groupTypingLastSent=Date.now();}clearTimeout(groupTypingTimer);groupTypingTimer=setTimeout(()=>sendGroupTyping(false),1700);});
document.querySelectorAll('[data-view="groups"]').forEach(b=>b.addEventListener("click",loadGroups));
loadGroups();
