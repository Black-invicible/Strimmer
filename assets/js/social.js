// Strimmer Home Feed, creator reactions, Stream gifts and direct messaging.
const supabase = window.StrimmerSupabase;
const $ = (id) => document.getElementById(id);
let activeGift = null;
let activeConversation = null;
let activeOtherUser = null;
let feedChannel = null;
let messageChannel = null;
let earningsChannel = null;
let activeReactionMessageId = null;
let chatTypingTimer=null,chatTypingLastSent=0,chatTypingHideTimer=null,activeReplyTo=null;
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toast = (message) => window.showToast ? window.showToast(message) : alert(message);
const signedIn = () => Boolean(window.StrimmerUser?.id);

function chatOutboxNode(){let n=$("chat-outbox-status");if(!n){n=document.createElement("small");n.id="chat-outbox-status";n.className="chat-outbox-status";$("chat-send-form").insertAdjacentElement("afterend",n);}return n;}
function updateChatOutboxStatus(){const n=chatOutboxNode();const count=window.StrimmerOutbox?.pending("direct",activeConversation||"").length||0;n.textContent=!navigator.onLine?"Offline · new text messages will be queued":count?count+" message"+(count===1?"":"s")+" waiting to send":"Online · messages synced";n.classList.toggle("is-offline",!navigator.onLine);n.classList.toggle("has-queued",count>0);}
async function sendDirectMessage(payload,conversationId=activeConversation){
 const ready={...payload,client_message_id:payload.client_message_id||crypto.randomUUID()};
 if(!navigator.onLine){await window.StrimmerOutbox.enqueue("direct",conversationId,ready);updateChatOutboxStatus();return "queued";}
 try{const {error}=await supabase.from("direct_messages").upsert(ready,{onConflict:"client_message_id",ignoreDuplicates:true});if(error)throw error;updateChatOutboxStatus();return "sent";}
 catch(error){if(window.StrimmerOutbox?.isTransient(error)){await window.StrimmerOutbox.enqueue("direct",conversationId,ready);updateChatOutboxStatus();return "queued";}throw error;}
}
window.StrimmerOutbox?.register("direct",async item=>{const {error}=await supabase.from("direct_messages").upsert(item.payload,{onConflict:"client_message_id",ignoreDuplicates:true});if(error)throw error;});
window.addEventListener("strimmer:outbox-updated",()=>{updateChatOutboxStatus();if(activeConversation)loadMessages();});
window.addEventListener("online",()=>{window.StrimmerOutbox?.flush("direct");updateChatOutboxStatus();});
window.addEventListener("offline",updateChatOutboxStatus);

const initials = (name) => (String(name||"S").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("")||"S").toUpperCase();
const timeAgo = (value) => { const d=Math.max(0,Date.now()-new Date(value).getTime()); const m=Math.floor(d/60000); if(m<1)return "Just now"; if(m<60)return m+"m ago"; const h=Math.floor(m/60); if(h<24)return h+"h ago"; return Math.floor(h/24)+"d ago"; };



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
function voicePlayerMarkup(url,seconds){return '<div class="voice-note-player" data-voice-player><button type="button" data-voice-play aria-label="Play voice note">▶</button><span data-voice-current>0:00</span><input type="range" data-voice-seek min="0" max="100" value="0" aria-label="Voice note progress"><span data-voice-duration>'+formatVoiceDuration(seconds)+'</span><audio preload="metadata" src="'+esc(url)+'"></audio></div>';}
function wireVoicePlayers(host){host.querySelectorAll("[data-voice-player]").forEach(p=>{if(p.dataset.ready)return;p.dataset.ready="1";const a=p.querySelector("audio"),b=p.querySelector("[data-voice-play]"),r=p.querySelector("[data-voice-seek]"),c=p.querySelector("[data-voice-current]"),d=p.querySelector("[data-voice-duration]");const sync=()=>{c.textContent=formatVoiceDuration(a.currentTime);if(Number.isFinite(a.duration)&&a.duration>0){r.value=String(a.currentTime/a.duration*100);d.textContent=formatVoiceDuration(a.duration);}};a.addEventListener("loadedmetadata",sync);a.addEventListener("timeupdate",sync);a.addEventListener("ended",()=>{b.textContent="▶";a.currentTime=0;sync();});b.addEventListener("click",async()=>{if(a.paused){try{await a.play();b.textContent="Ⅱ";}catch(e){toast("Could not play voice note: "+e.message);}}else{a.pause();b.textContent="▶";}});r.addEventListener("input",()=>{if(Number.isFinite(a.duration))a.currentTime=Number(r.value)/100*a.duration;});a.addEventListener("pause",()=>b.textContent="▶");a.addEventListener("play",()=>b.textContent="Ⅱ");});}

