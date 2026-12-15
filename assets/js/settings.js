// Strimmer Settings and Tools: account preferences and business discovery.
(() => {
 const $=id=>document.getElementById(id);
 const db=()=>window.StrimmerSupabase;
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const prefs={
  tone:["strimmer-notification-tone","classic"],
  density:["strimmer-density","comfortable"],
  motion:["strimmer-reduced-motion","no"],
  notifications:["strimmer-notifications-enabled","yes"],
  presence:["strimmer-online-status","yes"],
  receipts:["strimmer-read-receipts","yes"]
 };
 const read=(key,fallback)=>{try{return localStorage.getItem(key)||fallback;}catch{return fallback;}};
 const write=(key,value)=>{try{localStorage.setItem(key,value);}catch{}};
 function applyPrefs(){
  document.body.classList.toggle("strimmer-compact",read(prefs.density[0],prefs.density[1])==="compact");
  document.body.classList.toggle("strimmer-reduced-motion",read(prefs.motion[0],prefs.motion[1])==="yes");
  const tone=$("settings-tone");if(tone)tone.value=read(prefs.tone[0],prefs.tone[1]);
  const density=$("settings-density");if(density)density.value=read(prefs.density[0],prefs.density[1]);
  const motion=$("settings-reduced-motion");if(motion)motion.checked=read(prefs.motion[0],prefs.motion[1])==="yes";
  const notifications=$("settings-notifications");if(notifications)notifications.checked=read(prefs.notifications[0],prefs.notifications[1])==="yes";
  const presence=$("settings-online-status");if(presence)presence.checked=read(prefs.presence[0],prefs.presence[1])==="yes";
  const receipts=$("settings-read-receipts");if(receipts)receipts.checked=read(prefs.receipts[0],prefs.receipts[1])==="yes";
 }
 function bind(id,key,convert=v=>v){const el=$(id);if(!el)return;el.addEventListener("change",()=>{write(key,convert(el.checked??el.value));applyPrefs();if(key===prefs.tone[0]&&el.value!=="off")window.StrimmerPlayNotificationTone?.();});}
 bind("settings-tone",prefs.tone[0]);bind("settings-density",prefs.density[0]);bind("settings-reduced-motion",prefs.motion[0],v=>v?"yes":"no");bind("settings-notifications",prefs.notifications[0],v=>v?"yes":"no");bind("settings-online-status",prefs.presence[0],v=>v?"yes":"no");bind("settings-read-receipts",prefs.receipts[0],v=>v?"yes":"no");
 applyPrefs();
 window.StrimmerLoadSettings=async()=>{
  const user=window.StrimmerUser;
  $("settings-account-email").textContent=user?.email||"Sign in to manage your account.";
  if(!user)return;
  const {data,error}=await db().from("profiles").select("is_business,business_name,business_category,business_description,business_phone,business_website").eq("id",user.id).maybeSingle();
  if(error){window.showToast?.(error.message);return;}
  const p=data||{};
  $("business-enabled").checked=!!p.is_business;
  $("business-name").value=p.business_name||"";
  $("business-category").value=p.business_category||"";
  $("business-description").value=p.business_description||"";
  $("business-phone").value=p.business_phone||"";
  $("business-website").value=p.business_website||"";
 };
 $("settings-signout").addEventListener("click",async()=>{
  if(!window.StrimmerUser){window.showToast?.("You are already signed out.");return;}
  const b=$("settings-signout");b.disabled=true;b.textContent="Signing out…";
  try{const {error}=await db().auth.signOut();if(error)throw error;window.showToast?.("You have signed out of Strimmer.");}
  catch(e){window.showToast?.(e.message||"Could not sign out.");}
  finally{b.disabled=false;b.textContent="Sign out";}
 });
 $("settings-profile-open").addEventListener("click",()=>window.StrimmerOpenView?.("profile"));
 $("business-profile-form").addEventListener("submit",async e=>{
  e.preventDefault();const user=window.StrimmerUser;if(!user){window.StrimmerHandleAccountClick?.();return;}
  const business_name=$("business-name").value.trim(),is_business=$("business-enabled").checked;
  if(is_business&&!business_name){window.showToast?.("Enter your business name before enabling your business profile.");return;}
  const b=$("business-profile-save");b.disabled=true;b.textContent="Saving…";
  try{
   const payload={is_business,business_name:business_name||null,business_category:$("business-category").value.trim()||null,business_description:$("business-description").value.trim()||null,business_phone:$("business-phone").value.trim()||null,business_website:$("business-website").value.trim()||null,updated_at:new Date().toISOString()};
   const {error}=await db().from("profiles").update(payload).eq("id",user.id);if(error)throw error;
   window.showToast?.(is_business?"Your business profile is now active.":"Your business profile has been turned off.");
   await window.StrimmerLoadTools?.();
  }catch(error){window.showToast?.(error.message||"Could not save your business profile.");}
  finally{b.disabled=false;b.textContent="Save business profile";}
 });
 window.StrimmerLoadTools=async()=>{
  const host=$("business-directory-list");if(!host)return;
  const {data,error}=await db().from("profiles").select("id,username,display_name,avatar_url,is_business,business_name,business_category,business_description,business_website").eq("is_business",true).order("business_name",{ascending:true}).limit(100);
  if(error){host.innerHTML='<p class="social-empty">'+esc(error.message)+'</p>';return;}
  if(!data?.length){host.innerHTML='<p class="social-empty">No public business profiles yet. Create one in Settings.</p>';return;}
  host.innerHTML='<div class="business-directory-list">'+data.map(p=>'<article class="business-directory-card"><strong>'+esc(p.business_name||p.display_name||"Business")+'</strong><small>'+esc(p.business_category||"Business profile")+' · @'+esc(p.username||"member")+'</small><p>'+esc(p.business_description||"Connect with this business on Strimmer.")+'</p>'+(p.business_website?'<a href="'+esc(p.business_website)+'" target="_blank" rel="noopener">Visit website ↗</a>':"")+'<button class="btn btn-gold business-message-btn" type="button" data-username="'+esc(p.username||"")+'">Message business</button></article>').join("")+'</div>';
 };
 $("business-directory-open").addEventListener("click",async()=>{await window.StrimmerLoadTools();$("business-directory-list").scrollIntoView({behavior:"smooth",block:"start"});});
 $("business-directory-refresh").addEventListener("click",()=>window.StrimmerLoadTools());
 $("business-directory-list").addEventListener("click",e=>{
  const b=e.target.closest(".business-message-btn");if(!b)return;
  if(!window.StrimmerUser){window.StrimmerHandleAccountClick?.();return;}
  if(!b.dataset.username){window.showToast?.("This business has no public username for chat.");return;}
  window.StrimmerOpenView?.("messages");$("message-username").value=b.dataset.username;$("new-conversation-form").requestSubmit();
 });
 document.querySelectorAll("[data-tool-view]").forEach(b=>b.addEventListener("click",()=>window.StrimmerOpenView?.(b.dataset.toolView)));
 const click=(id,target)=>$(id)?.addEventListener("click",()=>$(target)?.click());
 click("tool-install-app","install-app-btn");click("settings-install-app","install-app-btn");
 click("tool-about-open","about-strimmer-open");click("settings-about-open","about-strimmer-open");
 click("settings-tour-open","strimmer-tour-open");
 click("tool-feedback-open","feedback-open");click("settings-feedback-open","feedback-open");
 $("tool-feedback-open").addEventListener("click",()=>window.StrimmerOpenView?.("tools"));
 $("settings-feedback-open").addEventListener("click",()=>window.StrimmerOpenView?.("tools"));
 window.addEventListener("strimmer:session",()=>window.StrimmerLoadSettings?.());
})();
