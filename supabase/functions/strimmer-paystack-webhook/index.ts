import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
function keyFromEnv(name:string,legacy:string){try{const keys=JSON.parse(Deno.env.get(name)||"{}");if(keys.default)return keys.default;}catch{}return Deno.env.get(legacy)||"";}
const hex=(bytes:Uint8Array)=>Array.from(bytes).map(b=>b.toString(16).padStart(2,"0")).join("");
async function hmac(secret:string,message:Uint8Array){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-512"},false,["sign"]);return hex(new Uint8Array(await crypto.subtle.sign("HMAC",key,message)));}
function safeEqual(a:string,b:string){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const raw=new Uint8Array(await req.arrayBuffer()),paystackKey=Deno.env.get("PAYSTACK_SECRET_KEY")||"",signingSecrets=[Deno.env.get("PAYSTACK_WEBHOOK_SECRET")||"",Deno.env.get("PAYSTACK-WEBHOOK-SECRET")||""].filter((v,i,a)=>v&&a.indexOf(v)===i);
 const modern=req.headers.get("Paystack-Signature")||"",legacy=req.headers.get("x-paystack-signature")||"";let valid=false;
 if(modern&&signingSecrets.length){const parts=modern.split(","),timestamp=parts.find(x=>x.trim().startsWith("t="))?.trim().slice(2),signatures=parts.filter(x=>x.trim().startsWith("v1=")).map(x=>x.trim().slice(3).split(":").pop()||""),t=Number(timestamp);
  if(timestamp&&Number.isFinite(t)&&Math.abs(Date.now()/1000-t)<=300){const prefix=new TextEncoder().encode(timestamp+"."),combined=new Uint8Array(prefix.length+raw.length);combined.set(prefix);combined.set(raw,prefix.length);const expectedHashes=await Promise.all(signingSecrets.map(secret=>hmac(secret,combined)));valid=signatures.some(sig=>expectedHashes.some(expected=>safeEqual(expected,sig)));}}
 // Legacy signature is accepted only when Paystack did not send its modern signature header.
 if(!modern&&legacy&&paystackKey)valid=safeEqual(await hmac(paystackKey,raw),legacy);
 if(!valid)return json({error:"Invalid webhook signature"},401);
 let event:any;try{event=JSON.parse(new TextDecoder().decode(raw));}catch{return json({error:"Invalid JSON"},400);}
 const eventName=String(event.event||"");if(!["charge.success","transfer.success","transfer.failed","transfer.reversed"].includes(eventName))return json({received:true});
 const data=event.data||{},reference=String(data.reference||""),amount=Number(data.amount)/100,currency=String(data.currency||"").toUpperCase();
 if(!reference||!Number.isFinite(amount)||amount<=0||(eventName==="charge.success"&&data.status!=="success"))return json({received:true});
 const secretKey=keyFromEnv("SUPABASE_SECRET_KEYS","SUPABASE_SERVICE_ROLE_KEY");if(!secretKey)return json({error:"Supabase server key is not configured"},500);
 const admin=createClient(Deno.env.get("SUPABASE_URL")!,secretKey);
 if(eventName.startsWith("transfer.")){
  if(!reference.startsWith("STRMMP"))return json({received:true,ignored:true});
  if(!paystackKey)return json({error:"Paystack secret is not configured"},500);
  const {data:payout,error:payoutError}=await admin.from("strimmer_marketplace_payout_requests").select("id,seller_id,amount,currency,status,transfer_reference,transfer_code").eq("transfer_reference",reference).maybeSingle();
  if(payoutError||!payout)return json({error:"Marketplace payout reference not found"},404);
  const verifyResponse=await fetch("https://api.paystack.co/transfer/verify/"+encodeURIComponent(reference),{headers:{"Authorization":"Bearer "+paystackKey}});
  const verified=await verifyResponse.json().catch(()=>({}));
  if(!verifyResponse.ok||verified.status!==true)return json({error:"Could not verify transfer directly with Paystack"},502);
  const transfer=verified.data||{},verifiedStatus=String(transfer.status||"").toLowerCase();
  if(Math.abs(Number(transfer.amount)/100-Number(payout.amount))>0.01||String(transfer.currency||"").toUpperCase()!=="NGN")return json({error:"Transfer amount or currency mismatch"},400);
  const {data:recipient}=await admin.from("strimmer_art_payout_profiles").select("recipient_code").eq("user_id",payout.seller_id).maybeSingle();
  const receivedRecipient=String(transfer.recipient?.recipient_code||transfer.recipient_code||"");
  if(!recipient?.recipient_code||receivedRecipient!==String(recipient.recipient_code))return json({error:"Transfer recipient does not match the creator's verified bank recipient"},400);
  if(verifiedStatus==="success"){
   const now=new Date().toISOString();
   const {error}=await admin.from("strimmer_marketplace_payout_requests").update({status:"paid",transfer_status:"success",transfer_completed_at:now,processed_at:now,provider_transfer_code:transfer.transfer_code||payout.transfer_code}).eq("id",payout.id).eq("transfer_reference",reference).eq("status","processing");
   if(error)return json({error:"Verified transfer could not be recorded"},500);
  }else if(["failed","reversed"].includes(verifiedStatus)){
   const {error}=await admin.from("strimmer_marketplace_payout_requests").update({status:"failed",transfer_status:verifiedStatus,processed_at:new Date().toISOString()}).eq("id",payout.id).eq("transfer_reference",reference).eq("status","processing");
   if(error)return json({error:"Failed transfer could not be recorded"},500);
  }else{
   await admin.from("strimmer_marketplace_payout_requests").update({transfer_status:verifiedStatus||"pending"}).eq("id",payout.id).eq("transfer_reference",reference);
  }
  return json({received:true,marketplace_payout:true,transfer_status:verifiedStatus});
 }
 if(eventName!=="charge.success")return json({received:true});
 if(reference.startsWith("STRIMMER_CHAPTER_")){
  const {data:order,error:orderError}=await admin.from("strimmer_chapter_orders").select("id,chapter_id,buyer_id,amount,currency,status").eq("provider_reference",reference).maybeSingle();
  if(orderError||!order)return json({error:"Chapter payment reference not found"},404);
  if(Math.abs(Number(order.amount)-amount)>0.01||String(order.currency).toUpperCase()!==currency)return json({error:"Chapter payment amount or currency mismatch"},400);
  if(String(data.metadata?.purchase_type||"")!=="chapter"||String(data.metadata?.buyer_id||"")!==order.buyer_id||String(data.metadata?.chapter_id||"")!==order.chapter_id)return json({error:"Chapter payment metadata mismatch"},400);
  if(order.status!=="paid"){
   const {error:updateError}=await admin.from("strimmer_chapter_orders").update({status:"paid",paid_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",order.id).in("status",["pending","processing"]);
   if(updateError)return json({error:"Verified chapter payment could not be recorded"},500);
  }
  return json({received:true,chapter:true});
 }
 if(reference.startsWith("STRIMMER_ART_")){
  const {data:payment,error:paymentError}=await admin.from("strimmer_art_payments").select("id,auction_id,buyer_id,amount,currency,status").eq("provider_reference",reference).maybeSingle();
  if(paymentError||!payment)return json({error:"Art auction payment reference not found"},404);
  if(Math.abs(Number(payment.amount)-amount)>0.01||String(payment.currency).toUpperCase()!==currency)return json({error:"Art auction payment amount or currency mismatch"},400);
  if(String(data.metadata?.buyer_id||"")!==payment.buyer_id||String(data.metadata?.auction_id||"")!==payment.auction_id||String(data.metadata?.strimmer_payment_id||"")!==payment.id)return json({error:"Art auction payment metadata mismatch"},400);
  if(payment.status!=="paid"){
   const now=new Date().toISOString();
   const {error:updateError}=await admin.from("strimmer_art_payments").update({status:"paid",paid_at:now,updated_at:now}).eq("id",payment.id).in("status",["pending","processing"]);
   if(updateError)return json({error:"Verified art payment could not be recorded"},500);
   const {error:auctionError}=await admin.from("strimmer_art_auctions").update({status:"paid",updated_at:now}).eq("id",payment.auction_id);
   if(auctionError)return json({error:"Payment recorded; auction status reconciliation required"},500);
  }
  return json({received:true,art_auction:true});
 }
 if(reference.startsWith("STRIMMER_MARKET_")){
  const {data:order,error:orderError}=await admin.from("strimmer_marketplace_orders").select("id,creation_id,buyer_id,amount,currency,status").eq("provider_reference",reference).maybeSingle();
  if(orderError||!order)return json({error:"Marketplace order reference not found"},404);
  if(Math.abs(Number(order.amount)-amount)>0.01||String(order.currency).toUpperCase()!==currency)return json({error:"Marketplace payment amount or currency mismatch"},400);
  if(String(data.metadata?.buyer_id||"")!==order.buyer_id||String(data.metadata?.creation_id||"")!==order.creation_id)return json({error:"Marketplace payment metadata mismatch"},400);
  if(order.status!=="paid"){
   const {error:updateError}=await admin.from("strimmer_marketplace_orders").update({status:"paid",paid_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",order.id).in("status",["pending","processing"]);
   if(updateError)return json({error:"Payment verified; marketplace order update failed"},500);
  }
  return json({received:true,marketplace:true});
 }
 const {data:gift,error}=await admin.from("stream_gifts").select("*").eq("paystack_reference",reference).maybeSingle();
 if(error||!gift)return json({error:"Gift reference not found"},404);
 if(Math.abs(Number(gift.amount)-amount)>0.01||gift.currency!==currency)return json({error:"Payment amount or currency mismatch"},400);
 if(String(data.metadata?.purpose||"")!=="strimmer_stream_gift"||String(data.metadata?.gift_id||"")!==gift.id||String(data.metadata?.creator_id||"")!==gift.creator_id||String(data.metadata?.live_session_id||"")!==(gift.live_session_id||""))return json({error:"Stream gift payment metadata mismatch"},400);
 if(gift.payment_status==="paid"){
  const {data:existingLedger}=await admin.from("creator_ledger").select("id").eq("gift_id",gift.id).maybeSingle();
  if(!existingLedger){const {error:repairError}=await admin.from("creator_ledger").insert({creator_id:gift.creator_id,gift_id:gift.id,entry_type:"stream_credit",amount:gift.creator_net,currency:gift.currency,note:"Verified Stream gift"});if(repairError)return json({error:"Paid gift needs ledger reconciliation"},500);}
  return json({received:true,duplicate:true});
 }
 const {data:setting}=await admin.from("strimmer_platform_settings").select("setting_value").eq("setting_key","stream_platform_commission_percent").maybeSingle();
 const platformFee=Number((amount*0.20).toFixed(2));
 const gatewayFee=Number((Math.max(0,Number(data.fees||0)/100)).toFixed(2)),creatorNet=Number(Math.max(0,amount-platformFee).toFixed(2));
 const {data:updated,error:updateError}=await admin.from("stream_gifts").update({payment_status:"paid",paid_at:new Date().toISOString(),platform_fee:platformFee,gateway_fee:gatewayFee,creator_net:creatorNet}).eq("id",gift.id).eq("payment_status","pending").select("id").maybeSingle();
 if(updateError)return json({error:"Could not record successful gift"},500);
 if(updated){const {error:ledgerError}=await admin.from("creator_ledger").insert({creator_id:gift.creator_id,gift_id:gift.id,entry_type:"stream_credit",amount:creatorNet,currency,note:"Verified Stream gift"});if(ledgerError)return json({error:"Gift verified; ledger reconciliation required"},500);}
 return json({received:true});
});