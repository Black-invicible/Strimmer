import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
function envKey(name:string,legacy:string){try{const x=JSON.parse(Deno.env.get(name)||"{}");if(x.default)return x.default;}catch{}return Deno.env.get(legacy)||"";}
const makeRef=()=> "STRMMP"+crypto.randomUUID().replaceAll("-","").toUpperCase();
async function paystack(path:string,secret:string,body?:unknown){
 const response=await fetch("https://api.paystack.co"+path,{method:body?"POST":"GET",headers:{"Authorization":"Bearer "+secret,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});
 const data=await response.json().catch(()=>({}));
 if(!response.ok||data.status!==true)throw new Error(String(data.message||"Paystack request failed."));
 return data.data;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const auth=req.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))return reply({error:"Sign in as an administrator."},401);
 const url=Deno.env.get("SUPABASE_URL")||"",publicKey=envKey("SUPABASE_PUBLISHABLE_KEYS","SUPABASE_ANON_KEY"),serviceKey=envKey("SUPABASE_SECRET_KEYS","SUPABASE_SERVICE_ROLE_KEY"),paystackKey=Deno.env.get("PAYSTACK_SECRET_KEY")||"";
 if(!url||!publicKey||!serviceKey||!paystackKey)return reply({error:"Payout service is not configured. Check Supabase Edge Function secrets."},503);
 const userClient=createClient(url,publicKey,{global:{headers:{Authorization:auth}}});
 const {data:{user},error:userError}=await userClient.auth.getUser();
 if(userError||!user)return reply({error:"Your session has expired. Sign in again."},401);
 const admin=createClient(url,serviceKey);
 const {data:allow}=await admin.from("strimmer_admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
 if(!allow)return reply({error:"Administrator access is required."},403);
 try{
  const body=await req.json(),action=String(body.action||""),id=String(body.request_id||"");
  if(action==="list"){
   const {data:items,error}=await admin.from("strimmer_marketplace_payout_requests").select("id,seller_id,amount,currency,status,admin_note,transfer_reference,transfer_code,transfer_status,transfer_initiated_at,transfer_completed_at,requested_at,processed_at").order("requested_at",{ascending:false}).limit(250);
   if(error)return reply({error:"Could not load payout queue."},500);
   const ids=[...new Set((items||[]).map((x:any)=>x.seller_id))];
   const [{data:profiles},{data:banks}]=ids.length?await Promise.all([admin.from("profiles").select("id,username,display_name").in("id",ids),admin.from("strimmer_art_payout_profiles").select("user_id,bank_name,account_name,account_last4,status").in("user_id",ids)]):[{data:[]},{data:[]}];
   const pm=new Map((profiles||[]).map((x:any)=>[x.id,x])),bm=new Map((banks||[]).map((x:any)=>[x.user_id,x]));
   return reply({requests:(items||[]).map((x:any)=>({...x,profile:pm.get(x.seller_id)||{},payout_profile:bm.get(x.seller_id)||{}}))});
  }
  if(!id)return reply({error:"Payout request ID is required."},400);
  const {data:r,error:readError}=await admin.from("strimmer_marketplace_payout_requests").select("id,seller_id,amount,currency,status,transfer_reference,transfer_code,transfer_status").eq("id",id).maybeSingle();
  if(readError||!r)return reply({error:"Payout request not found."},404);
  if(String(r.currency).toUpperCase()!=="NGN"||!Number.isFinite(Number(r.amount))||Number(r.amount)<=0)return reply({error:"Only valid NGN payouts can be transferred."},400);
  if(action==="initiate"){
   if(r.status!=="approved")return reply({error:"Only an approved payout can be sent."},409);
   if(r.transfer_reference||r.transfer_status)return reply({error:"A transfer has already been started or recorded. Verify its existing reference instead of sending again."},409);
   const {data:profile,error:profileError}=await admin.from("strimmer_art_payout_profiles").select("recipient_code,status").eq("user_id",r.seller_id).maybeSingle();
   if(profileError||!profile||profile.status!=="active"||!profile.recipient_code)return reply({error:"The creator does not have an active verified bank recipient."},409);
   const reference=makeRef();
   const {data:reserved,error:reserveError}=await admin.from("strimmer_marketplace_payout_requests").update({transfer_reference:reference,transfer_status:"initiating",transfer_initiated_at:new Date().toISOString()}).eq("id",id).eq("status","approved").is("transfer_reference",null).select("id").maybeSingle();
   if(reserveError||!reserved)return reply({error:"Could not reserve this transfer. Refresh and check its status."},409);
   let transfer:any;
   try{transfer=await paystack("/transfer",paystackKey,{source:"balance",amount:Math.round(Number(r.amount)*100),recipient:profile.recipient_code,reference,reason:"Strimmer Marketplace creator payout"});}
   catch(e){
    const msg=e instanceof Error?e.message:"Paystack initiation failed.";
    await admin.from("strimmer_marketplace_payout_requests").update({transfer_status:"initiation_failed"}).eq("id",id).eq("transfer_reference",reference);
    return reply({error:msg,reference},502);
   }
   const status=String(transfer.status||"").toLowerCase()==="otp"?"otp":"pending";
   const {error:updateError}=await admin.from("strimmer_marketplace_payout_requests").update({status:"processing",transfer_code:transfer.transfer_code||null,transfer_status:status,provider_transfer_code:transfer.transfer_code||null}).eq("id",id).eq("transfer_reference",reference);
   if(updateError)return reply({error:"Paystack accepted the transfer, but Strimmer could not save its response. Use Verify transfer; do not initiate another transfer.",reference},500);
   return reply({success:true,reference,transfer_status:status,otp_required:status==="otp",message:status==="otp"?"Paystack requires OTP approval. Enter the OTP to finalize this transfer.":"Transfer submitted to Paystack. Verify its final status before marking it paid."});
  }
  if(action==="finalize_otp"){
   if(r.status!=="processing"||r.transfer_status!=="otp"||!r.transfer_code)return reply({error:"This transfer is not waiting for OTP."},409);
   const otp=String(body.otp||"").trim();
   if(!/^\d{4,8}$/.test(otp))return reply({error:"Enter the OTP provided by Paystack."},400);
   const data=await paystack("/transfer/finalize_transfer",paystackKey,{transfer_code:r.transfer_code,otp});
   await admin.from("strimmer_marketplace_payout_requests").update({transfer_status:String(data.status||"pending").toLowerCase()==="otp"?"otp":"pending"}).eq("id",id).eq("transfer_reference",r.transfer_reference);
   return reply({success:true,reference:r.transfer_reference,transfer_status:"pending",message:"OTP accepted. Verify the transfer before it is marked paid."});
  }
  if(action==="verify"){
   if(!r.transfer_reference)return reply({error:"No transfer reference exists for this payout."},409);
   const data=await paystack("/transfer/verify/"+encodeURIComponent(r.transfer_reference),paystackKey);
   const status=String(data.status||"").toLowerCase(),amount=Number(data.amount)/100,currency=String(data.currency||"").toUpperCase();
   if(Math.abs(amount-Number(r.amount))>0.01||currency!=="NGN")return reply({error:"Paystack transfer amount or currency does not match this payout. It remains under review."},409);
   const {data:verifiedRecipient}=await admin.from("strimmer_art_payout_profiles").select("recipient_code").eq("user_id",r.seller_id).maybeSingle();
   const returnedRecipient=String(data.recipient?.recipient_code||data.recipient_code||"");
   if(!verifiedRecipient?.recipient_code||returnedRecipient!==String(verifiedRecipient.recipient_code))return reply({error:"Paystack recipient does not match this creator's verified bank account. Keep this payout under review."},409);
   if(status==="success"){
    const now=new Date().toISOString();
    const {error}=await admin.from("strimmer_marketplace_payout_requests").update({status:"paid",transfer_status:"success",transfer_completed_at:now,processed_at:now,provider_transfer_code:data.transfer_code||r.transfer_code}).eq("id",id).eq("transfer_reference",r.transfer_reference).eq("status","processing");
    if(error)return reply({error:"Transfer is successful at Paystack, but Strimmer could not update the record. Recheck the same reference."},500);
    return reply({success:true,reference:r.transfer_reference,transfer_status:"success",payout_status:"paid"});
   }
   if(["failed","reversed"].includes(status)){
    const {error}=await admin.from("strimmer_marketplace_payout_requests").update({status:"failed",transfer_status:status,processed_at:new Date().toISOString()}).eq("id",id).eq("transfer_reference",r.transfer_reference).eq("status","processing");
    if(error)return reply({error:"Paystack reports a failed transfer, but Strimmer could not update the record."},500);
    return reply({success:true,reference:r.transfer_reference,transfer_status:status,payout_status:"failed"});
   }
   await admin.from("strimmer_marketplace_payout_requests").update({transfer_status:status||"pending"}).eq("id",id).eq("transfer_reference",r.transfer_reference);
   return reply({success:true,reference:r.transfer_reference,transfer_status:status||"pending",payout_status:"processing",message:"Paystack has not confirmed a completed transfer yet."});
  }
  return reply({error:"Unknown payout action."},400);
 }catch(e){return reply({error:e instanceof Error?e.message:"Payout operation failed."},500);}
});