const supabase = () => window.StrimmerSupabase;
const $ = id => document.getElementById(id);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = value => "₦" + Number(value || 0).toLocaleString("en-NG",{maximumFractionDigits:2});
let auctionRows = [];
let artworkRows = [];
let activeAgreement = null;
let signatureDirty = false;
let disputeTargetAuction = null;

function auctionToast(message){ if(window.showToast) window.showToast(message); else alert(message); }
function timeLeft(endsAt){
 const ms=new Date(endsAt).getTime()-Date.now();
 if(ms<=0)return "Closing";
 const days=Math.floor(ms/86400000),hours=Math.floor(ms%86400000/3600000),mins=Math.floor(ms%3600000/60000);
 return days ? days+"d "+hours+"h left" : hours ? hours+"h "+mins+"m left" : mins+"m left";
}
async function loadArtworkOptions(){
 const select=$("auction-artwork-select");
 if(!select)return;
 if(!window.StrimmerUser){select.innerHTML='<option value="">Sign in to list artwork</option>';return;}
 const {data,error}=await supabase().from("creations").select("id,title,description,price,cover_image_path").eq("creator_id",window.StrimmerUser.id).eq("category","Art").eq("status","published").eq("review_status","approved").order("created_at",{ascending:false});
 if(error)throw error;
 artworkRows=data||[];
 select.innerHTML='<option value="">Choose your published artwork</option>'+artworkRows.map(a=>'<option value="'+escapeHTML(a.id)+'">'+escapeHTML(a.title)+'</option>').join("");
 if(!artworkRows.length)select.innerHTML='<option value="">No approved published artwork found</option>';
}
function renderAuctions(){
 const grid=$("auction-grid");if(!grid)return;
 if(!auctionRows.length){grid.innerHTML='<div class="auction-empty">No live art auctions yet. Be the first artist to list an approved artwork.</div>';return;}
 grid.innerHTML=auctionRows.map(a=>{
  const art=a.art||{};
  const current=Number(a.highest_bid_amount||a.starting_price);
  return '<article class="auction-card" data-auction-card="'+escapeHTML(a.id)+'">'+
   '<div class="auction-artwork">'+(art.cover_url?'<img src="'+escapeHTML(art.cover_url)+'" alt="'+escapeHTML(art.title||"Artwork")+'">':'<div class="auction-art-placeholder">✦<span>ORIGINAL ART</span></div>')+
   '<span class="auction-live-label">'+(a.status==="live"?"LIVE AUCTION":"AUCTION ENDED")+'</span></div>'+
   '<div class="auction-card-body"><span class="eyebrow">STRIMMER BID LIVE</span><h3>'+escapeHTML(art.title||"Untitled artwork")+'</h3>'+
   '<p class="auction-creator">by '+escapeHTML(art.creator||"Strimmer artist")+'</p>'+
   '<div class="auction-price-row"><div><small>'+(a.highest_bid_amount?"Current highest bid":"Starting price")+'</small><strong>'+money(current)+'</strong></div><div class="auction-time"><small>Time remaining</small><strong>'+timeLeft(a.ends_at)+'</strong></div></div>'+
   (a.status==="live" && window.StrimmerUser ? '<form class="auction-bid-form" data-auction-bid="'+escapeHTML(a.id)+'"><input type="number" name="amount" min="'+(current+0.01)+'" step="0.01" required placeholder="Your bid (NGN)" aria-label="Your bid in naira"><button class="btn btn-gold" type="submit">Place bid</button></form>' :
   a.status==="live" ? '<button class="btn btn-outline full-width" type="button" data-auction-login>Log in to bid</button>' :
   a.status==="awaiting_payment" && window.StrimmerUser?.id===a.winner_id && a.payment_deadline && new Date(a.payment_deadline).getTime()>Date.now() ? '<button class="btn btn-gold full-width" type="button" data-auction-pay="'+escapeHTML(a.id)+'">Pay winning bid</button>' :
   a.status==="awaiting_payment" && window.StrimmerUser?.id===a.winner_id ? '<p class="auction-dispute-status">Payment deadline passed · awaiting administrator review.</p>' :
   a.status==="paid" && a.payment && (window.StrimmerUser?.id===a.payment.buyer_id || window.StrimmerUser?.id===a.payment.seller_id) ? '<div class="auction-card-actions"><button class="btn btn-outline full-width" type="button" data-auction-agreement="'+escapeHTML(a.id)+'">'+(a.agreement?.status==="executed"?"View signed agreement":"Review & sign agreement")+'</button>'+(a.dispute?'<p class="auction-dispute-status">Dispute: '+escapeHTML(a.dispute.status.replaceAll("_"," "))+'</p>':'<button class="btn btn-outline full-width" type="button" data-auction-dispute="'+escapeHTML(a.id)+'">Report a problem</button>')+'</div>' :
   '<p class="auction-ended-note">Bidding has closed.</p>')+
   '</div></article>';
 }).join("");
}
window.StrimmerRefreshAuctions=async()=>{
 if(!supabase())return;
 const grid=$("auction-grid");if(grid&&!auctionRows.length)grid.innerHTML='<div class="auction-empty">Loading artwork auctions…</div>';
 try{
  if(window.StrimmerUser) await supabase().rpc("strimmer_refresh_art_auction_states");
  const {data,error}=await supabase().from("strimmer_art_auctions").select("id,creation_id,seller_id,starting_price,currency,starts_at,ends_at,status,highest_bid_amount,winner_id,payment_deadline").in("status",["live","ended","awaiting_payment","paid"]).order("ends_at",{ascending:true}).limit(60);
  if(error)throw error;
  const rows=data||[];
  const auctionIds=rows.map(x=>x.id);
  let paymentRows=[],agreementRows=[],disputeRows=[];
  if(window.StrimmerUser && auctionIds.length){
   const [payments,agreements,disputes]=await Promise.all([
    supabase().from("strimmer_art_payments").select("id,auction_id,buyer_id,seller_id,status,amount,currency").in("auction_id",auctionIds),
    supabase().from("strimmer_art_agreements").select("id,auction_id,buyer_id,seller_id,status,copyright_transfer,seller_signed_at,buyer_signed_at").in("auction_id",auctionIds),
    supabase().from("strimmer_art_disputes").select("id,auction_id,status,reason,opened_by").in("auction_id",auctionIds)
   ]);
   if(payments.error)throw payments.error;
   if(agreements.error)throw agreements.error;
   if(disputes.error)throw disputes.error;
   paymentRows=payments.data||[];agreementRows=agreements.data||[];disputeRows=disputes.data||[];
  }
  const paymentByAuction=new Map(paymentRows.map(x=>[x.auction_id,x]));
  const agreementByAuction=new Map(agreementRows.map(x=>[x.auction_id,x]));
  const disputeByAuction=new Map(disputeRows.map(x=>[x.auction_id,x]));
  const ids=[...new Set(rows.map(x=>x.creation_id))];
  let creations=[];
  if(ids.length){
   const result=await supabase().from("creations").select("id,title,description,cover_image_path,creator_id,profiles(display_name,username)").in("id",ids);
   if(result.error)throw result.error;creations=result.data||[];
  }
  const byId=new Map(creations.map(x=>[x.id,x]));
  auctionRows=await Promise.all(rows.map(async a=>{
   const art=byId.get(a.creation_id)||{};
   let cover_url=null;
   if(art.cover_image_path){try{const {data}=await supabase().storage.from("strimmer-creations").createSignedUrl(art.cover_image_path,1800);cover_url=data?.signedUrl||null;}catch{}}
   return {...a,payment:paymentByAuction.get(a.id)||null,agreement:agreementByAuction.get(a.id)||null,dispute:disputeByAuction.get(a.id)||null,art:{title:art.title,description:art.description,creator:art.profiles?.display_name||art.profiles?.username||"Strimmer artist",cover_url}};
  }));
  renderAuctions();
  await loadArtPayoutWorkspace();
 }catch(error){console.error("Auction marketplace load failed",error);if(grid)grid.innerHTML='<div class="auction-empty">Auctions could not load. Please refresh and try again.</div>';}
};
document.addEventListener("click",event=>{
 const open=event.target.closest("[data-open-auctions]");
 if(open){window.StrimmerOpenView?.("art-auctions");return;}
 if(event.target.closest("[data-auction-login]")){window.StrimmerHandleAccountClick?.();return;}
 if(event.target.closest("[data-auction-close]"))$("auction-create-modal")?.close();
 if(event.target.id==="auction-create-open"){
  if(!window.StrimmerUser){window.StrimmerHandleAccountClick?.();return;}
  loadArtworkOptions().then(()=>$("auction-create-modal")?.showModal()).catch(e=>auctionToast(e.message||"Could not load your artwork."));
 }
});
$("auction-create-form")?.addEventListener("submit",async event=>{
 event.preventDefault();
 if(!window.StrimmerUser){auctionToast("Sign in before listing artwork.");return;}
 const button=$("auction-create-submit"),creationId=$("auction-artwork-select").value,price=Number($("auction-start-price").value);
 if(!creationId||!Number.isFinite(price)||price<=0){auctionToast("Choose artwork and enter a valid starting price.");return;}
 button.disabled=true;button.textContent="Creating auction…";
 try{
  const now=new Date(),end=new Date(now.getTime()+30*24*60*60*1000);
  const {error}=await supabase().from("strimmer_art_auctions").insert({creation_id:creationId,seller_id:window.StrimmerUser.id,starting_price:price,currency:"NGN",starts_at:now.toISOString(),ends_at:end.toISOString(),status:"scheduled"});
  if(error)throw error;
  await supabase().rpc("strimmer_refresh_art_auction_states");
  $("auction-create-modal").close();$("auction-create-form").reset();
  auctionToast("Your 30-day artwork auction has been listed.");
  await window.StrimmerRefreshAuctions();
 }catch(error){auctionToast(error.message||"Could not create auction.");}
 finally{button.disabled=false;button.textContent="Create 30-day auction";}
});
$("auction-grid")?.addEventListener("submit",async event=>{
 const form=event.target.closest("[data-auction-bid]");if(!form)return;
 event.preventDefault();
 if(!window.StrimmerUser){window.StrimmerHandleAccountClick?.();return;}
 const button=form.querySelector("button"),amount=Number(new FormData(form).get("amount")),auctionId=form.dataset.auctionBid;
 if(!Number.isFinite(amount)||amount<=0){auctionToast("Enter a valid bid.");return;}
 button.disabled=true;button.textContent="Submitting…";
 try{
  const {error}=await supabase().rpc("strimmer_place_art_bid",{p_auction_id:auctionId,p_amount:amount});
  if(error)throw error;
  auctionToast("Your bid has been recorded.");
  await window.StrimmerRefreshAuctions();
 }catch(error){auctionToast(error.message||"Your bid could not be placed.");}
 finally{button.disabled=false;button.textContent="Place bid";}
});
let auctionPaystackCallbackBusy = false;
async function verifyReturnedAuctionPayment(){
 if(auctionPaystackCallbackBusy || !window.StrimmerUser || !supabase())return;
 const params=new URLSearchParams(window.location.search);
 const reference=params.get("reference")||params.get("trxref")||"";
 if(!/^STRIMMER_ART_[0-9a-f]{32}$/i.test(reference))return;
 auctionPaystackCallbackBusy=true;
 try{
  const {data,error}=await supabase().functions.invoke("strimmer-art-payments",{body:{action:"verify_art",reference}});
  if(error)throw error;
  if(!data?.verified)throw new Error(data?.error||"Paystack has not confirmed this payment yet.");
  params.delete("reference");params.delete("trxref");params.delete("status");
  const query=params.toString();
  window.history.replaceState({},document.title,window.location.pathname+(query?"?"+query:"")+window.location.hash);
  auctionToast("Payment verified successfully. Your auction purchase is confirmed.");
  await window.StrimmerRefreshAuctions?.();
 }catch(error){
  auctionToast(error.message||"We could not verify your auction payment yet. Please refresh in a moment.");
 }finally{auctionPaystackCallbackBusy=false;}
}
window.addEventListener("strimmer:session",verifyReturnedAuctionPayment);
window.addEventListener("load",verifyReturnedAuctionPayment);
window.addEventListener("strimmer:session",()=>{if(document.querySelector('[data-view-section="art-auctions"]:not(.view-hidden)'))window.StrimmerRefreshAuctions?.();});
window.addEventListener("strimmer:creations-changed",()=>{if($("auction-create-modal")?.open)loadArtworkOptions().catch(()=>{});});
setInterval(()=>{document.querySelectorAll(".auction-time strong").forEach((el,index)=>{const row=auctionRows[index];if(row)el.textContent=timeLeft(row.ends_at);});},60000);


