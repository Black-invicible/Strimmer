// Strimmer persistent audio player for published Audio and Music creations.
(() => {
 const audio=document.getElementById("strimmer-audio");
 const panel=document.getElementById("audio-player");
 if(!audio||!panel)return;
 const $=id=>document.getElementById(id);
 const title=$("player-title"),creator=$("player-creator"),toggle=$("player-toggle");
 const seek=$("player-seek"),currentTime=$("player-current-time"),duration=$("player-duration");
 const queuePanel=$("player-queue"),queueToggle=$("player-queue-toggle");
 let queue=[],index=-1,shuffle=false,repeat=false,loading=false;
 const time=value=>{if(!Number.isFinite(value))return "0:00";const mins=Math.floor(value/60),secs=Math.floor(value%60);return mins+":"+String(secs).padStart(2,"0");};
 function updateButton(){toggle.textContent=audio.paused?"▶":"Ⅱ";toggle.setAttribute("aria-label",audio.paused?"Play":"Pause");}
 function drawQueue(){
  queuePanel.innerHTML=queue.map((item,i)=>'<button type="button" class="player-queue-item '+(i===index?"current":"")+'" data-queue-index="'+i+'"><span>'+escapeText(item.title)+'</span><span>'+escapeText(item.creator)+'</span></button>').join("");
 }
 function escapeText(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
 async function loadTrack(nextIndex,autoplay=true){
  if(!queue.length)return;
  index=(nextIndex+queue.length)%queue.length;
  const item=queue[index];loading=true;panel.classList.remove("hidden");
  title.textContent=item.title||"Untitled track";creator.textContent=item.creator||"Strimmer creator";
  $("player-art").textContent=item.category==="Music"?"♫":"◖";
  seek.value=0;currentTime.textContent="0:00";duration.textContent="0:00";
  drawQueue();
  try{
   const url=await window.StrimmerGetPublishedFile(item);
   if(!url)throw new Error("This track has no playable file.");
   audio.src=url;audio.load();
   if(autoplay)await audio.play();
  }catch(error){
   updateButton();
   if(error.name!=="NotAllowedError")window.showToast?.(error.message||"This track could not be played.");
  }finally{loading=false;updateButton();}
 }
 window.StrimmerPlayCreation=async id=>{
  const tracks=window.StrimmerGetPlayableCreations?.()||[];
  const found=tracks.find(item=>String(item.id)===String(id));
  if(!found){window.showToast?.("This audio track is not available to play.");return;}
  queue=tracks;await loadTrack(queue.findIndex(item=>String(item.id)===String(id)),true);
 };
 function nextTrack(){
  if(!queue.length)return;
  if(shuffle&&queue.length>1){let next=index;while(next===index)next=Math.floor(Math.random()*queue.length);loadTrack(next);}
  else loadTrack(index+1);
 }
 $("player-toggle").addEventListener("click",async()=>{
  if(!audio.src){if(queue.length)await loadTrack(Math.max(0,index));return;}
  if(audio.paused){try{await audio.play();}catch(error){window.showToast?.(error.message||"Playback could not start.");}}
  else audio.pause();
  updateButton();
 });
 $("player-next").addEventListener("click",nextTrack);
 $("player-previous").addEventListener("click",()=>{if(audio.currentTime>3)audio.currentTime=0;else loadTrack(index-1);});
 $("player-shuffle").addEventListener("click",event=>{shuffle=!shuffle;event.currentTarget.classList.toggle("active",shuffle);event.currentTarget.setAttribute("aria-pressed",String(shuffle));});
 $("player-repeat").addEventListener("click",event=>{repeat=!repeat;audio.loop=repeat;event.currentTarget.classList.toggle("active",repeat);event.currentTarget.setAttribute("aria-pressed",String(repeat));});
 $("player-volume").addEventListener("input",event=>{audio.volume=Number(event.target.value);});
 seek.addEventListener("input",()=>{if(Number.isFinite(audio.duration)&&audio.duration>0)audio.currentTime=(Number(seek.value)/1000)*audio.duration;});
 audio.addEventListener("loadedmetadata",()=>{duration.textContent=time(audio.duration);});
 audio.addEventListener("timeupdate",()=>{currentTime.textContent=time(audio.currentTime);if(Number.isFinite(audio.duration)&&audio.duration>0)seek.value=Math.round(audio.currentTime/audio.duration*1000);});
 audio.addEventListener("play",updateButton);audio.addEventListener("pause",updateButton);
 audio.addEventListener("ended",()=>{if(!repeat)nextTrack();});
 audio.addEventListener("error",()=>{if(!loading&&audio.src)window.showToast?.("This track could not be streamed. Try again in a moment.");});
 queueToggle.addEventListener("click",()=>{const hidden=queuePanel.classList.toggle("hidden");queueToggle.setAttribute("aria-expanded",String(!hidden));});
 queuePanel.addEventListener("click",event=>{const button=event.target.closest("[data-queue-index]");if(button)loadTrack(Number(button.dataset.queueIndex));});
 $("player-close").addEventListener("click",()=>{audio.pause();audio.removeAttribute("src");audio.load();panel.classList.add("hidden");queuePanel.classList.add("hidden");});
 audio.volume=0.8;
})();
