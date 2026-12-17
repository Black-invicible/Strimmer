const supabase=window.StrimmerSupabase;
const modal=document.getElementById("marketplace-purchases-modal");
const list=document.getElementById("marketplace-purchases-list");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toast=m=>window.showToast?window.showToast(m):alert(m);
const money=v=>"₦"+Number(v||0).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
let activePayment=null;
function paymentDialog(){
 let d=document.getElementById("strimmer-opay-payment-dialog");if(d)return d;
 d=document.createElement("dialog");d.id="strimmer-opay-payment-dialog";d.className="modal";
 d.innerHTML='<div class="modal-card" style="max-width:560px"><button type="button" class="modal-close" data-close aria-label="Close">×</button><span class="eyebrow">STRIMMER · MANUAL PAYMENT</span><h2>Pay with OPay</h2><p>Transfer the exact amount below. Confirm the recipient name in OPay before sending.</p><div class="opay-instructions"><p>Account number</p><strong style="font-size:1.7rem;letter-spacing:.08em">9150538752</strong><p>Account name</p><strong>PELUMI ISRAEL OLUMIDE</strong><p>Bank / wallet</p><strong>OPay</strong><p>Amount to transfer</p><strong id="opay-order-amount" style="font-size:1.5rem">₦0.00</strong><p>Payment narration / reference</p><strong id="opay-order-id" style="overflow-wrap:anywhere">—</strong></div><p class="social-empty">After transferring, submit your OPay transaction reference and receipt. Uploading a receipt does not unlock content; Black Organization must verify the transaction.</p><form id="opay-receipt-form"><label for="opay-sender-name">Name on the sending account</label><input id="opay-sender-name" required maxlength="120" autocomplete="name"><label for="opay-transfer-reference">OPay transaction reference</label><input id="opay-transfer-reference" required maxlength="120" autocomplete="off"><label for="opay-receipt-file">Receipt image or PDF (max 5 MB)</label><input id="opay-receipt-file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required><button class="btn btn-gold" id="opay-receipt-submit" type="submit">Submit receipt for verification</button></form><p id="opay-receipt-message" role="status"></p><p>Need help? <a href="mailto:blackorganizationctblack@gmail.com">blackorganizationctblack@gmail.com</a></p></div>';
 document.body.append(d);d.querySelector("[data-close]").addEventListener("click",()=>d.close());
 d.querySelector("form").addEventListener("submit",submitReceipt);return d;
}
async function currentUser(){const {data:{user},error}=await supabase.auth.getUser();if(error)throw error;if(!user)throw new Error("Sign in to continue.");return user;}
async function submitReceipt(e){
 e.preventDefault();const form=e.currentTarget,button=document.getElementById("opay-receipt-submit"),message=document.getElementById("opay-receipt-message");
 if(!activePayment)return;
 const user=await currentUser(),sender=document.getElementById("opay-sender-name").value.trim(),reference=document.getElementById("opay-transfer-reference").value.trim(),file=document.getElementById("opay-receipt-file").files?.[0];
 if(!sender||!reference||!file){message.textContent="Complete all fields and select your receipt.";return;}
 const allowed=["image/jpeg","image/png","image/webp","application/pdf"];
 if(!allowed.includes(file.type)||file.size>5*1024*1024){message.textContent="Use a JPG, PNG, WEBP or PDF file up to 5 MB.";return;}
 button.disabled=true;button.textContent="Uploading receipt…";message.textContent="";
 const path=user.id+"/"+activePayment.id+"/"+crypto.randomUUID()+"-"+file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
 try{
  const {error:uploadError}=await supabase.storage.from("strimmer-payment-receipts").upload(path,file,{contentType:file.type,upsert:false});
  if(uploadError)throw uploadError;
  const {error:insertError}=await supabase.from("strimmer_manual_payment_submissions").insert({target_type:activePayment.target_type,target_id:activePayment.id,buyer_id:user.id,amount:activePayment.amount,currency:"NGN",sender_name:sender,transfer_reference:reference,receipt_path:path,status:"pending_review"});
  if(insertError){await supabase.storage.from("strimmer-payment-receipts").remove([path]);throw insertError;}
  message.textContent="Receipt submitted. Your purchase will unlock after Black Organization verifies the transfer.";
  form.reset();button.textContent="Receipt submitted";
  const completedType=activePayment.target_type;setTimeout(()=>{paymentDialog().close();if(completedType==="marketplace")window.StrimmerOpenPurchases?.();else toast("Your Stream gift receipt has been submitted for verification.");},1600);
 }catch(err){message.textContent=err.message||"Could not submit your receipt.";button.disabled=false;button.textContent="Submit receipt for verification";}
}
function openPayment(payment){
 activePayment=payment;const d=paymentDialog();
 document.getElementById("opay-order-amount").textContent=money(payment.amount);
 document.getElementById("opay-order-id").textContent=payment.id;
 document.getElementById("opay-receipt-message").textContent="";
 document.getElementById("opay-receipt-submit").disabled=false;
 document.getElementById("opay-receipt-submit").textContent="Submit receipt for verification";d.showModal();
}
window.StrimmerOpenManualPayment=payment=>openPayment(payment);
window.StrimmerLoadMarketplacePurchases=async()=>{
 const user=await currentUser();
 const {data,error}=await supabase.from("strimmer_marketplace_orders").select("id,amount,currency,status,paid_at,created_at,creations(id,title,category,file_path,file_name,mime_type)").eq("buyer_id",user.id).order("created_at",{ascending:false}).limit(100);
 if(error)throw error;
 return Promise.all((data||[]).map(async order=>{
  let downloadUrl=null;const c=order.creations;
  if(order.status==="paid"&&c?.file_path){const {data:signed,error:signError}=await supabase.storage.from("strimmer-creations").createSignedUrl(c.file_path,300,{download:c.file_name||true});if(!signError)downloadUrl=signed?.signedUrl||null;}
  return {...order,creation:c,downloadUrl};
 }));
};
window.StrimmerOpenPurchases=async()=>{
 if(!supabase)return toast("Account services are loading.");
 const {data:{user}}=await supabase.auth.getUser();if(!user){window.StrimmerHandleAccountClick?.();return;}
 modal?.showModal();list.innerHTML='<p class="social-empty">Loading your purchases…</p>';
 try{const purchases=await window.StrimmerLoadMarketplacePurchases();list.innerHTML=purchases.length?purchases.map(o=>{
  const title=o.creation?.title||"Creator release",status=o.status==="paid"?"Payment verified":o.status==="processing"?"Awaiting payment verification":o.status;
  const action=o.status==="paid"&&o.downloadUrl?'<a class="btn btn-gold marketplace-download" href="'+esc(o.downloadUrl)+'" target="_blank" rel="noopener">Open / download ↗</a>':o.status!=="paid"?'<span class="marketplace-purchase-status">'+esc(status)+'</span>':"";
  return '<article class="marketplace-purchase-row"><div class="marketplace-purchase-copy"><strong>'+esc(title)+'</strong><small>'+esc(o.creation?.category||"Digital creation")+' · '+money(o.amount)+'</small><span class="marketplace-purchase-status">'+esc(status)+'</span></div>'+action+'</article>';
 }).join(""):'<p class="social-empty">You have not purchased any creations yet.</p>';}catch(err){list.innerHTML='<p class="social-empty">'+esc(err.message||"Could not load purchases.")+'</p>';}
};
window.StrimmerBuyCreation=async creationId=>{
 if(!supabase)return toast("Account services are loading.");
 const {data:{session}}=await supabase.auth.getSession();if(!session){window.StrimmerHandleAccountClick?.();return;}
 const button=document.querySelector('.marketplace-buy[data-id="'+CSS.escape(String(creationId))+'"]'),original=button?.textContent;
 if(button){button.disabled=true;button.textContent="Preparing payment…";}
 try{
  const {data:order,error}=await supabase.rpc("strimmer_create_marketplace_order",{p_creation_id:creationId});if(error)throw error;if(!order?.id)throw new Error("Could not create this purchase.");
  if(order.status==="paid"){await window.StrimmerOpenPurchases();return;}
  const {data:prior,error:priorError}=await supabase.from("strimmer_manual_payment_submissions").select("id,status").eq("target_type","marketplace").eq("target_id",order.id).order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(priorError)throw priorError;if(prior?.status==="pending_review"){toast("Your receipt is already awaiting verification. Check My purchases.");return;}if(prior?.status==="approved"){toast("This purchase is already verified.");return;}
  openPayment({target_type:"marketplace",id:order.id,amount:order.amount});
 }catch(err){toast(err.message||"Could not prepare payment.");}finally{if(button){button.disabled=false;button.textContent=original||"Buy securely";}}
};

