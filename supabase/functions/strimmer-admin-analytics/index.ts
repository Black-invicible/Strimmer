import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
function envKey(name:string,legacy:string){try{const v=JSON.parse(Deno.env.get(name)||"{}");if(v.default)return v.default;}catch{}return Deno.env.get(legacy)||"";}
async function listAllUsers(admin:any){const all:any[]=[];for(let page=1;page<=100;page++){const {data,error}=await admin.auth.admin.listUsers({page,perPage:1000});if(error)throw error;const rows=data.users||[];all.push(...rows);if(rows.length<1000)break;}return all;}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const auth=req.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))return reply({error:"Sign in first."},401);
 const url=Deno.env.get("SUPABASE_URL")||"",publicKey=envKey("SUPABASE_PUBLISHABLE_KEYS","SUPABASE_ANON_KEY"),secretKey=envKey("SUPABASE_SECRET_KEYS","SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!publicKey||!secretKey)return reply({error:"Admin analytics service is not configured."},503);
 const userClient=createClient(url,publicKey,{global:{headers:{Authorization:auth}}});
 const {data:{user},error:userError}=await userClient.auth.getUser();
 if(userError||!user)return reply({error:"Session expired. Sign in again."},401);
 const admin=createClient(url,secretKey);
 const {data:allowed,error:allowError}=await admin.from("strimmer_admin_users").select("user_id,role,permissions").eq("user_id",user.id).maybeSingle();
 if(allowError||!allowed)return reply({error:"Admin access required."},403);
 const role=String(allowed.role||"super_admin");
 const permissions=allowed.permissions&&typeof allowed.permissions==="object"&&!Array.isArray(allowed.permissions)?allowed.permissions as Record<string,boolean>:{};
 const roleAllows=(roles:string[])=>role==="super_admin"||roles.includes(role);
 try{
  const body=await req.json().catch(()=>({})),action=String(body.action||"overview"),now=Date.now(),day=86400000;
  const since=(days:number)=>new Date(now-days*day).toISOString();
  const logAdmin=async(actionName:string,targetType:string,targetId:string|null,details:Record<string,unknown>={})=>{const {error}=await admin.from("strimmer_admin_audit_log").insert({admin_id:user.id,action:actionName,target_type:targetType,target_id:targetId,details});if(error)throw error;};
  const requiredRoles:Record<string,string[]>={"settings-get":["operations_admin","analyst"],"settings-update":["operations_admin"],"finance-overview":["finance_admin","analyst"],"ai-overview":["analyst","operations_admin"],"traffic":["analyst"],"campaigns-list":["operations_admin","analyst"],"campaign-create":["operations_admin"],"campaign-toggle":["operations_admin"],"users":["moderator","analyst"],"suspend":["moderator"],"unsuspend":["moderator"],"system-overview":["analyst","operations_admin"],"review-list":["moderator"],"review":["moderator"]};
  if(requiredRoles[action]&&!roleAllows(requiredRoles[action])&&permissions[action]!==true)return reply({error:"Your administrator role does not have permission for this action."},403);
  if(action==="admin-access"){
   return reply({user_id:user.id,role,permissions,roles:["super_admin","operations_admin","moderator","finance_admin","analyst"]});
  }
  if(action==="roles-list"){
   if(role!=="super_admin")return reply({error:"Only the super administrator can manage administrator roles."},403);
   const {data,error}=await admin.from("strimmer_admin_users").select("user_id,role,permissions,created_at").order("created_at",{ascending:true});
   if(error)throw error;
   const ids=(data||[]).map((x:any)=>x.user_id),{data:profiles,error:profileError}=ids.length?await admin.from("profiles").select("id,display_name,username").in("id",ids):{data:[],error:null};
   if(profileError)throw profileError;const map=new Map((profiles||[]).map((x:any)=>[x.id,x]));
   return reply({admins:(data||[]).map((x:any)=>({...x,profile:map.get(x.user_id)||null}))});
  }
  if(action==="role-update"){
   if(role!=="super_admin")return reply({error:"Only the super administrator can manage administrator roles."},403);
   const target=String(body.user_id||""),nextRole=String(body.role||"");
   if(!target||!["super_admin","operations_admin","moderator","finance_admin","analyst"].includes(nextRole))return reply({error:"Choose a valid administrator and role."},400);
   if(target===user.id&&nextRole!=="super_admin")return reply({error:"You cannot remove your own super administrator access here."},400);
   const {data,error}=await admin.from("strimmer_admin_users").update({role:nextRole,permissions:{}}).eq("user_id",target).select("user_id,role").maybeSingle();
   if(error)throw error;if(!data)return reply({error:"Administrator account not found."},404);
   await logAdmin("admin_role_updated","administrator",target,{role:nextRole});
   return reply({administrator:data});
  }
  if(action==="approval-list"){
   if(role==="analyst")return reply({error:"Your role cannot access sensitive approval records."},403);
   const {data,error}=await admin.from("strimmer_admin_approval_requests").select("*").order("created_at",{ascending:false}).limit(200);
   if(error)throw error;return reply({requests:data||[]});
  }
  if(action==="approval-request"){
   const allowedActions=["member_suspend","maintenance_enable","feature_disable","campaign_deactivate","payout_mark_paid"];
   const actionKey=String(body.action_key||""),targetType=String(body.target_type||"platform"),targetId=body.target_id?String(body.target_id):null,summary=String(body.summary||"").trim().slice(0,500);
   if(!allowedActions.includes(actionKey)||summary.length<4)return reply({error:"Choose a supported sensitive action and explain why approval is needed."},400);
   const {data,error}=await admin.from("strimmer_admin_approval_requests").insert({requested_by:user.id,action_key:actionKey,target_type:targetType,target_id:targetId,summary,details:body.details&&typeof body.details==="object"?body.details:{}}).select("*").single();
   if(error)throw error;await logAdmin("approval_requested","approval_request",data.id,{action_key:actionKey,target_type:targetType});return reply({request:data});
  }
  if(action==="approval-decide"){
   const id=String(body.request_id||""),decision=String(body.decision||""),note=String(body.note||"").trim().slice(0,500);
   if(!id||!["approved","rejected"].includes(decision))return reply({error:"Choose an approval request and a valid decision."},400);
   const {data:request,error:requestError}=await admin.from("strimmer_admin_approval_requests").select("*").eq("id",id).maybeSingle();
   if(requestError)throw requestError;if(!request)return reply({error:"Approval request not found."},404);
   if(request.status!=="pending")return reply({error:"This request has already been decided or expired."},409);
   if(request.requested_by===user.id)return reply({error:"A different administrator must decide this request."},403);
   const approverRoles:Record<string,string[]>={member_suspend:["moderator"],maintenance_enable:["operations_admin"],feature_disable:["operations_admin"],campaign_deactivate:["operations_admin"],payout_mark_paid:["finance_admin"]};
   if(role!=="super_admin"&&!roleAllows(approverRoles[request.action_key]||[]))return reply({error:"Your role cannot approve this action."},403);
   if(request.expires_at&&new Date(request.expires_at).getTime()<Date.now())return reply({error:"This approval request has expired."},409);
   const {data,error}=await admin.from("strimmer_admin_approval_requests").update({status:decision,decided_by:user.id,decision_note:note,decided_at:new Date().toISOString()}).eq("id",id).eq("status","pending").select("*").maybeSingle();
   if(error)throw error;if(!data)return reply({error:"This request was already decided by another administrator."},409);
   await logAdmin("approval_"+decision,"approval_request",id,{action_key:request.action_key,requested_by:request.requested_by});
   return reply({request:data,note:"Approval records the decision only. The sensitive operation must still be executed separately by an authorized admin."});
  }
  if(action==="system-overview"){
   const [checks,authCheck,bucketCheck]=await Promise.all([Promise.all([
    admin.from("profiles").select("id",{count:"exact",head:true}),
    admin.from("social_posts").select("id",{count:"exact",head:true}),
    admin.from("strimmer_analytics_events").select("id",{count:"exact",head:true}).gte("created_at",since(1)),
    admin.from("strimmer_user_reports").select("id",{count:"exact",head:true}).eq("status","open"),
    admin.from("strimmer_admin_audit_log").select("id",{count:"exact",head:true}).gte("created_at",since(7)),
    admin.from("strimmer_admin_approval_requests").select("id",{count:"exact",head:true}).eq("status","pending")
   ]),admin.auth.admin.listUsers({page:1,perPage:1}),admin.storage.listBuckets()]);
   const labels=["profiles_database","posts_database","analytics_ingestion","open_reports_queue","admin_audit_log","admin_approval_queue"];
   const services=checks.map((item,index)=>({key:labels[index],healthy:!item.error,count:item.count||0,detail:item.error?"Service query failed":"Connected"}));
   services.push({key:"authentication_admin_api",healthy:!authCheck.error,count:authCheck.data?.users?.length||0,detail:authCheck.error?"Auth admin API query failed":"Responding"});
   services.push({key:"storage_admin_api",healthy:!bucketCheck.error,count:bucketCheck.data?.length||0,detail:bucketCheck.error?"Storage admin API query failed":"Responding"});
   return reply({generated_at:new Date().toISOString(),database_connected:services.every(item=>item.healthy),services,events_24h:services[2].count,open_reports:services[3].count,admin_actions_7d:services[4].count,pending_approvals:services[5].count,note:"Live query checks cover selected database tables, Supabase Auth admin API and Storage admin API. They do not measure full infrastructure uptime or external provider availability."});
  }
  if(action==="traffic"){
   const days=Math.max(1,Math.min(90,Number(body.days)||30));
   const {data:events,error}=await admin.from("strimmer_analytics_events").select("page_path,metadata,user_id,created_at").eq("event_name","page_view").gte("created_at",since(days)).order("created_at",{ascending:false}).limit(15000);
   if(error)throw error;
   const pages=new Map<string,number>(),sources=new Map<string,number>(),campaigns=new Map<string,number>(),devices=new Map<string,number>(),daily=new Map<string,number>(),sessions=new Set<string>();
   for(const event of events||[]){
    const m=event.metadata||{},path=String(event.page_path||"/");
    pages.set(path,(pages.get(path)||0)+1);
    const source=String(m.referrer_host||m.utm_source||"Direct / unknown").slice(0,120);
    sources.set(source,(sources.get(source)||0)+1);
    const campaign=String(m.utm_campaign||"").slice(0,120);if(campaign)campaigns.set(campaign,(campaigns.get(campaign)||0)+1);
    const device=String(m.device_type||"Unknown").slice(0,40);devices.set(device,(devices.get(device)||0)+1);
    const date=String(event.created_at).slice(0,10);daily.set(date,(daily.get(date)||0)+1);
    if(m.session_id)sessions.add(String(m.session_id));
   }
   const top=(map:Map<string,number>)=>Array.from(map,([label,count])=>({label,count})).sort((a,b)=>b.count-a.count).slice(0,15);
   return reply({days,total_views:(events||[]).length,unique_sessions:sessions.size,top_pages:top(pages),referrers:top(sources),campaign_traffic:top(campaigns),devices:top(devices),daily:Array.from(daily,([date,views])=>({date,views})).sort((a,b)=>a.date.localeCompare(b.date))});
  }
  if(action==="campaigns-list"){
   const {data,error}=await admin.from("strimmer_admin_campaigns").select("*").order("created_at",{ascending:false}).limit(250);
   if(error)throw error;return reply({campaigns:data||[]});
  }
  if(action==="campaign-create"){
   const title=String(body.title||"").trim().slice(0,120),campaign_code=String(body.campaign_code||"").toLowerCase().trim();
   const destination_path=String(body.destination_path||"/").trim(),source=String(body.source||"strimmer").trim().slice(0,80),medium=String(body.medium||"social").trim().slice(0,80),description=String(body.description||"").trim().slice(0,500);
   if(title.length<2||!(/^[a-z0-9][a-z0-9-]{2,59}$/.test(campaign_code))||!destination_path.startsWith("/")||destination_path.startsWith("//"))return reply({error:"Enter a campaign name, a 3–60 character lowercase campaign code, and an internal Strimmer destination path."},400);
   const {data,error}=await admin.from("strimmer_admin_campaigns").insert({title,campaign_code,destination_path,source,medium,description,created_by:user.id}).select("*").single();
   if(error)throw error;await logAdmin("campaign_created","campaign",data.id,{campaign_code,title});return reply({campaign:data});
  }
  if(action==="campaign-toggle"){
   const id=String(body.id||"");if(!id||typeof body.active!=="boolean")return reply({error:"Choose a campaign and its active state."},400);
   const {data,error}=await admin.from("strimmer_admin_campaigns").update({active:body.active,updated_at:new Date().toISOString()}).eq("id",id).select("*").single();
   if(error)throw error;await logAdmin("campaign_toggled","campaign",id,{active:body.active});return reply({campaign:data});
  }
  if(action==="settings-get"){
   const {data,error}=await admin.from("strimmer_admin_settings").select("setting_key,setting_value,updated_at").in("setting_key",["maintenance_mode","feature_flags"]);
   if(error)throw error;
   const settings:Record<string,unknown>={};for(const row of data||[])settings[row.setting_key]=row.setting_value;
   return reply({settings});
  }
  if(action==="settings-update"){
   const key=String(body.setting_key||"");
   if(!["maintenance_mode","feature_flags"].includes(key))return reply({error:"Unknown admin setting."},400);
   const value=body.setting_value;
   if(!value||typeof value!=="object"||Array.isArray(value))return reply({error:"Invalid setting value."},400);
   if(key==="maintenance_mode"&&(typeof value.enabled!=="boolean"||typeof value.message!=="string"||value.message.length>300))return reply({error:"Maintenance mode needs an enabled state and a message under 300 characters."},400);
   if(key==="feature_flags"){
    const allowed=["shorts","stories","messaging","go_live","marketplace","auctions","movies","study","strimmer_ai","wallet"];
    if(Object.keys(value).some(k=>!allowed.includes(k))||Object.values(value).some(v=>typeof v!=="boolean"))return reply({error:"Invalid feature switch configuration."},400);
   }
   const {data,error}=await admin.from("strimmer_admin_settings").upsert({setting_key:key,setting_value:value,updated_by:user.id,updated_at:new Date().toISOString()},{onConflict:"setting_key"}).select("setting_key,setting_value,updated_at").single();
   if(error)throw error;
   await logAdmin("setting_updated","platform_setting",null,{setting_key:key,setting_value:value});
   return reply({setting:data});
  }
  if(action==="finance-overview"){
   const days=Math.max(1,Math.min(365,Number(body.days)||30)),cutoff=since(days);
   const [ledger,payouts,walletPayouts,manual,art] = await Promise.all([
    admin.from("strimmer_platform_wallet_ledger").select("amount_ngn,created_at").gte("created_at",cutoff).limit(10000),
    admin.from("strimmer_marketplace_payout_requests").select("id,amount,currency,status,requested_at").gte("requested_at",cutoff).limit(5000),
    admin.from("strimmer_wallet_payout_requests").select("id,amount_ngn,status,requested_at").gte("requested_at",cutoff).limit(5000),
    admin.from("strimmer_manual_payment_submissions").select("id,amount,currency,status,created_at").gte("created_at",cutoff).limit(5000),
    admin.from("strimmer_art_payments").select("id,amount,currency,status,platform_fee,created_at").gte("created_at",cutoff).limit(5000)
   ]);
   for(const item of [ledger,payouts,walletPayouts,manual,art])if(item.error)throw item.error;
   const sum=(rows:any[],key:string)=>rows.reduce((n,r)=>n+Number(r[key]||0),0);
   const statusCounts=(rows:any[])=>rows.reduce((out,r)=>{const k=String(r.status||"unknown");out[k]=(out[k]||0)+1;return out;},{} as Record<string,number>);
   return reply({days,platform_ledger_entries:ledger.data?.length||0,platform_revenue_ngn:sum(ledger.data||[],"amount_ngn"),marketplace_payouts:{count:payouts.data?.length||0,by_status:statusCounts(payouts.data||[])},wallet_withdrawals:{count:walletPayouts.data?.length||0,by_status:statusCounts(walletPayouts.data||[]),requested_ngn:sum(walletPayouts.data||[],"amount_ngn")},manual_payments:{count:manual.data?.length||0,by_status:statusCounts(manual.data||[])},art_payments:{count:art.data?.length||0,by_status:statusCounts(art.data||[]),platform_fees:sum(art.data||[],"platform_fee")},note:"Amounts are reported in their stored units. Mixed-currency payment totals are not combined."});
  }
  if(action==="ai-overview"){
   const [conversations,profiles,autoReply] = await Promise.all([
    admin.from("strimmer_ai_conversations").select("id",{count:"exact",head:true}),
    admin.from("strimmer_ai_profiles").select("user_id,is_enabled,auto_reply_enabled"),
    admin.from("strimmer_ai_profiles").select("user_id",{count:"exact",head:true}).eq("auto_reply_enabled",true)
   ]);
   if(conversations.error||profiles.error||autoReply.error)throw conversations.error||profiles.error||autoReply.error;
   const rows=profiles.data||[];
   return reply({conversations:conversations.count||0,personal_ai_profiles:rows.length,enabled_personal_ais:rows.filter((r:any)=>r.is_enabled).length,auto_reply_enabled:autoReply.count||0,privacy:"Only aggregate counts are returned. Conversation messages, personal instructions and private chat contents are never read by this dashboard."});
  }
  if(action==="suspend"||action==="unsuspend"){
   const target=String(body.user_id||"");
   if(!target||target===user.id)return reply({error:"Choose another account. You cannot suspend your own admin account."},400);
   const {data:targetUser,error:targetError}=await admin.auth.admin.getUserById(target);
   if(targetError||!targetUser?.user)return reply({error:"User account not found."},404);
   const {data,error}=await admin.auth.admin.updateUserById(target,{ban_duration:action==="suspend"?"876000h":"none"});
   if(error)throw error;
   await logAdmin(action==="suspend"?"member_suspended":"member_restored","member",target,{});
   return reply({success:true,user_id:target,banned_until:data.user?.banned_until||null});
  }
  if(action==="review-list"){
   const {data,error}=await admin.from("creations").select("id,title,category,description,price,creator_id,file_name,cover_image_path,cover_image_name,review_status,created_at,profiles(display_name,username)").eq("review_status","pending").order("created_at",{ascending:true}).limit(100);
   if(error)throw error;
   const creations=await Promise.all((data||[]).map(async (item:any)=>{let cover_url=null;if(item.cover_image_path){const signed=await admin.storage.from("strimmer-creations").createSignedUrl(item.cover_image_path,1800);cover_url=signed.data?.signedUrl||null;}return {...item,cover_url};}));
   return reply({creations});
  }
  if(action==="review"){
   const id=String(body.creation_id||""),decision=String(body.decision||"");
   if(!id||!["approved","changes_requested","rejected"].includes(decision))return reply({error:"Invalid review decision."},400);
   const {data,error}=await admin.from("creations").update({review_status:decision,status:decision==="approved"?"published":"draft",updated_at:new Date().toISOString()}).eq("id",id).select("id,review_status,status").single();
   if(error)throw error;
   const {data:creationOwner}=await admin.from("creations").select("creator_id,title").eq("id",id).maybeSingle();
   if(creationOwner?.creator_id){const label=decision==="approved"?"Your creation was approved and is now published.":decision==="changes_requested"?"Your creation needs changes before it can be approved.":"Your creation was not approved.";await admin.from("strimmer_notifications").insert({recipient_id:creationOwner.creator_id,actor_id:user.id,kind:"creation_review",title:"Creator submission reviewed",body:label+" "+creationOwner.title,target_type:"creator-studio",target_id:id});}
   return reply({creation:data});
  }
  if(action==="users"){
   const page=Math.max(1,Math.min(10000,Number(body.page)||1)),perPage=50;
   const {data,error}=await admin.auth.admin.listUsers({page,perPage});if(error)throw error;
   const users=data.users||[],ids=users.map((x:any)=>x.id);
   const {data:profiles}=ids.length?await admin.from("profiles").select("id,display_name,username,avatar_url,bio").in("id",ids):{data:[]};
   const pmap=new Map((profiles||[]).map((p:any)=>[p.id,p]));
   return reply({users:users.map((u:any)=>({id:u.id,email:u.email,created_at:u.created_at,last_sign_in_at:u.last_sign_in_at,email_confirmed_at:u.email_confirmed_at,banned_until:u.banned_until||null,phone:u.phone,providers:u.app_metadata?.providers||[],profile:pmap.get(u.id)||null})),page,perPage,hasMore:users.length===perPage});
  }
  const allUsers=await listAllUsers(admin);
  const [{count:views24,error:e24},{count:views7,error:e7},{count:views30,error:e30},{data:recentEvents,error:eventError}]=await Promise.all([
   admin.from("strimmer_analytics_events").select("id",{count:"exact",head:true}).eq("event_name","page_view").gte("created_at",since(1)),
   admin.from("strimmer_analytics_events").select("id",{count:"exact",head:true}).eq("event_name","page_view").gte("created_at",since(7)),
   admin.from("strimmer_analytics_events").select("id",{count:"exact",head:true}).eq("event_name","page_view").gte("created_at",since(30)),
   admin.from("strimmer_analytics_events").select("event_name,user_id,created_at").gte("created_at",since(30)).order("created_at",{ascending:false}).limit(10000)
  ]);
  if(e24||e7||e30||eventError)throw e24||e7||e30||eventError;
  const activeAccounts=(n:number)=>allUsers.filter((u:any)=>u.last_sign_in_at&&new Date(u.last_sign_in_at).getTime()>=now-n*day).length;
  const signups=(n:number)=>allUsers.filter((u:any)=>new Date(u.created_at).getTime()>=now-n*day).length;
  const engaged=(n:number)=>new Set((recentEvents||[]).filter((e:any)=>e.user_id&&e.event_name==="page_view"&&new Date(e.created_at).getTime()>=now-n*day).map((e:any)=>e.user_id)).size;
  const daily:Record<string,{date:string,visits:number,signups:number}>={};
  for(let i=29;i>=0;i--){const d=new Date(now-i*day).toISOString().slice(0,10);daily[d]={date:d,visits:0,signups:0};}
  for(const e of recentEvents||[]){const d=String(e.created_at).slice(0,10);if(daily[d]&&e.event_name==="page_view")daily[d].visits++;}
  for(const u of allUsers){const d=String(u.created_at).slice(0,10);if(daily[d])daily[d].signups++;}
  const eventTotals:Record<string,number>={};for(const e of recentEvents||[])eventTotals[e.event_name]=(eventTotals[e.event_name]||0)+1;
  return reply({generated_at:new Date().toISOString(),users:{total:allUsers.length,confirmed:allUsers.filter((u:any)=>u.email_confirmed_at).length,unconfirmed:allUsers.filter((u:any)=>!u.email_confirmed_at).length,signups_24h:signups(1),signups_7d:signups(7),signups_30d:signups(30),active_24h:engaged(1),active_7d:engaged(7),active_30d:engaged(30),recent_signins_24h:activeAccounts(1)},activity:{page_views_24h:views24||0,page_views_7d:views7||0,page_views_30d:views30||0,event_totals_30d:eventTotals,daily:Object.values(daily)}});
 }catch(error){return reply({error:error instanceof Error?error.message:"Could not load Strimmer analytics."},500);}
});