async function loadFeed(){
 const host=$("social-feed");
 try{
  const {data,error}=await supabase.from("social_posts").select("id,author_id,creation_id,body,media_path,media_type,created_at,profiles!social_posts_author_id_fkey(display_name,username,avatar_url,bio),creations(id,title,category,description,price,file_path,file_name,mime_type,cover_image_path)").eq("visibility","public").order("created_at",{ascending:false}).limit(60);
  if(error)throw error;
  if(!data?.length){host.innerHTML='<div class="social-empty">No community posts yet. Publish a creation or share the first post.</div>';return;}
  const [mediaUrls,coverUrls]=await Promise.all([
   Promise.all(data.map(async p=>{const c=p.creations;if(!c?.file_path)return null;try{const {data:link}=await supabase.storage.from("strimmer-creations").createSignedUrl(c.file_path,1800);return link?.signedUrl||null;}catch{return null;}})),
   Promise.all(data.map(async p=>{const c=p.creations;if(!c?.cover_image_path)return null;try{const {data:link}=await supabase.storage.from("strimmer-creations").createSignedUrl(c.cover_image_path,1800);return link?.signedUrl||null;}catch{return null;}}))
  ]);
  const ids=data.map(p=>p.id);
  const [{data:reactions},{data:comments},{data:follows}] = await Promise.all([
    supabase.from("post_reactions").select("post_id,user_id,reaction").in("post_id",ids),
    supabase.from("post_comments").select("id,post_id,author_id,body,created_at,profiles(display_name,username)").in("post_id",ids).order("created_at",{ascending:true}),
    signedIn()?supabase.from("creator_follows").select("creator_id").eq("follower_id",window.StrimmerUser.id):Promise.resolve({data:[]})
  ]);
  const myReactions=new Map((reactions||[]).filter(x=>x.user_id===window.StrimmerUser?.id).map(x=>[x.post_id,x.reaction]));
  const following=new Set((follows||[]).map(x=>x.creator_id));
  host.innerHTML=data.map((p,index)=>{
   const profile=p.profiles||{}, creation=p.creations, mediaUrl=mediaUrls[index], coverUrl=coverUrls[index];
   const name=profile.display_name||profile.username||"Strimmer creator";
   const postComments=(comments||[]).filter(c=>c.post_id===p.id);
   const likeCount=(reactions||[]).filter(x=>x.post_id===p.id&&x.reaction==="like").length;
   const loveCount=(reactions||[]).filter(x=>x.post_id===p.id&&x.reaction==="love").length;
   const mine=myReactions.get(p.id);
   return '<article class="social-card" data-post="'+p.id+'"><div class="social-card-head"><div class="social-avatar" data-profile-open="'+p.author_id+'" role="button" tabindex="0" aria-label="Open '+esc(name)+' profile">'+(profile.avatar_url?'<img src="'+esc(profile.avatar_url)+'" alt="">':esc(initials(name)))+'</div><div class="social-author"><strong data-profile-open="'+p.author_id+'" role="link" tabindex="0">'+esc(name)+' '+(window.StrimmerIdentityBadge?.(p.author_id)||"")+'</strong><span>@'+esc(profile.username||"creator")+' · '+timeAgo(p.created_at)+'</span>'+(profile.bio?'<small class="social-author-bio">'+esc(profile.bio)+'</small>':'')+'</div>'+(signedIn()&&p.author_id!==window.StrimmerUser.id?'<button class="social-follow" data-follow="'+p.author_id+'">'+(following.has(p.author_id)?"Following":"Follow")+'</button>'+(profile.username?'<button class="social-follow" data-message-username="'+esc(profile.username)+'">Message</button>':""):"")+'</div>'+(p.body?'<div class="social-body">'+esc(p.body)+'</div>':"")+(creation?'<div class="social-creation"><small>'+esc(creation.category||"Creation")+'</small><h3>'+esc(creation.title)+'</h3>'+(coverUrl?'<img class="social-story-cover" src="'+esc(coverUrl)+'" alt="'+esc(creation.title)+' cover artwork">':"")+'<p>'+esc(creation.description||"A new creation on Strimmer.")+'</p>'+(mediaUrl&&String(creation.mime_type||"").startsWith("image/")?'<img class="social-media-preview" src="'+esc(mediaUrl)+'" alt="'+esc(creation.title)+'">':"")+(mediaUrl&&String(creation.mime_type||"").startsWith("audio/")?'<audio controls preload="none" src="'+esc(mediaUrl)+'"></audio>':"")+(mediaUrl&&String(creation.mime_type||"").startsWith("video/")?'<video controls preload="none" src="'+esc(mediaUrl)+'"></video>':"")+(creation?.file_path?'<div class="social-story-reader-actions"><button class="social-follow" data-read-creation="'+esc(creation.id)+'">Read / open creation ↗</button><button class="social-follow story-fullscreen-shortcut" data-read-creation-fullscreen="'+esc(creation.id)+'">⛶ Read full screen</button></div>':"")+'</div>':"")+'<div class="social-card-actions"><button data-react="like" class="'+(mine==="like"?"active":"")+'">♥ Like · '+likeCount+'</button><button data-react="love" class="'+(mine==="love"?"active":"")+'">♡ Love · '+loveCount+'</button><button data-comments="'+p.id+'">Comments · '+postComments.length+'</button>'+(p.author_id!==window.StrimmerUser?.id?'<button data-stream="'+p.author_id+'" data-name="'+esc(name)+'" data-post="'+p.id+'">✦ Stream</button>':"")+'</div><div class="social-comments">'+postComments.slice(-5).map(c=>'<div class="social-comment"><strong data-profile-open="'+c.author_id+'" role="link" tabindex="0">'+esc(c.profiles?.display_name||c.profiles?.username||"Member")+' '+(window.StrimmerIdentityBadge?.(c.author_id)||"")+'</strong>'+esc(c.body)+'</div>').join("")+'</div><form class="social-comment-form" data-comment-form="'+p.id+'"><input name="body" maxlength="2000" placeholder="Write a comment…" required><div class="public-sticker-row"><button type="button" data-public-sticker="❤️">❤️</button><button type="button" data-public-sticker="😂">😂</button><button type="button" data-public-sticker="🔥">🔥</button><button type="button" data-public-sticker="🙏">🙏</button><button type="button" data-public-sticker="🎉">🎉</button></div><button type="submit">Send</button></form></article>';
  }).join("");
  data.forEach(p=>{if(!p.creations)return;const card=[...host.querySelectorAll(".social-card")].find(el=>el.dataset.post===String(p.id));if(card)card.__strimmerCreation={...p.creations,creator:p.profiles?.display_name||p.profiles?.username||"Strimmer creator"};});
 }catch(error){console.error(error);host.innerHTML='<div class="social-empty">Could not load the feed. '+esc(error.message)+'</div>';}
}
$("social-compose").addEventListener("submit",async e=>{
 e.preventDefault();if(!signedIn()){toast("Log in before posting.");return;}
 const body=$("social-post-text").value.trim();if(!body)return;
 const button=e.submitter;button.disabled=true;button.textContent="Publishing…";
 try{const {error}=await supabase.from("social_posts").insert({author_id:window.StrimmerUser.id,body,visibility:"public"});if(error)throw error;$("social-post-text").value="";await loadFeed();toast("Your post is live on the Home Feed.");}
 catch(error){toast(error.message||"Could not publish your post.");}finally{button.disabled=false;button.textContent="Publish post";}
});
$("social-feed").addEventListener("click",async e=>{
 const card=e.target.closest("[data-post]");if(!card)return;const postId=card.dataset.post;
 const readCreation=e.target.closest("[data-read-creation]"), readCreationFullscreen=e.target.closest("[data-read-creation-fullscreen]"), publicSticker=e.target.closest("[data-public-sticker]"), react=e.target.closest("[data-react]"), follow=e.target.closest("[data-follow]"), message=e.target.closest("[data-message-username]"), stream=e.target.closest("[data-stream]"), open=e.target.closest("[data-open-file]"), commentsButton=e.target.closest("[data-comments]");
 try{
  if(publicSticker){if(!signedIn())throw Error("Log in to reply.");const {error}=await supabase.from("post_comments").insert({post_id:postId,author_id:window.StrimmerUser.id,body:publicSticker.dataset.publicSticker});if(error)throw error;await loadFeed();}
  if(react){if(!signedIn())throw Error("Log in to react to posts.");const {data:existing}=await supabase.from("post_reactions").select("reaction").eq("post_id",postId).eq("user_id",window.StrimmerUser.id).maybeSingle();if(existing?.reaction===react.dataset.react){const r=await supabase.from("post_reactions").delete().eq("post_id",postId).eq("user_id",window.StrimmerUser.id);if(r.error)throw r.error;}else{const r=await supabase.from("post_reactions").upsert({post_id:postId,user_id:window.StrimmerUser.id,reaction:react.dataset.react});if(r.error)throw r.error;}await loadFeed();}
  if(follow){if(!signedIn())throw Error("Log in to follow creators.");const creator=follow.dataset.follow;const isFollowing=follow.textContent==="Following";const r=isFollowing?await supabase.from("creator_follows").delete().eq("follower_id",window.StrimmerUser.id).eq("creator_id",creator):await supabase.from("creator_follows").insert({follower_id:window.StrimmerUser.id,creator_id:creator});if(r.error)throw r.error;await loadFeed();}
  if(message){await startConversation(message.dataset.messageUsername);$("messages").scrollIntoView({behavior:"smooth"});}
  if(stream){if(!signedIn())throw Error("Log in before sending a Stream gift.");activeGift={creatorId:stream.dataset.stream,postId:stream.dataset.post,name:stream.dataset.name};$("stream-recipient-label").textContent="You are supporting "+activeGift.name+". Your gift is voluntary and does not unlock content.";$("stream-modal").showModal();}
  if(readCreation||readCreationFullscreen){
   const item=card.__strimmerCreation;
   const requestedId=readCreationFullscreen?.dataset.readCreationFullscreen||readCreation?.dataset.readCreation;
   if(!item||String(item.id)!==requestedId)throw Error("This story could not be loaded. Refresh the Community feed and try again.");
   if(typeof window.StrimmerOpenCreationFile!=="function")throw Error("The Strimmer reader is still loading. Please try again.");
   if(readCreationFullscreen){if(typeof window.StrimmerOpenCreationFileFullscreen!=="function")throw Error("The full-screen reader is still loading. Please try again.");await window.StrimmerOpenCreationFileFullscreen(item);}else{await window.StrimmerOpenCreationFile(item);}
  }
  if(open){window.open(open.dataset.openFile,"_blank","noopener");}
  if(commentsButton){card.querySelector(".social-comment-form input")?.focus();}
 }catch(error){toast(error.message||"That action could not be completed.");}
});
$("social-feed").addEventListener("submit",async e=>{
 const form=e.target.closest("[data-comment-form]");if(!form)return;e.preventDefault();if(!signedIn()){toast("Log in to comment.");return;}
 const body=new FormData(form).get("body").trim();if(!body)return;
 try{const {error}=await supabase.from("post_comments").insert({post_id:form.dataset.commentForm,author_id:window.StrimmerUser.id,body});if(error)throw error;await loadFeed();}catch(error){toast(error.message||"Could not add comment.");}
});
$("feed-refresh").addEventListener("click",loadFeed);
$("stream-modal").querySelectorAll(".modal-close").forEach(b=>b.addEventListener("click",()=>$("stream-modal").close()));
document.querySelectorAll("[data-stream-amount]").forEach(b=>b.addEventListener("click",()=>$("stream-amount").value=b.dataset.streamAmount));
$("stream-currency").addEventListener("change",()=>{const usd=$("stream-currency").value==="USD";$("stream-currency-symbol").textContent=usd?"$":"₦";$("stream-amount").min=usd?"2":"100";$("stream-amount").value=usd?"2":"100";document.querySelectorAll("[data-stream-amount]").forEach(b=>b.hidden=usd);});
$("stream-gift-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!activeGift||!signedIn())return;
 const amount=Number($("stream-amount").value),currency=$("stream-currency").value;
 if(!Number.isFinite(amount)||amount<(currency==="NGN"?100:2)){toast("Enter an amount above the minimum.");return;}
 const button=$("stream-pay-button");button.disabled=true;button.textContent="Connecting to Paystack…";
 try{
  const {data,error}=await supabase.functions.invoke("strimmer-stream-checkout",{body:{creator_id:activeGift.creatorId,post_id:activeGift.postId,amount,currency}});
  if(error)throw error;if(!data?.authorization_url)throw Error(data?.error||"Stream payments are not configured yet.");
  window.location.assign(data.authorization_url);
 }catch(error){toast(error.message||"Could not start your Stream payment.");}
 finally{button.disabled=false;button.textContent="Continue to secure payment";}
});
async function loadConversations(){
 const host=$("conversation-list");if(!signedIn()){host.innerHTML='<p class="social-empty">Log in to see your conversations.</p>';return;}
 try{const uid=window.StrimmerUser.id;const {data:me}=await supabase.from("profiles").select("username").eq("id",uid).maybeSingle();if($("my-username"))$("my-username").textContent=me?.username?"Your username: @"+me.username:"";const {data,error}=await supabase.from("direct_conversations").select("*").or("user_a.eq."+uid+",user_b.eq."+uid).order("last_message_at",{ascending:false});if(error)throw error;
  if(!data?.length){host.innerHTML='<p class="social-empty">No messages yet. Start one using a creator username.</p>';return;}
  const ids=[...new Set(data.map(c=>c.user_a===uid?c.user_b:c.user_a))];
  const [profiles,statuses,messages]=await Promise.all([
   supabase.from("profiles").select("id,username,display_name,avatar_url,is_business,business_name,business_category").in("id",ids),
   supabase.from("strimmer_statuses").select("user_id").in("user_id",ids).gt("expires_at",new Date().toISOString()),
   supabase.from("direct_messages").select("id,conversation_id,sender_id,body,message_type,created_at,read_at").in("conversation_id",data.map(c=>c.id)).order("created_at",{ascending:false}).limit(300)
  ]);
  const map=new Map((profiles.data||[]).map(p=>[p.id,p]));
  const statusIds=new Set((statuses.data||[]).map(x=>x.user_id));
  const latest=new Map();(messages.data||[]).forEach(m=>{if(!latest.has(m.conversation_id))latest.set(m.conversation_id,m);});
  host.innerHTML=data.map(c=>{
   const other=map.get(c.user_a===uid?c.user_b:c.user_a)||{},last=latest.get(c.id);
   const name=other.display_name||other.username||"Member";
   const avatar=other.avatar_url?'<img src="'+esc(other.avatar_url)+'" alt="">':esc(initials(name));
   const preview=last?(last.message_type==="voice"?"🎙 Voice message":last.message_type==="image"?"▧ Photo":last.message_type==="video"?"▶ Video":last.message_type==="file"?"📎 Attachment":last.body||"New message"):"Start your conversation";
   const time=last?new Date(last.created_at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):"";
   const unread=last&&last.sender_id!==uid&&!last.read_at;
   return '<button class="conversation-item '+(activeConversation===c.id?"active":"")+'" data-conversation="'+c.id+'" data-other="'+other.id+'"><span class="conversation-avatar-wrap '+(statusIds.has(other.id)?"has-active-status":"")+'" data-profile-open="'+other.id+'" role="button" tabindex="0" aria-label="Open '+esc(name)+' profile"><span class="conversation-avatar">'+avatar+'</span><i class="conversation-online-dot"></i></span><span class="conversation-copy"><span class="conversation-topline"><strong data-profile-open="'+other.id+'" role="link" tabindex="0">'+esc(name)+'</strong><time>'+esc(time)+'</time></span><span class="conversation-bottomline"><span class="conversation-preview">'+esc(preview)+'</span>'+(unread?'<b class="conversation-unread">1</b>':"")+'</span>'+(other.is_business?'<small class="business-chat-label">BUSINESS</small>':"")+'</span></button>';
  }).join("");
 }catch(error){host.innerHTML='<p class="social-empty">'+esc(error.message)+'</p>';}
}
async function openConversation(conv,other){
 clearChatReply();activeConversation=conv.id;activeOtherUser=other;$("chat-history-search").disabled=false;$("chat-saved-toggle").disabled=false;$("chat-history-search").value="";$("chat-saved-panel").classList.add("hidden");$("messages").classList.add("chat-open");$("chat-heading").innerHTML='<button type="button" class="chat-back-button" id="chat-back-button" aria-label="Back to conversations">‹</button><span class="social-avatar" data-profile-open="'+other.id+'" role="button" tabindex="0" aria-label="Open profile">'+(other.avatar_url?'<img src="'+esc(other.avatar_url)+'" alt="">':esc(initials(other.display_name||other.username)))+'</span><span><strong data-profile-open="'+other.id+'" role="link" tabindex="0">'+esc(other.display_name||other.username||"Private conversation")+'</strong>'+(other.is_business?' <span class="business-chat-label">BUSINESS</span>':"")+'<small id="chat-presence-status" class="chat-presence-status">Offline</small></span>';updateChatPresence(); 
 $("chat-message-input").disabled=false;$("chat-send-form").querySelectorAll("button").forEach(b=>b.disabled=false);$("chat-sticker-toggle").disabled=false;$("voice-record-start").disabled=false;
 await loadMessages();await loadConversations();updateChatOutboxStatus();window.StrimmerOutbox?.flush("direct");
 if(messageChannel)await supabase.removeChannel(messageChannel);
 messageChannel=supabase.channel("dm-"+conv.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"direct_messages",filter:"conversation_id=eq."+conv.id},payload=>{if(payload.new?.sender_id!==window.StrimmerUser?.id)window.StrimmerPlayNotificationTone?.();loadMessages();}).on("postgres_changes",{event:"UPDATE",schema:"public",table:"direct_messages",filter:"conversation_id=eq."+conv.id},()=>loadMessages()).on("postgres_changes",{event:"*",schema:"public",table:"direct_message_reactions"},()=>loadMessages()).on("broadcast",{event:"typing"},({payload})=>{if(payload?.user_id===window.StrimmerUser?.id)return;const node=$("chat-typing-indicator");if(node){node.textContent=payload?.typing?(payload.display_name||activeOtherUser?.display_name||"Someone")+" is typing…":"";clearTimeout(chatTypingHideTimer);if(payload?.typing)chatTypingHideTimer=setTimeout(()=>node.textContent="",2400);}}).subscribe(status=>{if(status==="SUBSCRIBED"){loadMessages();window.StrimmerOutbox?.flush("direct");}else if(["CHANNEL_ERROR","TIMED_OUT","CLOSED"].includes(status)){updateChatOutboxStatus();}});
}
async function loadMessages(searchTerm="",focusId=null){
 const host=$("chat-messages");if(!activeConversation)return;
 let q=supabase.from("direct_messages").select("*").eq("conversation_id",activeConversation).order("created_at",{ascending:true}).limit(150);
 if(searchTerm)q=q.ilike("body","%"+searchTerm+"%");
 const {data,error}=await q;
 if(error){host.innerHTML='<p class="social-empty">'+esc(error.message)+'</p>';return;}
 if(focusId&&!(data||[]).some(m=>m.id===focusId)){const {data:focus}=await supabase.from("direct_messages").select("*").eq("id",focusId).eq("conversation_id",activeConversation).maybeSingle();if(focus)data.push(focus);data.sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));}
 const incoming=(data||[]).filter(m=>m.sender_id!==window.StrimmerUser.id);
 if(incoming.length){const now=new Date().toISOString();const delivered=incoming.filter(m=>!m.delivered_at).map(m=>m.id);if(delivered.length){const result=await supabase.from("direct_messages").update({delivered_at:now}).in("id",delivered);if(result.error)console.warn("Could not mark messages delivered:",result.error.message);}if(document.visibilityState==="visible"){const unread=incoming.filter(m=>!m.read_at).map(m=>m.id);if(unread.length){const result=await supabase.from("direct_messages").update({read_at:now}).in("id",unread);if(result.error)console.warn("Could not mark messages read:",result.error.message);}}}
 const hiddenMessageIds=new Set(JSON.parse(localStorage.getItem("strimmer-hidden-messages")||"[]"));
 const visibleMessages=(data||[]).filter(m=>!hiddenMessageIds.has(String(m.id)));
 const ids=visibleMessages.map(m=>m.id);
 const [{data:reactions},{data:stars}]=await Promise.all([
  ids.length?supabase.from("direct_message_reactions").select("message_id,user_id,reaction").in("message_id",ids):Promise.resolve({data:[]}),
  ids.length?supabase.from("direct_message_stars").select("message_id").eq("user_id",window.StrimmerUser.id).in("message_id",ids):Promise.resolve({data:[]})
 ]);
 const starredIds=new Set((stars||[]).map(x=>x.message_id));
 host.innerHTML=(await Promise.all(visibleMessages.map(async m=>{
const rs=(reactions||[]).filter(r=>r.message_id===m.id),grouped=[...new Set(rs.map(r=>r.reaction))].map(x=>'<span class="chat-reaction-pill">'+x+' '+rs.filter(r=>r.reaction===x).length+'</span>').join(""),mine=m.sender_id===window.StrimmerUser.id,sticker=m.message_type==="sticker",reply=visibleMessages.find(x=>x.id===m.reply_to_message_id);let media="";
if(!m.deleted_at&&m.message_type==="voice"&&m.attachment_path){const {data:signed}=await supabase.storage.from("strimmer-voice-notes").createSignedUrl(m.attachment_path,3600);if(signed?.signedUrl)media=voicePlayerMarkup(signed.signedUrl,m.attachment_duration_seconds);}else if(!m.deleted_at&&["image","video","file"].includes(m.message_type)&&m.attachment_path)media=await chatMediaMarkup(supabase,m);
const body=m.deleted_at?'<em class="message-deleted">This message was deleted</em>':(m.message_type==="voice"?'<span class="voice-note-label">🎙 Voice message</span>'+media:(["image","video","file"].includes(m.message_type)?media:(sticker?'<span class="chat-sticker-art">'+esc(m.body)+'</span>':esc(m.body))));
const quote=reply?'<div class="message-reply-quote">↪ '+esc(reply.deleted_at?"Deleted message":reply.body.slice(0,120))+'</div>':"";
const actions='<div class="message-action-wrap"><button class="message-more-button" type="button" data-chat-action="menu" data-id="'+m.id+'" aria-label="Message options" aria-expanded="false">⌄</button><div class="message-action-row hidden" data-message-menu="'+m.id+'"><button data-chat-action="reply" data-id="'+m.id+'">↩ Reply</button><button data-chat-action="react" data-id="'+m.id+'">☺ React</button><button data-chat-action="forward" data-id="'+m.id+'">⇢ Forward</button><button data-chat-action="copy" data-id="'+m.id+'">▢ Copy</button>'+(mine&&!m.deleted_at&&["text","sticker"].includes(m.message_type)?'<button data-chat-action="edit" data-id="'+m.id+'">✎ Edit</button><button data-chat-action="delete" data-id="'+m.id+'">⌫ Delete for everyone</button>':"")+'<button data-chat-action="pin" data-id="'+m.id+'">'+(m.pinned_at?"📌 Unpin":"📌 Pin")+'</button><button data-chat-action="hide" data-id="'+m.id+'">◌ Hide for me</button></div></div>';
return '<div class="chat-bubble '+(mine?"mine":"")+(sticker?" chat-sticker-bubble":"")+'" data-message-id="'+m.id+'">'+(m.pinned_at?'<small class="message-pinned">📌 Pinned</small>':"")+quote+body+'<time>'+new Date(m.created_at).toLocaleString()+(m.edited_at&&!m.deleted_at?' · edited':"")+'</time>'+(mine?'<span class="message-receipt '+(m.read_at?'is-read':m.delivered_at?'is-delivered':'is-sent')+'">'+(m.read_at||m.delivered_at?'✓✓':'✓')+'</span>':'')+'<div class="chat-message-reactions">'+grouped+'</div>'+actions+'<button class="message-star-toggle" data-chat-action="star" data-id="'+m.id+'">'+(starredIds.has(m.id)?"★ Saved":"☆ Save")+"</button></div>";
}))).join("")||'<p class="social-empty">This is the beginning of your conversation.</p>';
if(!searchTerm){(window.StrimmerOutbox?.pending("direct",activeConversation)||[]).forEach(item=>{const bubble=document.createElement("div");bubble.className="chat-bubble mine chat-message-pending";bubble.dataset.localQueuedId=item.id;const body=document.createElement("div");body.textContent=item.payload.body||"Message";const note=document.createElement("small");note.textContent="Waiting for connection · not sent yet";bubble.append(body,note);host.appendChild(bubble);});}
wireVoicePlayers(host);host.scrollTop=host.scrollHeight;
}
async function sendChatSticker(sticker){
 if(!activeConversation||!signedIn())return;
 const state=await sendDirectMessage({conversation_id:activeConversation,sender_id:window.StrimmerUser.id,body:sticker,message_type:"sticker",reply_to_message_id:activeReplyTo?.id||null});
 clearChatReply();$("chat-sticker-picker").classList.add("hidden");await loadMessages();if(state==="queued")toast("Sticker saved and will send when you reconnect.");
}

