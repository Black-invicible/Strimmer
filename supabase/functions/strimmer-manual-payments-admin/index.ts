import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={ "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS" };
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const env=(n:string)=>Deno.env.get(n)||"";
async function api(path:string,init:RequestInit={},token?:string){
 const key=env("SUPABASE_SERVICE_ROLE_KEY");
 const r=await fetch(env("SUPABASE_URL")+path,{...init,headers:{apikey:key,Authorization:"Bearer "+(token||key),"Content-Type":"application/json",...(init.headers||{})}});
 const raw=await r.text();let data:any=null;try{data=raw?JSON.parse(raw):null;}catch{data=raw;}
 if(!r.ok)throw new Error(data?.message||data?.error_description||"Supabase request failed.");
 return data;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed."},405);
 try{
  const auth=req.headers.get("authorization")||"";
  if(!auth.startsWith("Bearer "))return json({error:"Sign in required."},401);
  const user=await api("/auth/v1/user",{},auth.slice(7));
  if(!user?.id)return json({error:"Invalid session."},401);
  const admins=await api("/rest/v1/strimmer_admin_users?user_id=eq."+encodeURIComponent(user.id)+"&select=user_id");
  if(!admins?.length)return json({error:"Administrator access required."},403);
  const body=await req.json();
  if(body.action==="list"){
   const rows=await api("/rest/v1/strimmer_manual_payment_submissions?select=*&order=created_at.desc&limit=100");
   const enriched=await Promise.all((rows||[]).map(async(row:any)=>{
    const buyerRows=await api("/rest/v1/profiles?id=eq."+encodeURIComponent(row.buyer_id)+"&select=username,display_name");
    const targetPath=row.target_type==="marketplace"
      ?"/rest/v1/strimmer_marketplace_orders?id=eq."+encodeURIComponent(row.target_id)+"&select=creation_id"
      :row.target_type==="chapter"?"/rest/v1/strimmer_chapter_orders?id=eq."+encodeURIComponent(row.target_id)+"&select=creation_id,chapter_id":null;
    const targets=targetPath?await api(targetPath):[];
    const creationId=targets?.[0]?.creation_id;
    const creations=creationId?await api("/rest/v1/creations?id=eq."+encodeURIComponent(creationId)+"&select=title"): [];
    const signed=await api("/storage/v1/object/sign/strimmer-payment-receipts/"+row.receipt_path.split("/").map(encodeURIComponent).join("/"),{method:"POST",body:JSON.stringify({expiresIn:300})});
    return {...row,buyer:buyerRows?.[0]||null,content_title:row.target_type==="gift"?"Stream gift":creations?.[0]?.title||"Paid content",receipt_url:signed?.signedURL?env("SUPABASE_URL")+"/storage/v1"+signed.signedURL:null};
   }));
   return json({submissions:enriched});
  }
  if(body.action==="review"){
   const id=String(body.submission_id||"");
   if(!/^[0-9a-f-]{36}$/i.test(id))return json({error:"Invalid payment submission."},400);
   const decision=body.decision;
   if(!["approved","rejected"].includes(decision))return json({error:"Choose approve or reject."},400);
   const result=await api("/rest/v1/rpc/strimmer_admin_review_manual_payment",{
    method:"POST",body:JSON.stringify({p_submission_id:id,p_decision:decision,p_admin_note:String(body.admin_note||"").slice(0,1000)})
   },auth.slice(7));
   return json({success:true,submission:result});
  }
  return json({error:"Unsupported action."},400);
 }catch(error){return json({error:error instanceof Error?error.message:"Manual payment request failed."},500);}
});
