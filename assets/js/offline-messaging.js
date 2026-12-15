/* Strimmer offline message outbox. Text and stickers only; media uploads still require a connection. */
(()=>{
 const handlers=new Map();let flushing=false;
 const userId=()=>window.StrimmerUser?.id||null;
 const key=()=>userId()?"strimmer-offline-outbox:v1:"+userId():null;
 const read=()=>{const k=key();if(!k)return[];try{const value=JSON.parse(localStorage.getItem(k)||"[]");return Array.isArray(value)?value:[];}catch{return[];}};
 const write=items=>{const k=key();if(!k)return;try{localStorage.setItem(k,JSON.stringify(items));}catch(error){console.warn("Strimmer outbox storage is full",error);throw new Error("This device could not save the message offline. Free up browser storage and try again.");}};
 const emit=()=>window.dispatchEvent(new CustomEvent("strimmer:outbox-updated"));
 const isTransient=e=>{const status=Number(e?.status||e?.statusCode||0),message=String(e?.message||e||"").toLowerCase();return !navigator.onLine||status===0||status>=500||/failed to fetch|network|timeout|connection|load failed|offline/.test(message);};
 async function enqueue(scope,scopeId,payload){
  if(!userId())throw new Error("Sign in before saving a message.");
  const items=read();items.push({id:crypto.randomUUID(),scope,scope_id:scopeId,user_id:userId(),payload,queued_at:new Date().toISOString()});write(items);emit();return true;
 }
 async function flush(scope=null){
  if(flushing||!navigator.onLine||!userId())return;
  flushing=true;
  try{
   let items=read(),remaining=[...items];
   for(const item of items){
    if(item.user_id!==userId()||(scope&&item.scope!==scope))continue;
    const handler=handlers.get(item.scope);if(!handler)continue;
    try{await handler(item);remaining=remaining.filter(x=>x.id!==item.id);write(remaining);emit();}
    catch(error){console.warn("Offline message remains queued",error);break;}
   }
  }finally{flushing=false;emit();}
 }
 function register(scope,handler){handlers.set(scope,handler);if(navigator.onLine)flush(scope);}
 function pending(scope,scopeId){return read().filter(x=>x.scope===scope&&x.scope_id===scopeId&&x.user_id===userId());}
 window.StrimmerOutbox={enqueue,flush,register,pending,isTransient};
 window.addEventListener("online",()=>{emit();flush();});
 window.addEventListener("offline",emit);
 window.addEventListener("strimmer:session",()=>{emit();flush();});
 window.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")flush();});
})();