async function reactToChatMessage(messageId,reaction){
 if(!signedIn())return;
 const {error}=await supabase.from("direct_message_reactions").upsert({message_id:messageId,user_id:window.StrimmerUser.id,reaction},{onConflict:"message_id,user_id"});
 if(error)throw error;
 $("chat-reaction-picker").classList.add("hidden");await loadMessages();
}
$("chat-sticker-toggle").addEventListener("click",()=>$("chat-sticker-picker").classList.toggle("hidden"));
$("chat-sticker-picker").addEventListener("click",async e=>{const b=e.target.closest("[data-sticker]");if(!b)return;try{await sendChatSticker(b.dataset.sticker);}catch(err){toast(err.message||"Sticker could not be sent.");}});
$("chat-messages").addEventListener("click",async e=>{const a=e.target.closest("[data-chat-action]");if(!a)return;const id=a.dataset.id,k=a.dataset.chatAction;if(k==="menu"){const bubble=a.closest(".chat-bubble"),menu=bubble?.querySelector("[data-message-menu]"),opening=menu?.classList.contains("hidden");$("chat-messages").querySelectorAll("[data-message-menu]").forEach(x=>x.classList.add("hidden"));$("chat-messages").querySelectorAll(".message-more-button").forEach(x=>x.setAttribute("aria-expanded","false"));if(menu&&opening){menu.classList.remove("hidden");a.setAttribute("aria-expanded","true");}return;}try{const {data:m,error}=await supabase.from("direct_messages").select("*").eq("id",id).single();if(error)throw error;if(k==="reply"){setChatReply(m);return;}if(k==="react"){activeReactionMessageId=id;$("chat-reaction-picker").classList.remove("hidden");return;}if(k==="copy"){await navigator.clipboard?.writeText(m.body||"");toast("Message copied.");return;}if(k==="hide"){const ids=JSON.parse(localStorage.getItem("strimmer-hidden-messages")||"[]");if(!ids.includes(String(id)))ids.push(String(id));localStorage.setItem("strimmer-hidden-messages",JSON.stringify(ids));await loadMessages();toast("Hidden from your chat view.");return;}if(k==="forward"){if(!["text","sticker"].includes(m.message_type)||m.deleted_at)throw Error("Only text messages and stickers can be forwarded for now.");const u=prompt("Forward to which Strimmer username?");if(!u)return;await startConversation(u);const {error:se}=await supabase.from("direct_messages").insert({conversation_id:activeConversation,sender_id:window.StrimmerUser.id,body:"↪ Forwarded message\n"+m.body,message_type:"text"});if(se)throw se;await loadMessages();return;}if(k==="edit"){if(m.sender_id!==window.StrimmerUser.id||!["text","sticker"].includes(m.message_type))throw Error("You can only edit your own text messages and stickers.");const body=prompt("Edit message:",m.body);if(body===null)return;if(!body.trim())throw Error("Message cannot be empty.");const {error:ue}=await supabase.from("direct_messages").update({body:body.trim(),edited_at:new Date().toISOString()}).eq("id",id);if(ue)throw ue;}if(k==="delete"){if(m.sender_id!==window.StrimmerUser.id)throw Error("You can only delete your own messages.");if(!confirm("Delete this message for everyone?"))return;const {error:ue}=await supabase.from("direct_messages").update({body:"",deleted_at:new Date().toISOString()}).eq("id",id);if(ue)throw ue;}if(k==="pin"){const {error:ue}=await supabase.from("direct_messages").update({pinned_at:m.pinned_at?null:new Date().toISOString()}).eq("id",id);if(ue)throw ue;}if(k==="star"){const {data:existing,error:se}=await supabase.from("direct_message_stars").select("message_id").eq("user_id",window.StrimmerUser.id).eq("message_id",id).maybeSingle();if(se)throw se;if(existing){const {error:de}=await supabase.from("direct_message_stars").delete().eq("user_id",window.StrimmerUser.id).eq("message_id",id);if(de)throw de;}else{const {error:ie}=await supabase.from("direct_message_stars").insert({user_id:window.StrimmerUser.id,message_id:id,conversation_id:activeConversation});if(ie)throw ie;}}await loadMessages();}catch(err){toast(err.message||"Message action failed.");}});