const agreementDialog=$("auction-agreement-modal");
const signatureCanvas=$("agreement-signature-pad");
const signatureContext=signatureCanvas?.getContext("2d");
let drawing=false,lastPoint=null;
function agreementStatus(text){const node=$("agreement-status");if(node)node.textContent=text;}
function drawSignature(event){
 if(!drawing||!signatureContext)return;
 const rect=signatureCanvas.getBoundingClientRect();
 const point={x:(event.clientX-rect.left)*signatureCanvas.width/rect.width,y:(event.clientY-rect.top)*signatureCanvas.height/rect.height};
 signatureContext.strokeStyle="#17130d";signatureContext.lineWidth=5;signatureContext.lineCap="round";signatureContext.lineJoin="round";
 signatureContext.beginPath();signatureContext.moveTo(lastPoint.x,lastPoint.y);signatureContext.lineTo(point.x,point.y);signatureContext.stroke();
 lastPoint=point;signatureDirty=true;
}
function clearSignature(){
 if(signatureContext)signatureContext.clearRect(0,0,signatureCanvas.width,signatureCanvas.height);
 signatureDirty=false;
}
signatureCanvas?.addEventListener("pointerdown",event=>{
 drawing=true;signatureCanvas.setPointerCapture(event.pointerId);
 const rect=signatureCanvas.getBoundingClientRect();
 lastPoint={x:(event.clientX-rect.left)*signatureCanvas.width/rect.width,y:(event.clientY-rect.top)*signatureCanvas.height/rect.height};
});
signatureCanvas?.addEventListener("pointermove",drawSignature);
signatureCanvas?.addEventListener("pointerup",()=>{drawing=false;lastPoint=null;});
signatureCanvas?.addEventListener("pointercancel",()=>{drawing=false;lastPoint=null;});
$("agreement-clear")?.addEventListener("click",clearSignature);
document.addEventListener("click",async event=>{
 const payButton=event.target.closest("[data-auction-pay]");
 if(payButton){
  if(!window.StrimmerUser){window.StrimmerHandleAccountClick?.();return;}
  const auctionId=payButton.dataset.auctionPay;
  payButton.disabled=true;payButton.textContent="Preparing secure checkout…";
  try{
   const {data,error}=await supabase().functions.invoke("strimmer-art-payments",{body:{action:"initialize",auction_id:auctionId,callback_url:window.location.href}});
   if(error)throw error;
   if(!data?.checkout_url)throw new Error(data?.error||"Checkout could not be started.");
   window.location.assign(data.checkout_url);
  }catch(error){auctionToast(error.message||"Payment could not be started. Please try again.");payButton.disabled=false;payButton.textContent="Pay winning bid";}
  return;
 }
 const agreementButton=event.target.closest("[data-auction-agreement]");
 if(agreementButton){
  const auctionId=agreementButton.dataset.auctionAgreement;
  try{
   const {data,error}=await supabase().from("strimmer_art_agreements").select("*").eq("auction_id",auctionId).maybeSingle();
   if(error)throw error;
   activeAgreement=data||null;
   $("agreement-copyright").checked=!!activeAgreement?.copyright_transfer;
   $("agreement-copyright").disabled=!!activeAgreement;
   $("agreement-copy").textContent=activeAgreement?.agreement_text||"A sale agreement will be generated after you choose whether copyright is included. Both parties must sign.";
   $("agreement-download").disabled=!activeAgreement;
   const alreadySigned=activeAgreement && ((window.StrimmerUser.id===activeAgreement.seller_id && activeAgreement.seller_signed_at)||(window.StrimmerUser.id===activeAgreement.buyer_id && activeAgreement.buyer_signed_at));
   agreementStatus(activeAgreement ? "Seller: "+(activeAgreement.seller_signed_at?"signed":"awaiting signature")+" · Buyer: "+(activeAgreement.buyer_signed_at?"signed":"awaiting signature") : "Choose the copyright terms, review them, then sign.");
   $("agreement-sign-submit").disabled=!!alreadySigned||activeAgreement?.status==="executed";
   $("agreement-sign-submit").textContent=activeAgreement?.status==="executed"?"Agreement executed":alreadySigned?"You have signed":"Sign agreement";
   clearSignature();agreementDialog?.showModal();
   activeAgreement=activeAgreement||{auction_id:auctionId};
  }catch(error){auctionToast(error.message||"Could not load agreement.");}
 }
 if(event.target.closest("[data-agreement-close]"))agreementDialog?.close();
});
$("auction-agreement-form")?.addEventListener("submit",async event=>{
 event.preventDefault();
 if(!window.StrimmerUser||!activeAgreement){auctionToast("Sign in to continue.");return;}
 if(!signatureDirty){auctionToast("Please draw your signature before submitting.");return;}
 const button=$("agreement-sign-submit");button.disabled=true;button.textContent="Saving signature…";
 try{
  if(!activeAgreement.id){
   const {data,error}=await supabase().rpc("strimmer_create_art_agreement",{p_auction_id:activeAgreement.auction_id,p_copyright_transfer:$("agreement-copyright").checked});
   if(error)throw error;activeAgreement=data;
   $("agreement-copy").textContent=data.agreement_text;
   $("agreement-download").disabled=false;
   $("agreement-copyright").disabled=true;
  }
  const blob=await new Promise(resolve=>signatureCanvas.toBlob(resolve,"image/png"));
  if(!blob)throw new Error("Could not prepare signature image.");
  const path=window.StrimmerUser.id+"/"+activeAgreement.id+"-"+Date.now()+".png";
  const {error:uploadError}=await supabase().storage.from("strimmer-legal").upload(path,blob,{contentType:"image/png",upsert:false});
  if(uploadError)throw uploadError;
  const {data,error}=await supabase().rpc("strimmer_sign_art_agreement",{p_agreement_id:activeAgreement.id,p_signature_path:path});
  if(error)throw error;
  activeAgreement=data;clearSignature();
  agreementStatus(data.status==="executed"?"Both parties have signed. The agreement is executed.":"Your signature is recorded. The other party must sign before the agreement is executed.");
  button.textContent=data.status==="executed"?"Agreement executed":"Signature saved";
  auctionToast(data.status==="executed"?"Agreement fully signed by both parties.":"Your signature was saved. Waiting for the other party.");
  await window.StrimmerRefreshAuctions();
 }catch(error){auctionToast(error.message||"Could not save your signature.");button.disabled=false;button.textContent="Sign agreement";}
});

