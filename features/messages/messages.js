/* Strimmer Messages module.
 * Mount with: StrimmerMessages.init(root, { supabase, user, onOpenProfile })
 * Requires the authenticated Supabase client and StrimmerUser supplied by the app shell.
 */
(function(global){
  "use strict";
  const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const initials=value=>String(value||"S").trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase()||"S";
  function init(root,services={}){
    if(!root)throw new Error("Messages needs a mounted root element.");
    const db=services.supabase||global.StrimmerSupabase;
    const user=services.user||global.StrimmerUser;
    if(!db)throw new Error("The Strimmer Supabase client is not available.");
    const q=s=>root.querySelector(s),list=q("[data-msg-list]"),history=q("[data-msg-history]"),heading=q("[data-msg-heading]"),form=q("[data-msg-form]"),input=q("[data-msg-input]"),send=q("[data-msg-send]"),status=q("[data-msg-status]"),dialog=q("[data-msg-dialog]");
    let active=null,other=null,channel=null,disposed=false,searchTimer=null;
    const cleanups=[];
    const listen=(node,event,fn)=>{node?.addEventListener(event,fn);cleanups.push(()=>node?.removeEventListener(event,fn));};
    const say=message=>{if(status)status.textContent=message||"";};
    const signedIn=()=>Boolean((services.user||global.StrimmerUser)?.id);
    async function loadConversations(){
      if(!signedIn()){list.innerHTML='<p class="str-messages__empty">Sign in to see your conversations.</p>';return;}
      const uid=(services.user||global.StrimmerUser).id;
      const {data:conversations,error}=await db.from("direct_conversations").select("*").or("user_a.eq."+uid+",user_b.eq."+uid).order("last_message_at",{ascending:false});
      if(error)throw error;
      if(!conversations?.length){list.innerHTML='<p class="str-messages__empty">No conversations yet. Start a new chat.</p>';return;}
      const otherIds=[...new Set(conversations.map(c=>c.user_a===uid?c.user_b:c.user_a))];
      const [profilesResult,messagesResult]=await Promise.all([
        db.from("profiles").select("id,username,display_name,avatar_url,is_business").in("id",otherIds),
        db.from("direct_messages").select("conversation_id,body,message_type,created_at").in("conversation_id",conversations.map(c=>c.id)).order("created_at",{ascending:false}).limit(300)
      ]);
      if(profilesResult.error)throw profilesResult.error;
      const profiles=new Map((profilesResult.data||[]).map(p=>[p.id,p]));
      const latest=new Map();(messagesResult.data||[]).forEach(m=>{if(!latest.has(m.conversation_id))latest.set(m.conversation_id,m);});
      list.innerHTML=conversations.map(c=>{
        const id=c.user_a===uid?c.user_b:c.user_a,p=profiles.get(id)||{},last=latest.get(c.id),name=p.display_name||p.username||"Strimmer member";
        const preview=last?(last.message_type==="image"?"Photo":last.message_type==="video"?"Video":last.message_type==="voice"?"Voice message":last.body||"Attachment"):"Start your conversation";
        return '<button type="button" class="str-messages__conversation '+(active?.id===c.id?"is-active":"")+'" data-msg-conversation="'+escapeHtml(c.id)+'" data-msg-other="'+escapeHtml(id)+'"><span class="str-messages__avatar">'+(p.avatar_url?'<img src="'+escapeHtml(p.avatar_url)+'" alt="">':escapeHtml(initials(name)))+'</span><span class="str-messages__conversation-copy"><strong>'+escapeHtml(name)+'</strong><small>'+escapeHtml(preview)+'</small></span></button>';
      }).join("");
    }
    async function loadHistory(){
      if(!active)return;
      const {data,error}=await db.from("direct_messages").select("id,sender_id,body,message_type,created_at,deleted_at").eq("conversation_id",active.id).order("created_at",{ascending:true}).limit(150);
      if(error)throw error;
      history.innerHTML=(data||[]).map(m=>'<article class="str-messages__bubble '+(m.sender_id===(services.user||global.StrimmerUser)?.id?"is-mine":"")+'">'+(m.deleted_at?'<em>Message deleted</em>':escapeHtml(m.body||({image:"Photo",video:"Video",voice:"Voice message",file:"Attachment"}[m.message_type]||"Message")))+'<time>'+new Date(m.created_at).toLocaleString()+'</time></article>').join("")||'<p class="str-messages__empty">This is the beginning of your conversation.</p>';
      history.scrollTop=history.scrollHeight;
    }
    async function openConversation(conversation,profile){
      active=conversation;other=profile;
      heading.innerHTML='<span class="str-messages__avatar">'+(profile.avatar_url?'<img src="'+escapeHtml(profile.avatar_url)+'" alt="">':escapeHtml(initials(profile.display_name||profile.username)))+'</span><span><strong>'+escapeHtml(profile.display_name||profile.username||"Member")+'</strong><small>@'+escapeHtml(profile.username||"member")+'</small></span>';
      input.disabled=false;send.disabled=false;
      await loadHistory();await loadConversations();
      if(channel)await db.removeChannel(channel);
      channel=db.channel("strimmer-feature-messages-"+conversation.id).on("postgres_changes",{event:"*",schema:"public",table:"direct_messages",filter:"conversation_id=eq."+conversation.id},()=>loadHistory().catch(e=>say(e.message))).subscribe();
    }
    async function beginChat(profile){
      if(!signedIn())throw new Error("Sign in before starting a conversation.");
      const uid=(services.user||global.StrimmerUser).id;if(profile.id===uid)throw new Error("Choose another member.");
      const [a,b]=[uid,profile.id].sort();
      let {data:conversation,error}=await db.from("direct_conversations").select("*").eq("user_a",a).eq("user_b",b).maybeSingle();
      if(error)throw error;
      if(!conversation){const made=await db.from("direct_conversations").insert({user_a:a,user_b:b}).select().single();if(made.error&&made.error.code!=="23505")throw made.error;if(made.data)conversation=made.data;else{const again=await db.from("direct_conversations").select("*").eq("user_a",a).eq("user_b",b).single();if(again.error)throw again.error;conversation=again.data;}}
      await openConversation(conversation,profile);dialog.close();
    }
    listen(list,"click",async e=>{const row=e.target.closest("[data-msg-conversation]");if(!row)return;try{const [c,p]=await Promise.all([db.from("direct_conversations").select("*").eq("id",row.dataset.msgConversation).single(),db.from("profiles").select("id,username,display_name,avatar_url,is_business").eq("id",row.dataset.msgOther).single()]);if(c.error)throw c.error;if(p.error)throw p.error;await openConversation(c.data,p.data);}catch(err){say(err.message);}});
    listen(q("[data-msg-search]"),"input",e=>{const term=e.target.value.toLowerCase();list.querySelectorAll("[data-msg-conversation]").forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(term));});
    listen(form,"submit",async e=>{e.preventDefault();if(!active||!signedIn())return;const body=input.value.trim();if(!body)return;send.disabled=true;try{const {error}=await db.from("direct_messages").insert({conversation_id:active.id,sender_id:(services.user||global.StrimmerUser).id,body,message_type:"text"});if(error)throw error;input.value="";say("Message sent.");await loadHistory();await loadConversations();}catch(err){say(err.message||"Message could not be sent.");}finally{send.disabled=false;input.focus();}});
    listen(q("[data-msg-new]"),"click",()=>{if(!signedIn()){say("Sign in before starting a conversation.");return;}dialog.showModal();q("[data-msg-member-search]").focus();});
    listen(q("[data-msg-member-search]"),"input",e=>{clearTimeout(searchTimer);const term=e.target.value.trim().replace(/^@/,"");const host=q("[data-msg-member-results]");if(term.length<2){host.innerHTML='<p class="str-messages__empty">Enter at least two characters.</p>';return;}searchTimer=setTimeout(async()=>{try{const {data,error}=await db.from("profiles").select("id,username,display_name,avatar_url,is_business").ilike("username","%"+term+"%").neq("id",(services.user||global.StrimmerUser).id).limit(12);if(error)throw error;host.innerHTML=(data||[]).map(p=>'<button type="button" class="str-messages__member" data-msg-member="'+escapeHtml(p.id)+'"><span class="str-messages__avatar">'+(p.avatar_url?'<img src="'+escapeHtml(p.avatar_url)+'" alt="">':escapeHtml(initials(p.display_name||p.username)))+'</span><span><strong>'+escapeHtml(p.display_name||p.username)+'</strong><small>@'+escapeHtml(p.username||"member")+'</small></span></button>').join("")||'<p class="str-messages__empty">No matching members found.</p>';host._profiles=new Map((data||[]).map(p=>[p.id,p]));}catch(err){host.textContent=err.message;}},250);});
    listen(q("[data-msg-member-results]"),"click",async e=>{const button=e.target.closest("[data-msg-member]");if(!button)return;try{await beginChat(q("[data-msg-member-results]")._profiles.get(button.dataset.msgMember));}catch(err){say(err.message);}});
    if(signedIn())loadConversations().catch(e=>say(e.message));
    const onSession=()=>loadConversations().catch(e=>say(e.message));global.addEventListener("strimmer:session",onSession);
    return async function destroy(){disposed=true;clearTimeout(searchTimer);global.removeEventListener("strimmer:session",onSession);cleanups.forEach(fn=>fn());if(channel)await db.removeChannel(channel);};
  }
  global.StrimmerMessages=Object.freeze({init});
})(window);