// Natural message gestures: swipe right to reply, long-press to open actions.
(()=>{const host=$("chat-messages");let start=null,longPressTimer=null,longPressed=false;host.addEventListener("pointerdown",e=>{const bubble=e.target.closest(".chat-bubble[data-message-id]");if(!bubble||e.target.closest("button,a,input,video,audio"))return;start={id:bubble.dataset.messageId,x:e.clientX,y:e.clientY,pointer:e.pointerId};longPressed=false;clearTimeout(longPressTimer);longPressTimer=setTimeout(()=>{longPressed=true;const btn=bubble.querySelector(".message-more-button");btn?.click();if(navigator.vibrate)navigator.vibrate(18);},520);});host.addEventListener("pointermove",e=>{if(!start)return;if(Math.abs(e.clientX-start.x)>12||Math.abs(e.clientY-start.y)>12)clearTimeout(longPressTimer);});host.addEventListener("pointerup",e=>{clearTimeout(longPressTimer);if(!start)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;if(!longPressed&&dx>65&&Math.abs(dy)<55){const bubble=host.querySelector('[data-message-id="'+CSS.escape(start.id)+'"]');const btn=bubble?.querySelector('[data-chat-action="reply"]');btn?.click();}start=null;});host.addEventListener("pointercancel",()=>{clearTimeout(longPressTimer);start=null;});host.addEventListener("click",e=>{if(!e.target.closest("[data-chat-action]")){host.querySelectorAll("[data-message-menu]").forEach(x=>x.classList.add("hidden"));host.querySelectorAll(".message-more-button").forEach(x=>x.setAttribute("aria-expanded","false"));}});})();
function ensureChatReplyBar(){let b=$("chat-reply-preview");if(b)return b;b=document.createElement("div");b.id="chat-reply-preview";b.className="chat-reply-preview hidden";$("chat-send-form").before(b);return b;}
function setChatReply(m){activeReplyTo=m;const b=ensureChatReplyBar();b.innerHTML='<span>Replying to: '+esc(m.deleted_at?"Deleted message":m.body.slice(0,120))+'</span><button type="button">×</button>';b.classList.remove("hidden");b.querySelector("button").onclick=clearChatReply;$("chat-message-input").focus();}
function clearChatReply(){activeReplyTo=null;$("chat-reply-preview")?.classList.add("hidden");}


