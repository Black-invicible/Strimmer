// Strimmer in-app notifications for private messages, groups and public interactions.
(() => {
 const db=window.StrimmerSupabase,$=id=>document.getElementById(id);
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let channel=null,rows=[];

 const browserStatus=$("browser-notification-status"),browserEnable=$("enable-browser-notifications");
 function updateBrowserNotificationStatus(){
  if(!("Notification" in window)){browserStatus.textContent="This browser does not support notifications.";browserEnable.disabled=true;return;}
  if(Notification.permission==="granted"){browserStatus.textContent="Browser alerts are enabled on this device.";browserEnable.textContent="Browser alerts enabled";browserEnable.disabled=true;}
  else if(Notification.permission==="denied"){browserStatus.textContent="Notifications are blocked in browser settings. Allow them there to enable alerts.";browserEnable.textContent="Notifications blocked";browserEnable.disabled=true;}
  else{browserStatus.textContent="Allow browser notifications to receive alerts while Strimmer is running in the background.";browserEnable.textContent="Enable browser alerts";browserEnable.disabled=false;}
 }
 async function enableBrowserNotifications(){
  if(!("Notification" in window))return updateBrowserNotificationStatus();
  try{const permission=await Notification.requestPermission();updateBrowserNotificationStatus();if(permission==="granted")window.showToast?.("Browser alerts enabled on this device.");}
  catch(error){browserStatus.textContent="Could not request notification permission. Check your browser settings.";}
 }
 browserEnable?.addEventListener("click",enableBrowserNotifications);
 updateBrowserNotificationStatus();
 async function showBrowserAlert(item){
  if(!("Notification" in window)||Notification.permission!=="granted"||document.visibilityState==="visible"||!pushPrefs[pushCategory(item)])return;
  try{
   const registration=await navigator.serviceWorker?.ready;
   if(registration?.showNotification)await registration.showNotification(item.title||"Strimmer",{
    body:item.body||"You have a new notification.",
    icon:"/assets/icons/strimmer.svg",
    badge:"/assets/icons/strimmer.svg",
    tag:"strimmer-"+item.id,
    data:{url:item.target_type==="group"?"/#groups":(["conversation","message"].includes(item.target_type)?"/#messages":(["art-auction","art-payout"].includes(item.target_type)?"/#art-auctions":"/#home-feed"))},
    renotify:false
   });
   else new Notification(item.title||"Strimmer",{body:item.body||"You have a new notification."});
  }catch(error){console.debug("Browser alert unavailable",error);}
 }



 const pushPrefs={private_messages:true,group_messages:true,social_activity:true,account_alerts:true};
 const prefIds={private_messages:"pref-private-messages",group_messages:"pref-group-messages",social_activity:"pref-social-activity",account_alerts:"pref-account-alerts"};
 const pushDeviceStatus=$("push-device-status"),pushDeviceList=$("push-device-list"),registerPushButton=$("register-push-device");
 const vapidPublicKey=window.STRIMMER_VAPID_PUBLIC_KEY||"BNk43AcJm-acHfrKyV-SOYwkkCgmptYJ_zKAKre5cPnhOvcgeffSNzxu1edw83tIlC_a8SlPwzllfaWfoTPCdj0";
 function pushCategory(item){if(["conversation","message"].includes(item?.target_type))return"private_messages";if(item?.target_type==="group")return"group_messages";if(["security","account","auth","art-auction","art-payout"].includes(item?.target_type))return"account_alerts";return"social_activity";}
 function syncPreferenceInputs(){for(const [key,id] of Object.entries(prefIds)){const el=$(id);if(el)el.checked=pushPrefs[key];}}
 async function loadPushSettings(){
  const user=window.StrimmerUser;if(!user)return;
  const [prefResult,deviceResult]=await Promise.all([
   db.from("strimmer_notification_preferences").select("*").eq("user_id",user.id).maybeSingle(),
   db.from("strimmer_push_subscriptions").select("id,device_label,created_at,last_used_at").eq("user_id",user.id).order("created_at",{ascending:false})
  ]);
  if(prefResult.data)Object.assign(pushPrefs,prefResult.data);
  syncPreferenceInputs();
  if(deviceResult.error){pushDeviceList.textContent="Could not load registered devices.";console.warn(deviceResult.error);}
  else pushDeviceList.innerHTML=(deviceResult.data||[]).map(d=>'<div class="push-device-row"><span>'+esc(d.device_label||"This device")+'</span><button type="button" data-remove-push-device="'+d.id+'">Remove</button></div>').join("")||'<small>No push devices registered yet.</small>';
  if(!vapidPublicKey){pushDeviceStatus.textContent="Push delivery is not activated yet: the server VAPID public key and private secret still need to be configured.";registerPushButton.disabled=true;}
  else{pushDeviceStatus.textContent=(deviceResult.data||[]).length+" device(s) registered.";registerPushButton.disabled=!("PushManager" in window)||Notification.permission!=="granted";}
 }
 async function savePushPreference(key,value){
  const user=window.StrimmerUser;if(!user)return;
  pushPrefs[key]=value;
  const {error}=await db.from("strimmer_notification_preferences").upsert({user_id:user.id,...pushPrefs,updated_at:new Date().toISOString()},{onConflict:"user_id"});
  if(error){pushPrefs[key]=!value;syncPreferenceInputs();window.showToast?.(error.message);}
 }
 function decodeVapidKey(base64){const padding="=".repeat((4-base64.length%4)%4);const raw=atob((base64+padding).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
 async function registerPushDevice(){
  const user=window.StrimmerUser;if(!user||!vapidPublicKey)return;
  if(!("serviceWorker" in navigator)||!("PushManager" in window)){pushDeviceStatus.textContent="This browser does not support Web Push.";return;}
  try{
   const permission=Notification.permission==="granted"?"granted":await Notification.requestPermission();
   if(permission!=="granted"){pushDeviceStatus.textContent="Notification permission was not granted.";return;}
   const registration=await navigator.serviceWorker.ready;
   const subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeVapidKey(vapidPublicKey)});
   const json=subscription.toJSON();
   const {error}=await db.from("strimmer_push_subscriptions").upsert({user_id:user.id,endpoint:json.endpoint,subscription:json,device_label:/Android|iPhone|iPad/i.test(navigator.userAgent)?"Mobile device":"Desktop browser",updated_at:new Date().toISOString(),last_used_at:new Date().toISOString()},{onConflict:"endpoint"});
   if(error)throw error;
   pushDeviceStatus.textContent="This device is registered for push notifications.";
   await loadPushSettings();
  }catch(error){console.error("Push device registration failed",error);pushDeviceStatus.textContent=error.message||"Could not register this device.";}
 }
 registerPushButton?.addEventListener("click",registerPushDevice);
 for(const [key,id] of Object.entries(prefIds))$(id)?.addEventListener("change",e=>savePushPreference(key,e.target.checked));
 pushDeviceList?.addEventListener("click",async e=>{
  const button=e.target.closest("[data-remove-push-device]");if(!button)return;
  const {error}=await db.from("strimmer_push_subscriptions").delete().eq("id",button.dataset.removePushDevice).eq("user_id",window.StrimmerUser?.id);
  if(error){window.showToast?.(error.message);return;}
  await loadPushSettings();window.showToast?.("Push device removed.");
 });

 const toneKey="strimmer-notification-tone";
 const tones=["classic","bell","digital","soft","off"];
 function selectedTone(){const v=localStorage.getItem(toneKey)||"classic";return tones.includes(v)?v:"classic";}
 function playTone(){
  const tone=selectedTone();if(tone==="off")return;
  const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return;
  try{
   const ctx=new AudioCtx(),now=ctx.currentTime;
   const patterns={classic:[[660,0],[880,.13]],bell:[[880,0],[1175,.18],[880,.36]],digital:[[740,0],[740,.09],[990,.18]],soft:[[523,0],[659,.2]]};
   (patterns[tone]||patterns.classic).forEach(([freq,delay])=>{
    const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=tone==="digital"?"square":"sine";osc.frequency.value=freq;
    gain.gain.setValueAtTime(.0001,now+delay);gain.gain.exponentialRampToValueAtTime(.12,now+delay+.015);gain.gain.exponentialRampToValueAtTime(.0001,now+delay+.2);
    osc.connect(gain);gain.connect(ctx.destination);osc.start(now+delay);osc.stop(now+delay+.22);
   });
   setTimeout(()=>ctx.close(),1200);
  }catch(e){console.debug("Notification tone unavailable",e);}
 }

 window.StrimmerPlayNotificationTone=playTone;
 function render(){
  const unread=rows.filter(n=>!n.is_read).length;
  $("notification-count").textContent=unread>99?"99+":String(unread);
  $("notification-count").classList.toggle("hidden",!unread);
  $("notifications-list").innerHTML=rows.length?rows.map(n=>'<button type="button" class="notification-item '+(n.is_read?"":"unread")+'" data-notification-id="'+n.id+'" data-target-type="'+esc(n.target_type||"")+'"><span class="notification-dot"></span><span><strong>'+esc(n.title)+'</strong><small>'+esc(n.body||"")+'</small><time>'+new Date(n.created_at).toLocaleString()+'</time></span></button>').join(""):'<p class="social-empty">You are all caught up. New messages and reactions will appear here.</p>';
 }
 async function load(){
  const user=window.StrimmerUser;if(!user){rows=[];render();return;}
  const {data,error}=await db.from("strimmer_notifications").select("*").eq("recipient_id",user.id).order("created_at",{ascending:false}).limit(50);
  if(error){console.warn("Notifications could not load",error);return;}rows=data||[];render();await loadPushSettings();
 }
 function subscribe(){
  if(channel)db.removeChannel(channel);
  const user=window.StrimmerUser;if(!user)return;
  channel=db.channel("strimmer-notifications-"+user.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"strimmer_notifications",filter:"recipient_id=eq."+user.id},payload=>{rows=[payload.new,...rows].slice(0,50);render();showBrowserAlert(payload.new);}).subscribe();
 }
 const panel=$("notifications-panel"),toggle=$("notifications-toggle");
 const toneControl=$("notification-tone");
 if(toneControl){toneControl.value=selectedTone();toneControl.addEventListener("change",()=>{localStorage.setItem(toneKey,toneControl.value);if(toneControl.value!=="off")playTone();});}
 function closePanel(){panel.classList.add("hidden");}
 $("notifications-close").addEventListener("click",closePanel);
 toggle.addEventListener("click",()=>{panel.classList.toggle("hidden");if(!panel.classList.contains("hidden"))load();});
 document.addEventListener("pointerdown",e=>{if(panel.classList.contains("hidden"))return;if(!panel.contains(e.target)&&!toggle.contains(e.target))closePanel();});
 document.addEventListener("keydown",e=>{if(e.key==="Escape")closePanel();});
 $("notifications-read-all").addEventListener("click",async()=>{
  const user=window.StrimmerUser;if(!user)return;
  const {error}=await db.from("strimmer_notifications").update({is_read:true}).eq("recipient_id",user.id).eq("is_read",false);
  if(error){window.showToast?.(error.message);return;}rows=rows.map(n=>({...n,is_read:true}));render();
 });
 $("notifications-list").addEventListener("click",async e=>{
  const b=e.target.closest("[data-notification-id]");if(!b)return;
  const item=rows.find(n=>n.id===b.dataset.notificationId);
  if(item&&!item.is_read){await db.from("strimmer_notifications").update({is_read:true}).eq("id",item.id);item.is_read=true;render();}
  $("notifications-panel").classList.add("hidden");
  if(item?.target_type==="group")window.StrimmerOpenView?.("groups");
  else if(item?.target_type==="art-auction")window.StrimmerOpenView?.("art-auctions");
  else if(item?.target_type==="art-payout")window.StrimmerOpenView?.("art-auctions");
  else if(item?.target_type==="creator-studio")window.StrimmerOpenView?.("creator-studio");
  else if(["conversation","message"].includes(item?.target_type))window.StrimmerOpenView?.("messages");
  else window.StrimmerOpenView?.("home-feed");
 });
 window.addEventListener("strimmer:session",e=>{if(e.detail?.user){load();subscribe();updateBrowserNotificationStatus();loadPushSettings();}else{rows=[];render();pushDeviceList.innerHTML="";if(channel){db.removeChannel(channel);channel=null;}}});
 if(window.StrimmerUser){load();subscribe();}
})();
