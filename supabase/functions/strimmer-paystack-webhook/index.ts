import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
function keyFromEnv(name:string,legacy:string){try{const keys=JSON.parse(Deno.env.get(name)||"{}");if(keys.default)return keys.default;}catch{}return Deno.env.get(legacy)||"";}
const hex=(bytes:Uint8Array)=>Array.from(bytes).map(b=>b.toString(16).padStart(2,"0")).join("");
async function hmac(secret:string,message:Uint8Array){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-512"},false,["sign"]);return hex(new Uint8Array(await crypto.subtle.sign("HMAC",key,message)));}
function safeEqual(a:string,b:string){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const raw=new Uint8Array(await req.arrayBuffer()),paystackKey=Deno.env.get("PAYSTACK_SECRET_KEY")||"",signingSecret=Deno.env.get("PAYSTACK_WEBHOOK_SECRET")||"";
 const modern=req.headers.get("Paystack-Signature")||"",legacy=req.headers.get("x-paystack-signature")||"";let valid=false;
 if(modern&&signingSecret){const parts=modern.split(","),timestamp=parts.find(x=>x.trim().startsWith("t="))?.trim().slice(2),signatures=parts.filter(x=>x.trim().startsWith("v1=")).map(x=>x.trim().slice(3).split(":").pop()||""),t=Number(timestamp);
  if(timestamp&&Number.isFinite(t)&&Math.abs(Date.now()/1000-t)<=300){const prefix=new TextEncoder().encode(timestamp+"."),combined=new Uint8Array(prefix.length+raw.length);combined.set(prefix);combined.set(raw,prefix.length);const expected=await hmac(signingSecret,combined);valid=signatures.some(sig=>safeEqual(expected,sig));}}
 // Legacy signature is accepted only when Paystack did not send its modern signature header.
 if(!modern&&legacy&&paystackKey)valid=safeEqual(await hmac(paystackKey,raw),legacy);
 if(!valid)return json({error:"Invalid webhook signature"},401);
 let event:any;try{event=JSON.parse(new TextDecoder().decode(raw));}catch{return json({error:"Invalid JSON"},400);}
 if(event.event!=="charge.success")return json({received:true});
 const data=event.data||{},reference=String(data.reference||""),amount=Number(data.amount)/100,currency=String(data.currency||"").toUpperCase();
 if(!reference||data.status!=="success"||!Number.isFinite(amount)||amount<=0)return json({received:true});
 const secretKey=keyFromEnv("SUPABASE_SECRET_KEYS","SUPABASE_SERVICE_ROLE_KEY");if(!secretKey)return json({error:"Supabase server key is not configured"},500);
 const admin=createClient(Deno.env.get("SUPABASE_URL")!,secretKey);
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
 if(gift.payment_status==="paid"){
  const {data:existingLedger}=await admin.from("creator_ledger").select("id").eq("gift_id",gift.id).maybeSingle();
  if(!existingLedger){const {error:repairError}=await admin.from("creator_ledger").insert({creator_id:gift.creator_id,gift_id:gift.id,entry_type:"stream_credit",amount:gift.creator_net,currency:gift.currency,note:"Verified Stream gift"});if(repairError)return json({error:"Paid gift needs ledger reconciliation"},500);}
  return json({received:true,duplicate:true});
 }
 const {data:setting}=await admin.from("strimmer_platform_settings").select("setting_value").eq("setting_key","stream_platform_commission_percent").maybeSingle();
 const percent=Math.min(25,Math.max(0,Number(setting?.setting_value??0)||0)),platformFee=Number((amount*percent/100).toFixed(2));
 const gatewayFee=Number((Math.max(0,Number(data.fees||0)/100)).toFixed(2)),creatorNet=Number(Math.max(0,amount-platformFee-gatewayFee).toFixed(2));
 const {data:updated,error:updateError}=await admin.from("stream_gifts").update({payment_status:"paid",paid_at:new Date().toISOString(),platform_fee:platformFee,gateway_fee:gatewayFee,creator_net:creatorNet}).eq("id",gift.id).eq("payment_status","pending").select("id").maybeSingle();
 if(updateError)return json({error:"Could not record successful gift"},500);
 if(updated){const {error:ledgerError}=await admin.from("creator_ledger").insert({creator_id:gift.creator_id,gift_id:gift.id,entry_type:"stream_credit",amount:creatorNet,currency,note:"Verified Stream gift"});if(ledgerError)return json({error:"Gift verified; ledger reconciliation required"},500);}
 return json({received:true});
});