let chatSearchTimer=null;
$("chat-history-search")?.addEventListener("input",()=>{clearTimeout(chatSearchTimer);const term=$("chat-history-search").value.trim();chatSearchTimer=setTimeout(()=>loadMessages(term),300);});
$("chat-saved-toggle")?.addEventListener("click",async()=>{const panel=$("chat-saved-panel");panel.classList.toggle("hidden");if(panel.classList.contains("hidden"))return;try{const {data:stars,error}=await supabase.from("direct_message_stars").select("message_id,created_at").eq("user_id",window.StrimmerUser.id).eq("conversation_id",activeConversation).order("created_at",{ascending:false}).limit(100);if(error)throw error;const ids=(stars||[]).map(x=>x.message_id);if(!ids.length){panel.innerHTML='<p class="social-empty">No saved messages in this conversation yet.</p>';return;}const {data:messages,error:me}=await supabase.from("direct_messages").select("id,body,message_type,deleted_at,created_at").in("id",ids);if(me)throw me;const map=new Map((messages||[]).map(x=>[x.id,x]));panel.innerHTML=ids.map(id=>{const m=map.get(id);return m?'<button class="saved-message-item" data-saved-message="'+id+'"><strong>★ '+(m.deleted_at?"Deleted message":esc(m.message_type==="text"?m.body:(m.message_type==="sticker"?m.body:"Attachment"))).slice(0,100)+'</strong><small>'+new Date(m.created_at).toLocaleString()+'</small></button>':"";}).join("")||'<p class="social-empty">No saved messages found.</p>';}catch(e){panel.innerHTML='<p class="social-empty">'+esc(e.message)+'</p>';}}); 
$("chat-saved-panel")?.addEventListener("click",async e=>{const b=e.target.closest("[data-saved-message]");if(!b)return;$("chat-history-search").value="";$("chat-saved-panel").classList.add("hidden");await loadMessages("",b.dataset.savedMessage);document.querySelector('[data-message-id="'+b.dataset.savedMessage+'"]')?.scrollIntoView({behavior:"smooth",block:"center"});});