async function signatureAsDataUrl(path){
 if(!path)return "";
 const {data,error}=await supabase().storage.from("strimmer-legal").createSignedUrl(path,120);
 if(error||!data?.signedUrl)return "";
 const response=await fetch(data.signedUrl);if(!response.ok)return "";
 const blob=await response.blob();
 return await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||""));reader.onerror=()=>resolve("");reader.readAsDataURL(blob);});
}
$("agreement-download")?.addEventListener("click",async()=>{
 if(!activeAgreement?.id)return;
 const button=$("agreement-download");button.disabled=true;button.textContent="Preparing copy…";
 try{
  const {data,error}=await supabase().from("strimmer_art_agreements").select("*").eq("id",activeAgreement.id).single();
  if(error)throw error;
  const [sellerSig,buyerSig]=await Promise.all([signatureAsDataUrl(data.seller_signature_path),signatureAsDataUrl(data.buyer_signature_path)]);
  const safeText=escapeHTML(data.agreement_text).replace(/\n/g,"<br>");
  const htmlDoc='<!doctype html><html><head><meta charset="utf-8"><title>Strimmer Art Sale Agreement</title><style>body{font:15px Arial,sans-serif;max-width:850px;margin:40px auto;padding:0 24px;color:#222}h1{font-size:24px}pre{white-space:pre-wrap;line-height:1.7;font:14px Arial}section{display:flex;gap:40px;margin-top:40px}img{max-width:220px;max-height:90px;display:block;border-bottom:1px solid #888}small{color:#555}</style></head><body><h1>Strimmer Art Sale Agreement</h1><pre>'+safeText+'</pre><p><strong>Status:</strong> '+escapeHTML(data.status)+'</p><section><div><strong>Seller signature</strong><br>'+(sellerSig?'<img src="'+sellerSig+'">':'<small>Awaiting signature</small>')+'</div><div><strong>Buyer signature</strong><br>'+(buyerSig?'<img src="'+buyerSig+'">':'<small>Awaiting signature</small>')+'</div></section><p><small>Agreement version '+escapeHTML(data.agreement_version)+' · Generated from Strimmer.</small></p></body></html>';
  const url=URL.createObjectURL(new Blob([htmlDoc],{type:"text/html;charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download="Strimmer-Art-Agreement-"+data.id+".html";document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
 }catch(error){auctionToast(error.message||"Could not prepare agreement copy.");}
 finally{button.disabled=false;button.textContent="Download agreement copy";}
});


async function loadAuctionBanks(){
 const select=$("auction-bank-select");if(!select)return;
 try{
  const {data,error}=await supabase().functions.invoke("strimmer-art-payments",{body:{action:"banks"}});
  if(error)throw error;
  const banks=data?.banks||[];
  select.innerHTML='<option value="">Select your bank</option>'+banks.map(b=>'<option value="'+escapeHTML(b.code)+'">'+escapeHTML(b.name)+'</option>').join("");
 }catch(error){select.innerHTML='<option value="">Bank list unavailable — refresh later</option>';console.warn("Could not load Paystack banks",error);}
}
async function loadArtPayoutWorkspace(){
 const summary=$("auction-payout-summary");if(!summary)return;
 if(!window.StrimmerUser){summary.innerHTML='<span>Available art earnings</span><strong>Sign in to view</strong>';return;}
 const userId=window.StrimmerUser.id;
 const [profile,payments,requests,disputes,transactions]=await Promise.all([
  supabase().from("strimmer_art_payout_profiles").select("bank_name,account_name,account_last4,status").eq("user_id",userId).maybeSingle(),
  supabase().from("strimmer_art_payments").select("id,seller_net,paid_at").eq("seller_id",userId).eq("status","paid"),
  supabase().from("strimmer_art_payout_requests").select("id,amount,currency,status,requested_at,admin_note").eq("seller_id",userId).order("requested_at",{ascending:false}).limit(20),
  supabase().from("strimmer_art_disputes").select("id,auction_id,reason,status,created_at").or("seller_id.eq."+userId+",buyer_id.eq."+userId).order("created_at",{ascending:false}).limit(20),
  supabase().from("strimmer_art_payments").select("id,auction_id,seller_id,buyer_id,amount,currency,status,paid_at,created_at").or("seller_id.eq."+userId+",buyer_id.eq."+userId).order("created_at",{ascending:false}).limit(30)
 ]);
 for(const x of [profile,payments,requests,disputes,transactions])if(x.error)throw x.error;
 const paymentRows=payments.data||[];
 let eligibleIds=[];
 if(paymentRows.length){
  const {data,error}=await supabase().from("strimmer_art_agreements").select("payment_id").eq("seller_id",userId).eq("status","executed").in("payment_id",paymentRows.map(p=>p.id));
  if(error)throw error;eligibleIds=(data||[]).map(a=>a.payment_id);
 }
 const gross=paymentRows.filter(p=>eligibleIds.includes(p.id)).reduce((n,p)=>n+Number(p.seller_net||0),0);
 const committed=(requests.data||[]).filter(x=>["pending_review","approved","processing","paid","on_hold"].includes(x.status)).reduce((n,x)=>n+Number(x.amount||0),0);
 const available=Math.max(0,gross-committed);
 summary.innerHTML='<span>Available art earnings</span><strong>'+money(available)+'</strong><small>After executed agreements and existing payout requests</small>';
 $("auction-bank-saved").textContent=profile.data?.status==="active" ? "Verified: "+profile.data.bank_name+" · "+profile.data.account_name+" · ****"+profile.data.account_last4 : "No verified bank account saved yet.";
 $("auction-payout-amount").max=available.toFixed(2);
 $("auction-payout-list").innerHTML=(requests.data||[]).length?(requests.data||[]).map(x=>'<div class="auction-history-row"><span><strong>'+money(x.amount)+'</strong><small>'+new Date(x.requested_at).toLocaleString()+'</small></span><span class="auction-status-pill">'+escapeHTML(x.status.replaceAll("_"," "))+'</span></div>').join(""):'<div class="auction-empty">No payout requests yet.</div>';
 $("auction-transaction-list").innerHTML=(transactions.data||[]).length?(transactions.data||[]).map(x=>'<div class="auction-history-row"><span><strong>'+money(x.amount)+' · '+(x.seller_id===userId?"Artist sale":"Artwork purchase")+'</strong><small>'+escapeHTML(x.status.replaceAll("_"," "))+" · "+new Date(x.paid_at||x.created_at).toLocaleString()+'</small></span><span class="auction-status-pill">'+escapeHTML(x.currency)+'</span></div>').join(""):'<div class="auction-empty">No art-sale transactions yet.</div>';
 $("auction-dispute-list").innerHTML=(disputes.data||[]).length?(disputes.data||[]).map(x=>'<div class="auction-history-row"><span><strong>'+escapeHTML(x.reason.replaceAll("_"," "))+'</strong><small>'+new Date(x.created_at).toLocaleString()+'</small></span><span class="auction-status-pill">'+escapeHTML(x.status.replaceAll("_"," "))+'</span></div>').join(""):'<div class="auction-empty">No dispute cases yet.</div>';
}
loadAuctionBanks();
$("auction-bank-form")?.addEventListener("submit",async event=>{
 event.preventDefault();
 if(!window.StrimmerUser){window.StrimmerHandleAccountClick?.();return;}
 const button=$("auction-bank-submit");button.disabled=true;button.textContent="Verifying account…";
 try{
  const {data,error}=await supabase().functions.invoke("strimmer-art-payments",{body:{action:"setup_payout_account",bank_code:$("auction-bank-select").value,account_number:$("auction-bank-account").value}});
  if(error)throw error;
  if(!data?.verified)throw new Error(data?.error||"Bank account could not be verified.");
  $("auction-bank-account").value="";
  auctionToast("Bank account verified and saved: "+data.bank_name+" · ****"+data.account_last4);
  await loadArtPayoutWorkspace();
 }catch(error){auctionToast(error.message||"Could not verify bank account.");}
 finally{button.disabled=false;button.textContent="Verify & save bank account";}
});
$("auction-payout-form")?.addEventListener("submit",async event=>{
 event.preventDefault();
 if(!window.StrimmerUser){window.StrimmerHandleAccountClick?.();return;}
 const amount=Number($("auction-payout-amount").value);
 const button=$("auction-payout-submit");button.disabled=true;button.textContent="Submitting request…";
 try{
  const {data,error}=await supabase().rpc("strimmer_request_art_payout",{p_amount:amount});
  if(error)throw error;
  $("auction-payout-amount").value="";
  auctionToast("Payout request submitted for administrator review.");
  await loadArtPayoutWorkspace();
 }catch(error){auctionToast(error.message||"Could not submit payout request.");}
 finally{button.disabled=false;button.textContent="Request payout";}
});
document.addEventListener("click",event=>{
 const dispute=event.target.closest("[data-auction-dispute]");
 if(dispute){
  if(!window.StrimmerUser){window.StrimmerHandleAccountClick?.();return;}
  disputeTargetAuction=dispute.dataset.auctionDispute;
  $("auction-dispute-auction-id").value=disputeTargetAuction;
  $("auction-dispute-modal")?.showModal();
 }
 if(event.target.closest("[data-dispute-close]"))$("auction-dispute-modal")?.close();
});
$("auction-dispute-form")?.addEventListener("submit",async event=>{
 event.preventDefault();
 if(!window.StrimmerUser){window.StrimmerHandleAccountClick?.();return;}
 const button=$("auction-dispute-submit");button.disabled=true;button.textContent="Submitting case…";
 try{
  const {data,error}=await supabase().rpc("strimmer_open_art_dispute",{p_auction_id:$("auction-dispute-auction-id").value,p_reason:$("auction-dispute-reason").value,p_details:$("auction-dispute-details").value.trim()});
  if(error)throw error;
  $("auction-dispute-details").value="";
  $("auction-dispute-modal")?.close();
  auctionToast("Dispute opened. The case is now awaiting review.");
  await window.StrimmerRefreshAuctions();
 }catch(error){auctionToast(error.message||"Could not open dispute.");}
 finally{button.disabled=false;button.textContent="Submit dispute";}
});
