const creations = [
 {id:1,title:"The Weight of Tomorrow",creator:"CT BLACK",category:"Stories",price:2500,likes:128,word:"TOMORROW",style:"linear-gradient(140deg,#6c3850,#171323)",label:"EDITOR'S PICK"},
 {id:2,title:"Midnight Frequencies",creator:"Nora Sounds",category:"Music",price:1800,likes:96,word:"MIDNIGHT",style:"linear-gradient(140deg,#1d4660,#17152d)",label:"NEW RELEASE"},
 {id:3,title:"Fragments of Gold",creator:"Ari Studio",category:"Art",price:5000,likes:74,word:"GOLD",style:"linear-gradient(140deg,#b17b38,#38251f)",label:"FEATURED ART"},
 {id:4,title:"A Mind Still Becoming",creator:"Olive Pages",category:"Ebooks",price:3200,likes:211,word:"BECOMING",style:"linear-gradient(140deg,#52634b,#17251e)",label:"POPULAR"},
 {id:5,title:"Letters I Never Sent",creator:"Mira Writes",category:"Stories",price:0,likes:53,word:"LETTERS",style:"linear-gradient(140deg,#69547d,#242036)",label:"FREE TO READ"},
 {id:6,title:"The Quiet Between",creator:"Echo Room",category:"Audio",price:1200,likes:42,word:"QUIET",style:"linear-gradient(140deg,#315b58,#142625)",label:"AUDIO"},
 {id:7,title:"City of a Thousand Lights",creator:"K. Ade",category:"Ebooks",price:4200,likes:187,word:"CITYLIGHTS",style:"linear-gradient(140deg,#78523d,#271b2c)",label:"TRENDING"},
 {id:8,title:"After the Rain",creator:"Sol Collective",category:"Music",price:2200,likes:89,word:"AFTER RAIN",style:"linear-gradient(140deg,#385b80,#191c35)",label:"JUST DROPPED"}
];
let activeFilter = "All";
let searchTerm = "";
let sortMode = "newest";
const liked = new Set();
const loved = new Set();
let liveCreations = [];
let marketplaceLoaded = false;
let marketplaceError = "";
const grid = document.getElementById("product-grid");
const empty = document.getElementById("empty-state");
const toast = document.getElementById("toast");
let toastTimer;

