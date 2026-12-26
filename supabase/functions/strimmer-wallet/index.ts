import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
function envKey(name:string,legacy:string){try{const v=JSON.parse(Deno.env.get(name)||"{}");if(v.default)return v.default;}catch{}return Deno.env.get(legacy)||"";}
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
     const direct=false;
     const {error}=await admin.from("strimmer_wallet_ledger").update({exchange_rate_to_ngn:rate,amount_ngn:ngn,amount_strm:strm,status:direct?"paid_direct":"available",description:"Creator earnings · 80% share · "+currency+(direct?" paid directly to bank":" converted to NGN")}).eq("id",row.id).eq("status","conversion_pending");
     if(!error)await admin.from("strimmer_platform_wallet_ledger").update({exchange_rate_to_ngn:rate,amount_ngn:Number(row.creator_amount)/0.8*0.2*rate}).eq("source_type",row.source_type).eq("source_id",row.source_id);
    }catch(e){console.warn("Wallet FX conversion deferred",currency,e);}
   }
   const [{data:ledger,error:ledgerError},{data:payouts,error:payoutError},{data:profile,error:profileError}]=await Promise.all([
    admin.from("strimmer_wallet_ledger").select("id,entry_type,source_type,gross_amount,creator_amount,original_currency,amount_ngn,amount_strm,status,description,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100),
    admin.from("strimmer_wallet_payout_requests").select("id,amount_strm,amount_ngn,status,paystack_reference,transfer_status,transfer_reference,admin_note,requested_at,processed_at").eq("user_id",user.id).order("requested_at",{ascending:false}).limit(50),
    admin.from("strimmer_art_payout_profiles").select("bank_name,account_name,account_last4,status,recipient_code").eq("user_id",user.id).maybeSingle()
   ]);
   if(ledgerError||payoutError||profileError)return reply({error:"Could not load wallet records."},500);
   const earning=(ledger||[]).filter((x:any)=>x.entry_type==="earning"&&x.amount_strm!=null);
   const total=earning.reduce((s:number,x:any)=>s+Number(x.amount_strm||0),0);
   const available=earning.filter((x:any)=>x.status==="available").reduce((s:number,x:any)=>s+Number(x.amount_strm||0),0);
   const paid=(payouts||[]).filter((x:any)=>x.status==="paid").reduce((s:number,x:any)=>s+Number(x.amount_strm||0),0);
   const reserved=(payouts||[]).filter((x:any)=>["requested","processing","paid"].includes(x.status)).reduce((s:number,x:any)=>s+Number(x.amount_strm||0),0);
   return reply({summary:{total_earned_strm:total,available_strm:Math.max(0,available-reserved),pending_conversion_count:(ledger||[]).filter((x:any)=>x.status==="conversion_pending").length,total_withdrawn_strm:paid},transactions:ledger||[],payouts:payouts||[],payout_profile:profile?{bank_name:profile.bank_name,account_name:profile.account_name,account_last4:profile.account_last4,status:profile.status,payout_enabled:Boolean(profile.status==="active"&&profile.recipient_code)}:null});
  }
  const paystackKey=Deno.env.get("PAYSTACK_SECRET_KEY")||"";
  if(action==="withdraw"){
   const amount=Number(body.amount_strm);
   if(!Number.isFinite(amount)||amount<=0||amount>100000000)return reply({error:"Enter a valid STRM withdrawal amount."},400);
   const {data:request,error}=await userClient.rpc("strimmer_request_wallet_withdrawal",{p_amount_strm:amount});
   if(error||!request?.id)return reply({error:error?.message||"Could not reserve this withdrawal."},400);
   return reply({success:true,request_id:request.id,status:"requested",message:"Your withdrawal request has been submitted for manual review by Strimmer. Your balance is reserved while it is reviewed; you will be notified when it is approved or paid."});
  }
  if(action==="admin_list"){
   const {data:membership,error:membershipError}=await admin.from("strimmer_admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
   if(membershipError||!membership)return reply({error:"Administrator access required."},403);
   const {data:rows,error:rowsError}=await admin.from("strimmer_wallet_payout_requests").select("id,user_id,amount_strm,amount_ngn,currency,status,admin_note,transfer_reference,requested_at,processed_at").order("requested_at",{ascending:false}).limit(250);
   if(rowsError)return reply({error:"Could not load wallet withdrawal requests."},500);
   const ids=[...new Set((rows||[]).map((r:any)=>r.user_id))];
   const [{data:profiles},{data:banks}]=await Promise.all([
    ids.length?admin.from("profiles").select("id,display_name,username").in("id",ids):Promise.resolve({data:[]}),
    ids.length?admin.from("strimmer_art_payout_profiles").select("user_id,bank_name,account_name,account_last4,recipient_code,status").in("user_id",ids):Promise.resolve({data:[]})
   ]);
   const profileMap=new Map((profiles||[]).map((p:any)=>[p.id,p]));
   const bankMap=new Map((banks||[]).map((b:any)=>[b.user_id,b]));
   const payouts=[];
   for(const row of rows||[]){
    const bank:any=bankMap.get(row.user_id)||null;
    let accountNumber="",bankCode="";
    if(bank?.recipient_code&&paystackKey){
     try{const recipient=await paystack("/transferrecipient/"+encodeURIComponent(bank.recipient_code),paystackKey);accountNumber=String(recipient?.details?.account_number||"");bankCode=String(recipient?.details?.bank_code||"");}catch(e){console.warn("Could not retrieve payout recipient details",row.id,e);}
    }
    const member:any=profileMap.get(row.user_id)||null;
    payouts.push({...row,creator_display_name:member?.display_name||null,creator_username:member?.username||null,bank_name:bank?.bank_name||null,account_name:bank?.account_name||null,account_last4:bank?.account_last4||null,account_number:accountNumber,bank_code:bankCode,payout_account_status:bank?.status||"missing"});
   }
   return reply({payouts});
  }
  if(action==="admin_update"){
   const {data:membership,error:membershipError}=await admin.from("strimmer_admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
   if(membershipError||!membership)return reply({error:"Administrator access required."},403);
   const id=String(body.request_id||""),nextStatus=String(body.status||""),note=String(body.admin_note||"").trim().slice(0,1000),transferReference=String(body.transfer_reference||"").trim().slice(0,120);
   if(!id||!["processing","paid","rejected"].includes(nextStatus))return reply({error:"Invalid wallet payout action."},400);
   const {data:request,error:requestError}=await admin.from("strimmer_wallet_payout_requests").select("id,status").eq("id",id).maybeSingle();
   if(requestError||!request)return reply({error:"Wallet withdrawal request not found."},404);
   let update:any={admin_note:note||null};
   if(request.status==="requested"&&nextStatus==="processing"){update.status="processing";}
   else if(request.status==="requested"&&nextStatus==="rejected"){update.status="rejected";update.processed_at=new Date().toISOString();}
   else if(request.status==="processing"&&nextStatus==="paid"){
    if(!transferReference)return reply({error:"Enter the OPay or bank transfer reference before marking this withdrawal paid."},400);
    update.status="paid";update.transfer_reference=transferReference;update.transfer_status="manual_confirmed";update.processed_at=new Date().toISOString();
   }else if(request.status==="processing"&&nextStatus==="rejected"){update.status="rejected";update.processed_at=new Date().toISOString();}
   else return reply({error:"Invalid payout transition. Approve a requested withdrawal before marking it paid."},409);
   const {data:updatedRequest,error:updateError}=await admin.from("strimmer_wallet_payout_requests").update(update).eq("id",id).eq("status",request.status).select("id,user_id").maybeSingle();
   if(updateError||!updatedRequest)return reply({error:"Could not update this withdrawal request."},500);
   const notificationTitle=nextStatus==="paid"?"Your Strimmer withdrawal has been paid":nextStatus==="rejected"?"Your Strimmer withdrawal was rejected":"Your Strimmer withdrawal was approved";
   const notificationBody=nextStatus==="paid"?"Your manual payout has been marked as paid. "+(transferReference?"Reference: "+transferReference:""):nextStatus==="rejected"?"Your withdrawal request was rejected. Your reserved wallet balance is available again.": "Your withdrawal was approved. Strimmer will send the bank transfer manually.";
   const {error:notificationError}=await admin.from("strimmer_notifications").insert({recipient_id:updatedRequest.user_id,actor_id:user.id,kind:"wallet_payout",title:notificationTitle,body:notificationBody,target_type:"wallet",target_id:id});
   if(notificationError)console.warn("Wallet payout notification could not be saved",notificationError);
   return reply({success:true,message:nextStatus==="paid"?"Manual withdrawal marked as paid.":nextStatus==="rejected"?"Withdrawal request rejected; the reserved balance has been released.":"Withdrawal approved. Send the bank transfer manually, then record its reference."});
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