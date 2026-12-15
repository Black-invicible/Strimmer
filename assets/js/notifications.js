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
  if(!("Notification" in window)||Notification.permission!=="granted"||document.visibilityState==="visible")return;
  try{
   const registration=await navigator.serviceWorker?.ready;
   if(registration?.showNotification)await registration.showNotification(item.title||"Strimmer",{
    body:item.body||"You have a new notification.",
    icon:"/assets/icons/strimmer.svg",
    badge:"/assets/icons/strimmer.svg",
    tag:"strimmer-"+item.id,
    data:{url:item.target_type==="group"?"/#groups":(["conversation","message"].includes(item.target_type)?"/#messages":"/#home-feed")},
    renotify:false
   });
   else new Notification(item.title||"Strimmer",{body:item.body||"You have a new notification."});
  }catch(error){console.debug("Browser alert unavailable",error);}
 }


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
  if(error){console.warn("Notifications could not load",error);return;}rows=data||[];render();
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
  else if(item?.target_type==="creator-studio")window.StrimmerOpenView?.("creator-studio");
  else if(["conversation","message"].includes(item?.target_type))window.StrimmerOpenView?.("messages");
  else window.StrimmerOpenView?.("home-feed");
 });
 window.addEventListener("strimmer:session",e=>{if(e.detail?.user){load();subscribe();updateBrowserNotificationStatus();}else{rows=[];render();if(channel){db.removeChannel(channel);channel=null;}}});
 if(window.StrimmerUser){load();subscribe();}
})();