function showToast(message){
 toast.textContent = message;
 toast.classList.add("show");
 clearTimeout(toastTimer);
 toastTimer = setTimeout(()=>toast.classList.remove("show"),2600);
}
window.showToast=showToast;
// Founder identity is tied to the immutable account UUID, never a user-editable profile field.
window.StrimmerFounderId="c94170e5-7f70-4212-8d15-1bf460f6f2ae";
window.StrimmerIdentityBadge=userId=>String(userId||"")===window.StrimmerFounderId?'<span class="strimmer-founder-badge" title="Original founder of Strimmer">✦ FOUNDER</span>':"";
function formatPrice(price){return price===0?"Free":"₦"+Number(price).toLocaleString("en-NG");}
function renderCreations(){
 const source = marketplaceLoaded ? liveCreations : creations;
 let visible = source.filter(item=>{
  const matchesCategory = activeFilter==="All" || item.category===activeFilter;
  const haystack = (item.title+" "+item.creator+" "+item.category).toLowerCase();
  return matchesCategory && haystack.includes(searchTerm);
 });
 visible = [...visible].sort((a,b)=>{
  if(sortMode==="price-low") return Number(a.price)-Number(b.price);
  if(sortMode==="price-high") return Number(b.price)-Number(a.price);
  if(sortMode==="title") return String(a.title).localeCompare(String(b.title));
  return new Date(b.created_at||0)-new Date(a.created_at||0);
 });
 grid.innerHTML = visible.map(item=>`
  <article class="product-card" data-creation-id="${item.id}">
   <div class="cover" style="background:${item.style}">
    ${item.cover_url ? '<img class="cover-art-image" src="' + escapeHTML(item.cover_url) + '" alt="' + escapeHTML(item.title) + ' cover">':""}
    <span class="cover-tag">${escapeHTML(item.label)}</span>
    <span class="cover-word" ${item.cover_url?"hidden":""}>${escapeHTML(item.word)}</span>
    <div class="cover-actions">
     <button class="round-action ${liked.has(String(item.id))?"liked":""}" data-action="like" data-id="${item.id}" aria-label="Like ${escapeHTML(item.title)}">♥</button>
     <button class="round-action ${loved.has(String(item.id))?"loved":""}" data-action="love" data-id="${item.id}" aria-label="Love ${escapeHTML(item.title)}">♡</button>
     ${item.file_path && ["Audio","Music"].includes(item.category) ? '<button class="round-action" data-action="play" data-id="' + item.id + '" aria-label="Play ' + escapeHTML(item.title) + '" title="Play track">▶</button>' : ""}
    </div>
   </div>
   <button class="view-creation" data-action="details" data-id="${item.id}">Explore creation ↗</button>${item.file_path && ["Stories","Ebooks"].includes(item.category) ? '<button class="view-creation story-fullscreen-shortcut" data-action="fullscreen-reader" data-id="' + item.id + '" title="Open this story directly in full screen">⛶ Read full screen</button>' : ""}<a class="public-story-link" href="/story.html?id=${encodeURIComponent(item.id)}">Public page ↗</a>${item.price>0 && item.file_path ? '<button class="view-creation marketplace-buy" data-action="buy" data-id="' + item.id + '" type="button">Buy securely ↗</button>' : ""}
   <div class="card-body">
    <h3>${escapeHTML(item.title)}</h3>
    <div class="creator-name">by <a class="creator-public-link" href="/creator.html?username=${encodeURIComponent(item.creator_username||"")}">${escapeHTML(item.creator)}</a> · ${escapeHTML(item.category)}</div>
    <div class="card-bottom"><span class="price">${formatPrice(item.price)}</span><span class="card-meta"><span>♥ ${item.likes+(liked.has(String(item.id))?1:0)}</span><span>↗ Gift</span></span></div>
   </div>
  </article>`).join("");
 empty.textContent = marketplaceError || (marketplaceLoaded && liveCreations.length === 0 ? "No creations have been published yet. Check back soon and discover the first releases." : "No creations match your search. Try another title or category.");
 empty.classList.toggle("hidden",visible.length>0);
 const resultCount=document.getElementById("marketplace-result-count");
 if(resultCount) resultCount.textContent=marketplaceLoaded ? visible.length+" published release"+(visible.length===1?"":"s") : "Preview catalogue";
 renderStorefronts(source);
}
function renderStorefronts(source){
 const target=document.getElementById("storefront-grid");
 if(!target)return;
 const creators=new Map();
 source.forEach(item=>{
  const username=String(item.creator_username||"").trim();
  if(!username)return;
  if(!creators.has(username))creators.set(username,{username,name:item.creator||username,items:0,categories:new Set()});
  const store=creators.get(username);store.items++;if(item.category)store.categories.add(item.category);
 });
 const stores=[...creators.values()].sort((a,b)=>b.items-a.items||a.name.localeCompare(b.name));
 const count=document.getElementById("storefront-count");
 if(count)count.textContent=stores.length+" store"+(stores.length===1?"":"s");
 target.innerHTML=stores.length?stores.slice(0,12).map(store=>'<a class="storefront-card" href="/creator.html?username='+encodeURIComponent(store.username)+'"><span class="storefront-avatar">'+escapeHTML(store.name.slice(0,1).toUpperCase())+'</span><span class="storefront-card-copy"><strong>'+escapeHTML(store.name)+'</strong><small>@'+escapeHTML(store.username)+'</small><small>'+store.items+' published release'+(store.items===1?"":"s")+' · '+escapeHTML([...store.categories].slice(0,3).join(", "))+'</small></span><span class="storefront-arrow">↗</span></a>').join(""):'<p class="social-empty">Creator storefronts appear here when creators publish approved work.</p>';
}

function escapeHTML(value){return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}

document.querySelectorAll(".filter-chip").forEach(button=>{
 button.addEventListener("click",()=>{
  document.querySelectorAll(".filter-chip").forEach(chip=>chip.classList.remove("active"));
  button.classList.add("active");
  activeFilter=button.dataset.filter;
  renderCreations();
 });
});
document.getElementById("search-input").addEventListener("input",event=>{
 searchTerm=event.target.value.trim().toLowerCase();
 renderCreations();
});
document.getElementById("marketplace-sort")?.addEventListener("change",event=>{sortMode=event.target.value;renderCreations();});
grid.addEventListener("click",event=>{
 const button=event.target.closest("button[data-action]");
 if(!button)return;
 if(button.dataset.action==="buy"){window.StrimmerBuyCreation?.(button.dataset.id);return;}
 if(button.dataset.action==="details"){const item=[...liveCreations,...creations].find(x=>String(x.id)===button.dataset.id);if(item)window.location.href="/story.html?id="+encodeURIComponent(item.id);return;}
 if(button.dataset.action==="play"){window.StrimmerPlayCreation?.(button.dataset.id);return;}
 if(button.dataset.action==="fullscreen-reader"){const item=[...liveCreations,...creations].find(x=>String(x.id)===button.dataset.id);if(!item||!item.file_path){showToast("This story file is not available yet.");return;}if(typeof window.StrimmerOpenCreationFileFullscreen!=="function"){showToast("The full-screen reader is still loading. Please try again.");return;}window.StrimmerOpenCreationFileFullscreen(item);return;}
 const id=button.dataset.id;
 const collection=button.dataset.action==="like"?liked:loved;
 collection.has(id)?collection.delete(id):collection.add(id);
 renderCreations();
 showToast(button.dataset.action==="like"?"Your like has been updated.":"You sent some love. Creator support features are coming soon.");
});

