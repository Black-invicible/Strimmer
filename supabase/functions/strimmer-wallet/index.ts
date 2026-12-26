import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
function envKey(name:string,legacy:string){try{const v=JSON.parse(Deno.env.get(name)||"{}");if(v.default)return v.default;}catch{}return Deno.env.get(legacy)||"";}
const ref=()=>"STRMW"+crypto.randomUUID().replaceAll("-","").toUpperCase();
async function paystack(path:string,key:string,body?:unknown){const r=await fetch("https://api.paystack.co"+path,{method:body?"POST":"GET",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json().catch(()=>({}));if(!r.ok||d.status!==true)throw new Error(String(d.message||"Paystack request failed."));return d.data;}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 const auth=req.headers.get("Authorization")||"";if(!auth.startsWith("Bearer "))return reply({error:"Sign in to use your wallet."},401);
 const url=Deno.env.get("SUPABASE_URL")||"",anon=envKey("SUPABASE_PUBLISHABLE_KEYS","SUPABASE_ANON_KEY"),service=envKey("SUPABASE_SECRET_KEYS","SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service)return reply({error:"Wallet service is not configured."},503);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}}}),admin=createClient(url,service);
 const {data:{user},error:userError}=await userClient.auth.getUser();if(userError||!user)return reply({error:"Your session expired. Sign in again."},401);
 try{
  const body=await req.json(),action=String(body.action||"");
  if(action==="mine"){
   const {data:pending}=await admin.from("strimmer_wallet_ledger").select("id,source_type,source_id,creator_amount,original_currency").eq("user_id",user.id).eq("entry_type","earning").eq("status","conversion_pending").limit(50);
   const rates=new Map<string,number>();
   for(const row of pending||[]){
    const currency=String(row.original_currency||"").toUpperCase();if(!currency||currency==="NGN")continue;
    try{
     let rate=rates.get(currency);if(!rate){const response=await fetch("https://open.er-api.com/v6/latest/"+encodeURIComponent(currency));const data=await response.json();rate=Number(data?.rates?.NGN);if(!response.ok||!Number.isFinite(rate)||rate<=0)continue;rates.set(currency,rate);}
     const ngn=Number(row.creator_amount)*rate,strm=ngn/100;
     const {data:splitProfile}=await admin.from("strimmer_art_payout_profiles").select("subaccount_code,status").eq("user_id",user.id).maybeSingle();
     const direct=splitProfile?.status==="active"&&Boolean(splitProfile?.subaccount_code);
     const {error}=await admin.from("strimmer_wallet_ledger").update({exchange_rate_to_ngn:rate,amount_ngn:ngn,amount_strm:strm,status:direct?"paid_direct":"available",description:"Creator earnings · 80% share · "+currency+(direct?" paid directly to bank":" converted to NGN")}).eq("id",row.id).eq("status","conversion_pending");
     if(!error)await admin.from("strimmer_platform_wallet_ledger").update({exchange_rate_to_ngn:rate,amount_ngn:Number(row.creator_amount)/0.8*0.2*rate}).eq("source_type",row.source_type).eq("source_id",row.source_id);
    }catch(e){console.warn("Wallet FX conversion deferred",currency,e);}
   }
   const [{data:ledger,error:ledgerError},{data:payouts,error:payoutError},{data:profile,error:profileError}]=await Promise.all([
    admin.from("strimmer_wallet_ledger").select("id,entry_type,source_type,gross_amount,creator_amount,original_currency,amount_ngn,amount_strm,status,description,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100),
    admin.from("strimmer_wallet_payout_requests").select("id,amount_strm,amount_ngn,status,paystack_reference,transfer_status,requested_at").eq("user_id",user.id).order("requested_at",{ascending:false}).limit(50),
    admin.from("strimmer_art_payout_profiles").select("bank_name,account_name,account_last4,status,subaccount_code").eq("user_id",user.id).maybeSingle()
   ]);
   if(ledgerError||payoutError||profileError)return reply({error:"Could not load wallet records."},500);
   const earning=(ledger||[]).filter((x:any)=>x.entry_type==="earning"&&x.amount_strm!=null);
   const total=earning.reduce((s:number,x:any)=>s+Number(x.amount_strm||0),0);
   const available=earning.filter((x:any)=>x.status==="available").reduce((s:number,x:any)=>s+Number(x.amount_strm||0),0);
   const paid=(payouts||[]).filter((x:any)=>x.status==="paid").reduce((s:number,x:any)=>s+Number(x.amount_strm||0),0);
   const reserved=(payouts||[]).filter((x:any)=>["requested","processing","paid"].includes(x.status)).reduce((s:number,x:any)=>s+Number(x.amount_strm||0),0);
   return reply({summary:{total_earned_strm:total,available_strm:Math.max(0,available-reserved),pending_conversion_count:(ledger||[]).filter((x:any)=>x.status==="conversion_pending").length,total_withdrawn_strm:paid},transactions:ledger||[],payouts:payouts||[],payout_profile:profile?{bank_name:profile.bank_name,account_name:profile.account_name,account_last4:profile.account_last4,status:profile.status,split_enabled:Boolean(profile.subaccount_code)}:null});
  }
  const paystackKey=Deno.env.get("PAYSTACK_SECRET_KEY")||"";
  if(action==="withdraw"){
   const amount=Number(body.amount_strm);if(!Number.isFinite(amount)||amount<=0||amount>100000000)return reply({error:"Enter a valid STRM withdrawal amount."},400);
   if(!paystackKey)return reply({error:"Paystack transfers are not configured. Your wallet balance is safe; contact Strimmer support."},503);
   const {data:request,error}=await userClient.rpc("strimmer_request_wallet_withdrawal",{p_amount_strm:amount});
   if(error||!request?.id)return reply({error:error?.message||"Could not reserve this withdrawal."},400);
   const {data:profile,error:profileError}=await admin.from("strimmer_art_payout_profiles").select("recipient_code,status").eq("user_id",user.id).maybeSingle();
   if(profileError||!profile||profile.status!=="active"||!profile.recipient_code){await admin.from("strimmer_wallet_payout_requests").update({status:"failed",failure_reason:"No verified payout recipient."}).eq("id",request.id);return reply({error:"Your verified payout account is unavailable. Your balance has been released; verify your bank account and try again."},409);}
   const reference=ref();
   const {data:reserved,error:reserveError}=await admin.from("strimmer_wallet_payout_requests").update({status:"processing",paystack_reference:reference,transfer_status:"initiating"}).eq("id",request.id).eq("status","requested").is("paystack_reference",null).select("id").maybeSingle();
   if(reserveError||!reserved)return reply({error:"Could not reserve this transfer. Refresh your wallet before retrying."},409);
   try{
    const transfer=await paystack("/transfer",paystackKey,{source:"balance",amount:Math.round(Number(request.amount_ngn)*100),recipient:profile.recipient_code,reference,reason:"Strimmer STRM wallet withdrawal"});
    const transferStatus=String(transfer.status||"pending").toLowerCase();
    await admin.from("strimmer_wallet_payout_requests").update({transfer_code:transfer.transfer_code||null,transfer_status:transferStatus}).eq("id",request.id).eq("paystack_reference",reference);
    return reply({success:true,request_id:request.id,reference,otp_required:transferStatus==="otp",message:transferStatus==="otp"?"Paystack requires an OTP to authorize this transfer.": "Withdrawal submitted to Paystack. Use Verify to confirm when it completes."});
   }catch(e){
    const message=e instanceof Error?e.message:"Transfer initiation response was unclear.";
    // Paystack's Starter-tier third-party payout rejection is definitive: no transfer was initiated.
    if(message.toLowerCase().includes("third party payouts as a starter business")){
     await admin.from("strimmer_wallet_payout_requests").update({status:"failed",transfer_status:"failed",failure_reason:message}).eq("id",request.id).eq("paystack_reference",reference);
     return reply({error:"Your Paystack account is on Starter level and cannot send payouts to other users. Upgrade/enable transfers with Paystack, then submit a new withdrawal. Your STRM balance has been released.",request_id:request.id,reference},409);
    }
    // Keep a reference on ambiguous network/API failures to prevent duplicate transfers.
    await admin.from("strimmer_wallet_payout_requests").update({transfer_status:"verify_required",failure_reason:message}).eq("id",request.id).eq("paystack_reference",reference);
    return reply({error:"Paystack did not confirm the transfer request. Your withdrawal is held safely; use Verify before trying again.",request_id:request.id,reference},502);
   }
  }
  if(action==="finalize_otp"){
   const id=String(body.request_id||""),otp=String(body.otp||"").trim();if(!id||!/^\\d{4,8}$/.test(otp))return reply({error:"Enter the Paystack OTP."},400);
   const {data:r}=await admin.from("strimmer_wallet_payout_requests").select("id,paystack_reference,transfer_code,status,transfer_status").eq("id",id).eq("user_id",user.id).maybeSingle();
   if(!r||r.status!=="processing"||r.transfer_status!=="otp"||!r.transfer_code)return reply({error:"This payout is not waiting for OTP approval."},409);
   const data=await paystack("/transfer/finalize_transfer",paystackKey,{transfer_code:r.transfer_code,otp});
   await admin.from("strimmer_wallet_payout_requests").update({transfer_status:String(data.status||"pending").toLowerCase()}).eq("id",id).eq("paystack_reference",r.paystack_reference);
   return reply({success:true,message:"OTP accepted. Verify the transfer status after Paystack processes it."});
  }
  if(action==="verify"){
   const id=String(body.request_id||"");if(!id)return reply({error:"Withdrawal ID is required."},400);
   const {data:r,error}=await admin.from("strimmer_wallet_payout_requests").select("id,user_id,amount_ngn,paystack_reference,status").eq("id",id).eq("user_id",user.id).maybeSingle();
   if(error||!r)return reply({error:"Withdrawal not found."},404);if(r.status==="paid")return reply({success:true,message:"This withdrawal is already marked paid."});
   if(!r.paystack_reference)return reply({error:"No Paystack transfer reference exists for this withdrawal."},409);
   const transfer=await paystack("/transfer/verify/"+encodeURIComponent(r.paystack_reference),paystackKey);
   const status=String(transfer.status||"").toLowerCase(),amount=Number(transfer.amount)/100,currency=String(transfer.currency||"").toUpperCase();
   if(Math.abs(amount-Number(r.amount_ngn))>0.01||currency!=="NGN")return reply({error:"Paystack's transfer amount or currency does not match this withdrawal. It remains under review."},409);
   if(status==="success"){await admin.from("strimmer_wallet_payout_requests").update({status:"paid",transfer_status:"success",processed_at:new Date().toISOString()}).eq("id",id).eq("user_id",user.id).eq("status","processing");return reply({success:true,message:"Withdrawal completed successfully."});}
   if(["failed","reversed"].includes(status)){await admin.from("strimmer_wallet_payout_requests").update({status:"failed",transfer_status:status,failure_reason:"Paystack reported "+status}).eq("id",id).eq("user_id",user.id).eq("status","processing");return reply({success:true,message:"Paystack reports this transfer failed. The reserved STRM balance has been released."});}
   await admin.from("strimmer_wallet_payout_requests").update({transfer_status:status||"pending"}).eq("id",id).eq("user_id",user.id);
   return reply({success:true,message:"Paystack has not confirmed completion yet. Your withdrawal remains processing."});
  }
  return reply({error:"Unknown wallet action."},400);
 }catch(e){console.error("Strimmer wallet error",e);return reply({error:e instanceof Error?e.message:"Wallet request failed."},500);}
});