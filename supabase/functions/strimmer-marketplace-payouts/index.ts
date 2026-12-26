import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
function envKey(name:string,legacy:string){try{const x=JSON.parse(Deno.env.get(name)||"{}");if(x.default)return x.default;}catch{}return Deno.env.get(legacy)||"";}
async function recipientDetails(code:string,key:string){
 const response=await fetch("https://api.paystack.co/transferrecipient/"+encodeURIComponent(code),{headers:{Authorization:"Bearer "+key}});
 const data=await response.json().catch(()=>({}));
 if(!response.ok||data.status!==true)throw new Error(String(data.message||"Recipient lookup failed."));
 return data.data?.details||{};
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 const auth=req.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))return reply({error:"Sign in as an administrator."},401);
 const url=Deno.env.get("SUPABASE_URL")||"",publicKey=envKey("SUPABASE_PUBLISHABLE_KEYS","SUPABASE_ANON_KEY"),serviceKey=envKey("SUPABASE_SECRET_KEYS","SUPABASE_SERVICE_ROLE_KEY"),paystackKey=Deno.env.get("PAYSTACK_SECRET_KEY")||"";
 if(!url||!publicKey||!serviceKey)return reply({error:"Payout service is not configured."},503);
 const userClient=createClient(url,publicKey,{global:{headers:{Authorization:auth}}});
 const {data:{user},error:userError}=await userClient.auth.getUser();
 if(userError||!user)return reply({error:"Your session has expired. Sign in again."},401);
 const admin=createClient(url,serviceKey);
 const {data:allow}=await admin.from("strimmer_admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
 if(!allow)return reply({error:"Administrator access is required."},403);
 try{
  const body=await req.json();
  if(String(body.action||"")!=="list")return reply({error:"Automatic Paystack marketplace payouts are disabled. Use the Admin Control Centre to approve a request, send the bank transfer manually, and record its reference."},410);
  const {data:items,error}=await admin.from("strimmer_marketplace_payout_requests").select("id,seller_id,amount,currency,status,admin_note,transfer_reference,transfer_code,transfer_status,transfer_initiated_at,transfer_completed_at,requested_at,processed_at").order("requested_at",{ascending:false}).limit(250);
  if(error)return reply({error:"Could not load payout queue."},500);
  const ids=[...new Set((items||[]).map((x:any)=>x.seller_id))];
  const [{data:profiles},{data:banks}]=ids.length?await Promise.all([
   admin.from("profiles").select("id,username,display_name").in("id",ids),
   admin.from("strimmer_art_payout_profiles").select("user_id,bank_name,account_name,account_last4,recipient_code,status,bank_code").in("user_id",ids)
  ]):[{data:[]},{data:[]}];
  const pm=new Map((profiles||[]).map((x:any)=>[x.id,x])),bm=new Map((banks||[]).map((x:any)=>[x.user_id,x]));
  const requests=[];
  for(const row of items||[]){
   const bank:any=bm.get(row.seller_id)||{};
   let accountNumber="",bankCode=String(bank.bank_code||"");
   if(bank.recipient_code&&paystackKey){
    try{const details=await recipientDetails(String(bank.recipient_code),paystackKey);accountNumber=String(details.account_number||"");bankCode=String(details.bank_code||bankCode);}catch(e){console.warn("Marketplace payout bank details lookup failed",row.id,e);}
   }
   const profile:any=pm.get(row.seller_id)||{};
   requests.push({id:row.id,request_id:row.id,seller_id:row.seller_id,amount:row.amount,currency:row.currency,status:row.status,admin_note:row.admin_note,transfer_reference:row.transfer_reference,transfer_status:row.transfer_status,transfer_initiated_at:row.transfer_initiated_at,transfer_completed_at:row.transfer_completed_at,requested_at:row.requested_at,processed_at:row.processed_at,creator_username:profile.username||null,creator_display_name:profile.display_name||null,bank_name:bank.bank_name||null,account_name:bank.account_name||null,account_last4:bank.account_last4||null,account_number:accountNumber,bank_code:bankCode,payout_account_status:bank.status||"missing",profile,payout_profile:{...bank,account_number:accountNumber,bank_code:bankCode}});
  }
  return reply({requests});
 }catch(error){return reply({error:error instanceof Error?error.message:"Payout queue could not load."},500);}
});