window.StrimmerGetPlayableCreations = () => liveCreations.filter(item => item.file_path && ["Audio","Music"].includes(item.category));
window.StrimmerFindCreation = id => liveCreations.find(item => String(item.id) === String(id));

window.StrimmerRefreshMarketplace = async () => {
 if (!window.StrimmerLoadPublishedCreations) return;
 try { const rows=await window.StrimmerLoadPublishedCreations(); liveCreations=await Promise.all(rows.map(async row=>{let cover_url=null;if(row.cover_image_path){try{const {data}=await window.StrimmerSupabase.storage.from("strimmer-creations").createSignedUrl(row.cover_image_path,1800);cover_url=data?.signedUrl||null;}catch{}}return {id:row.id,title:row.title,creator:row.profiles?.display_name||row.profiles?.username||"Strimmer creator",creator_username:row.profiles?.username||"",category:row.category,price:Number(row.price)||0,likes:0,word:(row.title||"STRIMMER").slice(0,18).toUpperCase(),style:"linear-gradient(140deg,#5b4778,#171323)",label:"CREATOR RELEASE",description:row.description||"",file_path:row.file_path,file_name:row.file_name,mime_type:row.mime_type,cover_url,created_at:row.created_at};})); marketplaceLoaded=true; marketplaceError=""; renderCreations(); }
 catch(error){console.error("Marketplace feed failed:",error);marketplaceLoaded=true;marketplaceError="The live marketplace could not be loaded. Please refresh and try again.";renderCreations();}
};
const authModal=document.getElementById("auth-modal");
const publishModal=document.getElementById("publish-modal");
function openAuth(mode){
 window.StrimmerAuthMode=mode;
 document.getElementById("modal-title").textContent=mode==="login"?"Welcome back":"Join Strimmer";
 document.getElementById("modal-description").textContent=mode==="login"?"Log in to continue exploring your creative world.":"Create an account to follow creators and publish your work.";
 authModal.showModal();
}
document.getElementById("login-btn").addEventListener("click",()=>{ if(window.StrimmerHandleAccountClick) window.StrimmerHandleAccountClick(); else openAuth("login"); });
document.getElementById("join-btn").addEventListener("click",()=>openAuth("join"));
document.getElementById("profile-btn").addEventListener("click",()=>{
 if(window.StrimmerUser) window.StrimmerOpenView?.("profile");
 else openAuth("login");
});
document.getElementById("search-focus").addEventListener("click",()=>document.getElementById("search-input").focus());

const createSheet=document.getElementById("create-sheet");
const openCreateSheet=()=>{if(createSheet&&!createSheet.open)createSheet.showModal();};
document.getElementById("strimmer-create-nav")?.addEventListener("click",openCreateSheet);
document.querySelectorAll(".native-bottom-nav #strimmer-mobile-create").forEach(button=>button.addEventListener("click",openCreateSheet));
createSheet?.addEventListener("click",event=>{
 if(event.target===createSheet||event.target.closest("[data-create-close]")){createSheet.close();return;}
 const action=event.target.closest("[data-create-kind]");
 if(action){
  const kind=action.dataset.createKind;createSheet.close();
  if(kind==="Post"){
   window.StrimmerOpenView?.("home-feed");
   document.getElementById("social-post-text")?.focus({preventScroll:true});
   document.getElementById("social-compose")?.scrollIntoView({behavior:"smooth",block:"center"});
   return;
  }
  const modal=document.getElementById("publish-modal");
  const category=document.getElementById("creation-category");
  const title=document.querySelector("#publish-modal h2");
  const label=document.querySelector("#publish-modal .eyebrow");
  window.StrimmerEditingCreation=null;window.StrimmerEditingLocalDraftId=null;
  window.StrimmerClearSelectedFile?.();window.StrimmerClearSelectedCover?.();
  document.getElementById("creation-title").value="";
  document.getElementById("creation-description").value="";
  document.getElementById("creation-price").value="";
  const value=kind==="Video"?"Audio":kind==="Stories"?"Stories":kind;
  if(category)category.value=value;
  if(title)title.textContent=kind==="Video"?"Upload a video":"Create "+kind;
  if(label)label.textContent="Creator studio · New creation";
  modal?.showModal();
 }
 if(event.target.closest("[data-create-studio]")){
  createSheet.close();window.StrimmerOpenView?.("creator-studio");
 }
});