window.StrimmerBuyChapter=async chapterId=>{
 if(!supabase)return toast("Account services are loading.");
 const {data:{session}}=await supabase.auth.getSession();if(!session){window.StrimmerHandleAccountClick?.();return;}
 try{
  const {data,error}=await supabase.functions.invoke("strimmer-art-payments",{body:{action:"initialize_chapter",chapter_id:chapterId}});
  if(error)throw error;if(data?.error)throw new Error(data.error);
  if(data?.already_paid){toast("You already own this chapter.");return;}
  if(!data?.manual_payment||!data?.order_id)throw new Error("Could not prepare this chapter purchase.");
  const {data:prior,error:priorError}=await supabase.from("strimmer_manual_payment_submissions").select("id,status").eq("target_type","chapter").eq("target_id",data.order_id).order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(priorError)throw priorError;
  if(prior?.status==="pending_review"){toast("Your chapter payment receipt is awaiting verification.");return;}
  if(prior?.status==="approved"){toast("This chapter payment has already been approved.");return;}
  window.StrimmerOpenManualPayment({target_type:"chapter",id:data.order_id,amount:data.amount});
 }catch(err){toast(err.message||"Could not prepare chapter payment.");}
};
document.addEventListener("click",event=>{
 const button=event.target.closest("[data-chapter-buy]");
 if(!button)return;event.preventDefault();window.StrimmerBuyChapter(button.dataset.chapterBuy);
});

document.getElementById("marketplace-purchases-open")?.addEventListener("click",()=>window.StrimmerOpenPurchases());
document.getElementById("marketplace-purchases-close")?.addEventListener("click",()=>modal?.close());