$("chat-messages").addEventListener("dblclick",async e=>{const bubble=e.target.closest("[data-message-id]");if(!bubble)return;try{await reactToChatMessage(bubble.dataset.messageId,"❤️");}catch(err){toast(err.message||"Reaction could not be added.");}});
$("chat-messages").addEventListener("contextmenu",e=>{const bubble=e.target.closest("[data-message-id]");if(!bubble)return;e.preventDefault();activeReactionMessageId=bubble.dataset.messageId;$("chat-reaction-picker").classList.remove("hidden");});
$("chat-reaction-picker").addEventListener("click",async e=>{const b=e.target.closest("[data-message-reaction]");if(!b||!activeReactionMessageId)return;try{await reactToChatMessage(activeReactionMessageId,b.dataset.messageReaction);}catch(err){toast(err.message||"Reaction could not be added.");}});

$("conversation-search-input")?.addEventListener("input",e=>{const term=e.target.value.trim().toLowerCase();$("conversation-list").querySelectorAll("[data-conversation]").forEach(row=>{row.hidden=!row.textContent.toLowerCase().includes(term);});});
 $("chat-heading").addEventListener("click",e=>{if(e.target.closest("#chat-back-button"))$("messages").classList.remove("chat-open");});
 $("conversation-list").addEventListener("click",async e=>{const b=e.target.closest("[data-conversation]");if(!b)return;try{const {data:conv,error}=await supabase.from("direct_conversations").select("*").eq("id",b.dataset.conversation).single();if(error)throw error;const {data:other,error:profileError}=await supabase.from("profiles").select("id,username,display_name,avatar_url,is_business,business_name,business_category").eq("id",b.dataset.other).single();if(profileError)throw profileError;await openConversation(conv,other);}catch(error){toast(error.message||"Could not open chat.");}});