function openPublish(){window.StrimmerEditingCreation=null;window.StrimmerEditingLocalDraftId=null;window.StrimmerClearSelectedFile?.();window.StrimmerClearSelectedCover?.();publishModal.showModal();}
document.getElementById("hero-publish").addEventListener("click",openPublish);
document.getElementById("publish-btn").addEventListener("click",openPublish);
document.getElementById("save-draft").addEventListener("click",async()=>{
 const title=document.getElementById("creation-title").value.trim();
 if(!title){showToast("Add a title before saving your draft.");return;}
 if(window.StrimmerUser && window.StrimmerSaveToCloud){
  const button=document.getElementById("save-draft");
  button.disabled=true; button.textContent="Saving to cloud…";
  try{
   await window.StrimmerSaveToCloud({id:window.StrimmerEditingCreation?.id||null,title,category:document.getElementById("creation-category").value,description:document.getElementById("creation-description").value.trim(),price:Number(document.getElementById("creation-price").value)||0,file:window.StrimmerSelectedBlob||null,coverFile:window.StrimmerSelectedCoverBlob||null});
   publishModal.close();
   document.getElementById("creation-title").value=""; document.getElementById("creation-description").value=""; document.getElementById("creation-price").value="";
   if(window.StrimmerClearSelectedFile) window.StrimmerClearSelectedFile(); window.StrimmerClearSelectedCover?.();
   window.StrimmerEditingCreation=null;
   window.dispatchEvent(new Event("strimmer:creations-changed"));
   showToast("Creation draft saved securely to your Strimmer account.");
   return;
  }catch(error){showToast(error.message||"Could not save to cloud.");return;}
  finally{button.disabled=false;button.textContent="Save local draft";}
 }
 const draft={
  title,
  category:document.getElementById("creation-category").value,
  description:document.getElementById("creation-description").value.trim(),
  price:Number(document.getElementById("creation-price").value)||0,
  id:Date.now(),
  attachment:window.StrimmerSelectedFile||null,
  savedAt:new Date().toISOString()
 };
 try{
  const drafts=JSON.parse(localStorage.getItem("strimmer-drafts")||"[]");
  drafts.push(draft);
  localStorage.setItem("strimmer-drafts",JSON.stringify(drafts));
  publishModal.close();
  document.getElementById("creation-title").value="";
  document.getElementById("creation-description").value="";
  document.getElementById("creation-price").value="";
  showToast("Draft saved on this device.");
 }catch(error){showToast("Could not save draft in this browser.");}
});
document.querySelectorAll(".modal-close").forEach(button=>button.addEventListener("click",()=>button.closest("dialog").close()));
[authModal,publishModal].forEach(dialog=>dialog.addEventListener("click",event=>{
 if(event.target===dialog)dialog.close();
}));
document.getElementById("year").textContent=new Date().getFullYear();
renderCreations();
window.addEventListener("strimmer:session",()=>window.StrimmerRefreshMarketplace?.());
window.addEventListener("strimmer:marketplace-refresh",()=>window.StrimmerRefreshMarketplace?.());

/* In-app navigation for the signed-in Strimmer experience. */
window.StrimmerOpenView = (view) => {
 const allowed = ["home-feed","discover","people","groups","messages","creator-studio","profile","tools","settings","account-identities","art-auctions"];
 if (!allowed.includes(view)) return;
 if (!window.StrimmerUser && view !== "discover") { openAuth("login"); return; }
 document.body.classList.toggle("signed-in-mode", Boolean(window.StrimmerUser));
 document.querySelectorAll("[data-view-section]").forEach(section => {
   const selected = section.dataset.viewSection === view;
   section.classList.toggle("view-hidden", !selected);
   if (selected && (view === "creator-studio" || view === "profile")) section.classList.remove("hidden");
 });
 document.querySelectorAll("[data-view]").forEach(link => link.classList.toggle("active", link.dataset.view === view));
 if (view === "creator-studio") window.dispatchEvent(new Event("strimmer:creations-changed"));
 if (view === "profile") window.StrimmerLoadProfile?.();
 if (view === "discover") window.StrimmerRefreshMarketplace?.();
 if (view === "art-auctions") window.StrimmerRefreshAuctions?.();
 if (view === "settings") window.StrimmerLoadSettings?.();
 if (view === "tools") window.StrimmerLoadTools?.();
 window.scrollTo({top:0,behavior:"smooth"});
};
document.querySelectorAll("[data-view]").forEach(link => link.addEventListener("click", event => {
 event.preventDefault();
 window.StrimmerOpenView?.(link.dataset.view);
}));
window.addEventListener("strimmer:session", event => {
 if (event.detail?.user) window.StrimmerOpenView?.("home-feed");
 else {
   document.querySelectorAll("[data-view-section]").forEach(section => section.classList.remove("view-hidden"));
   document.getElementById("creator-studio")?.classList.add("hidden");
   document.getElementById("profile-view")?.classList.add("hidden");
   document.body.classList.remove("signed-in-mode");
 }
});