let voiceRecorder=null,voiceChunks=[],voiceStartedAt=0,voiceTimer=null;
$("voice-record-start").addEventListener("click",async()=>{
 if(!activeConversation||!signedIn())return;
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast("Voice recording requires microphone support in a secure browser.");return;}
 const conversationId=activeConversation,senderId=window.StrimmerUser.id;
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});
  const mime=["audio/webm;codecs=opus","audio/ogg;codecs=opus","audio/mp4"].find(t=>MediaRecorder.isTypeSupported(t))||"";
  voiceRecorder=new MediaRecorder(stream,mime?{mimeType:mime}:{});
  voiceChunks=[];voiceStartedAt=Date.now();
  voiceRecorder.ondataavailable=e=>{if(e.data?.size)voiceChunks.push(e.data);};
  voiceRecorder.onstop=async()=>{
   clearInterval(voiceTimer);voiceTimer=null;stream.getTracks().forEach(t=>t.stop());
   const blob=new Blob(voiceChunks,{type:voiceRecorder.mimeType||"audio/webm"}),duration=Math.max(1,Math.round((Date.now()-voiceStartedAt)/1000));
   $("voice-record-status").textContent="Uploading voice note…";
   if(!blob.size){$("voice-record-status").textContent="";toast("The recording is empty. Please record again.");return;}
   let path="";
   try{
    const id=crypto.randomUUID(),baseMime=(blob.type||"audio/webm").split(";")[0],ext=baseMime.includes("ogg")?"ogg":baseMime.includes("mp4")?"m4a":baseMime.includes("mpeg")?"mp3":"webm";
    path=senderId+"/"+conversationId+"/"+id+"."+ext;
    const {error:uploadError}=await supabase.storage.from("strimmer-voice-notes").upload(path,blob,{contentType:baseMime,upsert:false});
    if(uploadError)throw new Error("Audio upload failed: "+uploadError.message);
    const {error}=await supabase.from("direct_messages").insert({conversation_id:conversationId,sender_id:senderId,body:"Voice message",message_type:"voice",attachment_path:path,attachment_type:baseMime,attachment_duration_seconds:duration});
    if(error){await supabase.storage.from("strimmer-voice-notes").remove([path]);throw new Error("Message save failed: "+error.message);}
    $("voice-record-status").textContent="Voice note sent · "+formatVoiceDuration(duration);if(activeConversation===conversationId)await loadMessages();
   }catch(error){$("voice-record-status").textContent="";toast(error.message||"Voice note could not be sent.");}
  };
  voiceRecorder.start(250);$("voice-record-start").classList.add("hidden");$("voice-record-stop").classList.remove("hidden");$("voice-record-status").textContent="Recording · 0:00";
  voiceTimer=setInterval(()=>$("voice-record-status").textContent="Recording · "+formatVoiceDuration((Date.now()-voiceStartedAt)/1000),500);
 }catch(error){toast(error.message||"Microphone access was denied.");}
});
$("voice-record-stop").addEventListener("click",()=>{
 if(voiceRecorder&&voiceRecorder.state!=="inactive")voiceRecorder.stop();
 clearInterval(voiceTimer);voiceTimer=null;$("voice-record-stop").classList.add("hidden");$("voice-record-start").classList.remove("hidden");
});
const chatAttachmentInput=$("chat-attachment-input");
chatAttachmentInput?.addEventListener("change",async()=>{const file=chatAttachmentInput.files?.[0];if(!file)return;if(!activeConversation||!signedIn()){toast("Open a conversation and sign in before attaching a file.");chatAttachmentInput.value="";return;}const conversationId=activeConversation,senderId=window.StrimmerUser.id,button=$("chat-attachment-button"),status=$("chat-upload-status");chatAttachmentInput.disabled=true;status.textContent="Preparing "+file.name+"…";let uploadedPath="";try{const uploaded=await uploadChatMedia(supabase,file,senderId+"/"+conversationId,status.id);uploadedPath=uploaded.path;status.textContent="Saving message…";const {error}=await supabase.from("direct_messages").insert({conversation_id:conversationId,sender_id:senderId,body:uploaded.name,message_type:uploaded.type,attachment_path:uploaded.path,attachment_type:uploaded.mime,attachment_name:uploaded.name,reply_to_message_id:activeReplyTo?.id||null});if(error)throw error;clearChatReply();status.textContent="Attachment sent.";if(activeConversation===conversationId)await loadMessages();}catch(error){if(uploadedPath)await supabase.storage.from(CHAT_MEDIA_BUCKET).remove([uploadedPath]);status.textContent="";toast(error.message||"Could not send attachment.");}finally{chatAttachmentInput.disabled=false;chatAttachmentInput.value="";}});
$("chat-send-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!activeConversation||!signedIn())return;const input=$("chat-message-input"),body=input.value.trim();if(!body)return;const button=e.submitter;button.disabled=true;
 try{const state=await sendDirectMessage({conversation_id:activeConversation,sender_id:window.StrimmerUser.id,body,message_type:"text",reply_to_message_id:activeReplyTo?.id||null});clearChatReply();clearTimeout(chatTypingTimer);sendChatTyping(false);input.value="";await loadMessages();if(state==="queued")toast("Message saved on this device. It will send when your connection returns.");}
 catch(error){toast(error.message||"Message could not be sent.");}finally{button.disabled=false;updateChatOutboxStatus();}
});

async function loadCreatorEarnings(){
 const amountNode=$("studio-earnings"),noteNode=$("studio-earnings-note");if(!amountNode||!signedIn())return;
 try{const {data,error}=await supabase.functions.invoke("strimmer-creator-payouts",{body:{action:"mine"}});if(error)throw error;if(data?.error)throw new Error(data.error);
  const totals=data?.balances||{};
  amountNode.textContent="₦"+Number(totals.NGN||0).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
  const others=Object.entries(totals).filter(([c])=>c!=="NGN").map(([c,v])=>c+" "+Number(v).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}));
  noteNode.textContent=others.length?"Available to request · Other currencies: "+others.join(" · "):"Available after pending, approved and completed payouts.";
 }catch(error){console.warn("Could not load creator earnings",error);}
}
window.addEventListener("strimmer:session",()=>{loadFeed();loadConversations();loadCreatorEarnings();updateChatPresence();});
// Also hydrate the inbox if authentication completed before this module attached its listener.
if(signedIn())loadConversations();
window.addEventListener("strimmer:presence",updateChatPresence);
function updateChatPresence(){const node=$("chat-presence-status");if(!node||!activeOtherUser?.id)return;const online=window.StrimmerOnlineUsers?.has(activeOtherUser.id);node.textContent=online?"Online":"Offline";node.classList.toggle("is-online",Boolean(online));}
function sendChatTyping(typing){if(!messageChannel)return;messageChannel.send({type:"broadcast",event:"typing",payload:{user_id:window.StrimmerUser?.id,display_name:window.StrimmerProfile?.display_name||window.StrimmerProfile?.username||"Member",typing}}).catch(()=>{});}
$("chat-message-input").addEventListener("input",()=>{if(!activeConversation)return;const value=$("chat-message-input").value.trim();if(!value){clearTimeout(chatTypingTimer);sendChatTyping(false);return;}if(Date.now()-chatTypingLastSent>1100){sendChatTyping(true);chatTypingLastSent=Date.now();}clearTimeout(chatTypingTimer);chatTypingTimer=setTimeout(()=>sendChatTyping(false),1700);});
window.addEventListener("strimmer:marketplace-refresh",loadFeed);
window.addEventListener("strimmer:profile-updated",loadFeed);
loadFeed();


window.StrimmerStartConversationWithProfile = async function(other){
 if(!signedIn())throw Error("Log in to start a conversation.");
 if(!other?.id || other.id===window.StrimmerUser.id)throw Error("Choose another Strimmer member.");
 const [a,b]=[window.StrimmerUser.id,other.id].sort();
 let {data:conv,error}=await supabase.from("direct_conversations").select("*").eq("user_a",a).eq("user_b",b).maybeSingle();
 if(error)throw error;
 if(!conv){
  const made=await supabase.from("direct_conversations").insert({user_a:a,user_b:b}).select().single();
  if(made.error&&made.error.code!=="23505")throw made.error;
  if(made.data)conv=made.data;
  else {const again=await supabase.from("direct_conversations").select("*").eq("user_a",a).eq("user_b",b).single();if(again.error)throw again.error;conv=again.data;}
 }
 await openConversation(conv,other);await loadConversations();
 window.StrimmerOpenView?.("messages");
 document.getElementById("messages")?.scrollIntoView({behavior:"smooth"});
};


// Dedicated Messages contact picker and invitation flow.
const contactsDialog=$("messages-contacts-modal");
function showContactPicker(){if(!signedIn()){toast("Log in to start a conversation.");return;}contactsDialog?.showModal();}
$("messages-new-chat")?.addEventListener("click",showContactPicker);
$("messages-contacts-close")?.addEventListener("click",()=>contactsDialog?.close());
$("messages-pick-contacts")?.addEventListener("click",async()=>{
 const status=$("messages-contacts-status"),host=$("messages-device-contacts");
 if(!("contacts" in navigator)||typeof navigator.contacts?.select!=="function"){
  status.textContent="Contact access is not supported by this browser. Search Strimmer members above, or invite someone using their phone number from your contacts app.";
  return;
 }
 try{
  status.textContent="Choose contacts to check or invite.";
  const picked=await navigator.contacts.select(["name","tel","email"],{multiple:true});
  if(!picked.length){status.textContent="No contacts selected.";return;}
  host.innerHTML=picked.map((c,i)=>{
   const name=(c.name||[])[0]||"Contact";
   const phone=(c.tel||[])[0]||"";
   const email=(c.email||[])[0]||"";
   return '<article class="messages-device-contact"><span class="messages-contact-avatar">'+esc(initials(name))+'</span><span class="messages-contact-copy"><strong>'+esc(name)+'</strong><small>'+esc(phone||email||"Contact")+'</small></span><button type="button" class="btn btn-outline" data-find-contact="'+i+'">Find</button><button type="button" class="btn btn-gold" data-invite-contact="'+i+'">Invite</button></article>';
  }).join("");
  host._selectedContacts=picked;
  status.textContent=picked.length+" contact"+(picked.length===1?"":"s")+" selected. Contacts are not uploaded to Strimmer.";
 }catch(error){if(error.name!=="AbortError")status.textContent="Could not open contacts. You can search for a Strimmer member instead.";}
});
$("messages-device-contacts")?.addEventListener("click",e=>{
 const button=e.target.closest("[data-find-contact]");if(!button)return;
 const contact=$("messages-device-contacts")._selectedContacts?.[Number(button.dataset.findContact)];if(!contact)return;
 $("messages-member-search").value=(contact.name||[])[0]||"";
 $("messages-member-search").dispatchEvent(new Event("input",{bubbles:true}));
});
$("messages-device-contacts")?.addEventListener("click",async e=>{
 const button=e.target.closest("[data-invite-contact]");if(!button)return;
 const contact=$("messages-device-contacts")._selectedContacts?.[Number(button.dataset.inviteContact)];if(!contact)return;
 const name=(contact.name||[])[0]||"there";
 const inviteUrl="https://strimmer.blackorganization.org/";
 const message="Hi "+name+"! Join me on Strimmer to connect and chat: "+inviteUrl;
 const phone=(contact.tel||[])[0]||"";
 try{
  if(navigator.share)await navigator.share({title:"Join me on Strimmer",text:message,url:inviteUrl});
  else if(phone)window.location.href="sms:"+encodeURIComponent(phone)+"?body="+encodeURIComponent(message);
  else {await navigator.clipboard.writeText(message);toast("Invitation copied. Share it with your contact.");}
 }catch(error){if(error.name!=="AbortError")toast("Could not share the invitation.");}
});
let memberSearchTimer=null;
$("messages-member-search")?.addEventListener("input",()=>{
 clearTimeout(memberSearchTimer);
 const term=$("messages-member-search").value.trim();
 const host=$("messages-member-results");
 if(term.length<2){host.innerHTML='<p class="social-empty">Enter at least 2 characters to search.</p>';return;}
 memberSearchTimer=setTimeout(async()=>{
  if(!signedIn())return;
  host.innerHTML='<p class="social-empty">Searching Strimmer…</p>';
  try{
   const safe=term.replace(/[,%()]/g," ").trim();
   const {data,error}=await supabase.from("profiles").select("id,username,display_name,avatar_url,is_business,business_name,business_category").or("username.ilike.%"+safe+"%,display_name.ilike.%"+safe+"%").neq("id",window.StrimmerUser.id).limit(20);
   if(error)throw error;
   if(!data?.length){host.innerHTML='<p class="social-empty">No Strimmer member found. Choose a contact above and invite them.</p>';return;}
   host.innerHTML=data.map(p=>'<button type="button" class="messages-member-result" data-member-id="'+esc(p.id)+'"><span class="messages-contact-avatar">'+(p.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="">':esc(initials(p.display_name||p.username)))+'</span><span><strong>'+esc(p.display_name||p.username)+'</strong><small>@'+esc(p.username||"member")+'</small></span><b>Message</b></button>').join("");
   host._members=new Map(data.map(p=>[p.id,p]));
  }catch(error){host.innerHTML='<p class="social-empty">'+esc(error.message||"Member search failed.")+'</p>';}
 },250);
});
$("messages-member-results")?.addEventListener("click",async e=>{
 const row=e.target.closest("[data-member-id]");if(!row)return;
 const other=$("messages-member-results")._members?.get(row.dataset.memberId);if(!other)return;
 try{await window.StrimmerStartConversationWithProfile(other);contactsDialog?.close();$("messages-member-search").value="";$("messages-member-results").innerHTML='<p class="social-empty">Search for a Strimmer member.</p>';}
 catch(error){toast(error.message||"Could not open conversation.");}
});
