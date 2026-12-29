import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Bot, CalendarDays, Check, ChevronLeft, ChevronRight, CircleDollarSign, LockKeyhole, RefreshCw, Search, Settings2, ShieldCheck, ToggleLeft, ToggleRight, Users, Wrench, Sparkles, Wallet, Eye, Radio, Film, BookOpen, ShoppingBag, MessageCircle, Clapperboard, HeartHandshake, ScrollText } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import "./admin-tools.css";

type ModuleKey="members"|"platform"|"finance"|"ai"|"system"|"security"|"approvals";
const featureNames=[
 {key:"shorts",label:"Strimmer Shorts",icon:Film},
 {key:"stories",label:"Status & Stories",icon:Eye},
 {key:"messaging",label:"Messaging",icon:MessageCircle},
 {key:"go_live",label:"Go Live",icon:Radio},
 {key:"marketplace",label:"Marketplace",icon:ShoppingBag},
 {key:"auctions",label:"Auctions",icon:CircleDollarSign},
 {key:"movies",label:"Strimmer Movies",icon:Clapperboard},
 {key:"study",label:"Study",icon:BookOpen},
 {key:"strimmer_ai",label:"Strimmer AI",icon:Bot},
 {key:"wallet",label:"Wallet",icon:Wallet}
] as const;
type FeatureKey=typeof featureNames[number]["key"];
type AdminUser={id:string;email?:string;created_at:string;last_sign_in_at?:string|null;email_confirmed_at?:string|null;banned_until?:string|null;profile?:{display_name?:string;username?:string;avatar_url?:string}|null};
const call=async(action:string,args:Record<string,unknown>={})=>{
 const {data,error}=await supabase.functions.invoke("strimmer-admin-analytics",{body:{action,...args}});
 if(error)throw error;if(data?.error)throw new Error(data.error);return data;
};
const errText=(e:unknown)=>e instanceof Error?e.message:"The admin request could not be completed.";

export function AdminCommandSuite({module}:{module:ModuleKey}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [users,setUsers]=useState<AdminUser[]>([]),[page,setPage]=useState(1),[hasMore,setHasMore]=useState(false),[query,setQuery]=useState("");
 const [maintenance,setMaintenance]=useState({enabled:false,message:"Strimmer is undergoing scheduled maintenance. Please check back soon."});
 const [flags,setFlags]=useState<Record<FeatureKey,boolean>>({shorts:true,stories:true,messaging:true,go_live:true,marketplace:true,auctions:true,movies:true,study:true,strimmer_ai:true,wallet:true});
 const [finance,setFinance]=useState<any>(null),[ai,setAi]=useState<any>(null),[system,setSystem]=useState<any>(null),[days,setDays]=useState(30);
 const [access,setAccess]=useState<any>(null),[admins,setAdmins]=useState<any[]>([]),[approvals,setApprovals]=useState<any[]>([]);
 const [approvalAction,setApprovalAction]=useState("maintenance_enable"),[approvalSummary,setApprovalSummary]=useState(""),[approvalNote,setApprovalNote]=useState("");
 const headings:Record<ModuleKey,string>={members:"Member management",platform:"Platform controls",finance:"Finance reports",ai:"Strimmer AI administration",system:"System health",security:"Admin permissions",approvals:"Approval centre"};
 const heading=headings[module];
 const descriptionsByModule:Record<ModuleKey,string>={members:"Find members, inspect account status and apply account-level safety actions.",platform:"Manage feature availability settings and prepare planned maintenance.",finance:"Review platform ledger activity, payouts and payment queues without mixing currencies.",ai:"Monitor Strimmer AI adoption using aggregate counts only; private conversations stay private.",system:"Check core database, analytics, reports and administrator audit connectivity.",security:"Assign scoped administrator roles and review who can access sensitive operations.",approvals:"Use two-person approval for sensitive platform and financial actions."};
 const descriptions=descriptionsByModule[module];
 const loadUsers=useCallback(async()=>{
  setBusy(true);setError("");try{const d=await call("users",{page});setUsers(d.users||[]);setHasMore(Boolean(d.hasMore));}
  catch(e){setError(errText(e));}finally{setBusy(false);}
 },[page]);
 const loadSettings=useCallback(async()=>{
  setBusy(true);setError("");try{const d=await call("settings-get");const m=d.settings?.maintenance_mode,f=d.settings?.feature_flags;
   if(m&&typeof m==="object")setMaintenance({enabled:Boolean(m.enabled),message:String(m.message||"")});
   if(f&&typeof f==="object")setFlags(old=>({...old,...f}));
  }catch(e){setError(errText(e));}finally{setBusy(false);}
 },[]);
 const loadFinance=useCallback(async()=>{
  setBusy(true);setError("");try{setFinance(await call("finance-overview",{days}));}
  catch(e){setError(errText(e));}finally{setBusy(false);}
 },[days]);
 const loadSystem=useCallback(async()=>{
  setBusy(true);setError("");try{setSystem(await call("system-overview"));}
  catch(e){setError(errText(e));}finally{setBusy(false);}
 },[]);
 const loadSecurity=useCallback(async()=>{
  setBusy(true);setError("");try{const me=await call("admin-access");setAccess(me);if(me.role==="super_admin"){const list=await call("roles-list");setAdmins(list.admins||[]);}else setAdmins([]);}
  catch(e){setError(errText(e));}finally{setBusy(false);}
 },[]);
 const loadApprovals=useCallback(async()=>{
  setBusy(true);setError("");try{const [me,d]=await Promise.all([call("admin-access"),call("approval-list")]);setAccess(me);setApprovals(d.requests||[]);}
  catch(e){setError(errText(e));}finally{setBusy(false);}
 },[]);
 const loadAi=useCallback(async()=>{
  setBusy(true);setError("");try{setAi(await call("ai-overview"));}
  catch(e){setError(errText(e));}finally{setBusy(false);}
 },[]);
 useEffect(()=>{if(module==="members")void loadUsers();else if(module==="platform")void loadSettings();else if(module==="finance")void loadFinance();else if(module==="ai")void loadAi();else if(module==="security")void loadSecurity();else if(module==="approvals")void loadApprovals();else void loadSystem();},[module,loadUsers,loadSettings,loadFinance,loadAi,loadSystem,loadSecurity,loadApprovals]);
 const filtered=useMemo(()=>users.filter(u=>[u.email,u.profile?.display_name,u.profile?.username,u.id].some(v=>String(v||"").toLowerCase().includes(query.toLowerCase()))),[users,query]);
 const changeAccount=async(u:AdminUser)=>{
  const suspended=Boolean(u.banned_until&&new Date(u.banned_until).getTime()>Date.now());
  if(!window.confirm((suspended?"Restore":"Suspend")+" this Strimmer account? "+(suspended?"The member will be able to sign in again.":"They will be blocked from signing in until restored.")))return;
  setBusy(true);setError("");setNotice("");
  try{await call(suspended?"unsuspend":"suspend",{user_id:u.id});setNotice(suspended?"Account restored.":"Account suspended.");await loadUsers();}
  catch(e){setError(errText(e));}finally{setBusy(false);}
 };
 const saveSetting=async(key:"maintenance_mode"|"feature_flags",value:unknown)=>{
  setBusy(true);setError("");setNotice("");try{await call("settings-update",{setting_key:key,setting_value:value});setNotice("Setting saved securely.");}
  catch(e){setError(errText(e));}finally{setBusy(false);}
 };
 const refresh=()=>module==="members"?void loadUsers():module==="platform"?void loadSettings():module==="finance"?void loadFinance():module==="ai"?void loadAi():module==="security"?void loadSecurity():module==="approvals"?void loadApprovals():void loadSystem();
 const updateRole=async(userId:string,nextRole:string)=>{
  if(!window.confirm("Change this administrator's role to "+nextRole.replaceAll("_"," ")+"?"))return;
  setBusy(true);setError("");setNotice("");try{await call("role-update",{user_id:userId,role:nextRole});setNotice("Administrator role updated.");await loadSecurity();}
  catch(e){setError(errText(e));}finally{setBusy(false);}
 };
 const createApproval=async()=>{
  if(approvalSummary.trim().length<4){setError("Add a clear reason for this approval request.");return;}
  setBusy(true);setError("");setNotice("");try{await call("approval-request",{action_key:approvalAction,summary:approvalSummary.trim()});setApprovalSummary("");setNotice("Approval request submitted for a second administrator.");await loadApprovals();}
  catch(e){setError(errText(e));}finally{setBusy(false);}
 };
 const decideApproval=async(id:string,decision:"approved"|"rejected")=>{
  if(!window.confirm("Are you sure you want to "+decision+" this request?"))return;
  setBusy(true);setError("");setNotice("");try{await call("approval-decide",{request_id:id,decision,note:approvalNote});setApprovalNote("");setNotice("Approval decision recorded.");await loadApprovals();}
  catch(e){setError(errText(e));}finally{setBusy(false);}
 };
 const money=(value:unknown)=>"₦"+Number(value||0).toLocaleString("en-NG",{maximumFractionDigits:2});
 return <section className="admin-command-suite">
  <header className="adm-page-head"><a className="adm-back" href="/admin">← Admin Control Centre</a><div><p className="eyebrow">PLATFORM OPERATIONS</p><h1>{heading}</h1><p>{descriptions}</p></div></header>
  <div className="admin-suite-toolbar"><span><ShieldCheck size={15}/> Administrator tools</span><button type="button" onClick={refresh} disabled={busy}><RefreshCw size={15}/> Refresh</button></div>
  {error&&<p className="global-error" role="alert">{error}</p>}{notice&&<p className="admin-suite-notice" role="status"><Check size={15}/>{notice}</p>}
  {module==="members"&&<>
   <div className="admin-suite-stats"><article><Users/><strong>{users.length}</strong><small>Accounts on this page</small></article><article><ShieldCheck/><strong>{users.filter(u=>u.email_confirmed_at).length}</strong><small>Email confirmed</small></article><article><LockKeyhole/><strong>{users.filter(u=>u.banned_until&&new Date(u.banned_until).getTime()>Date.now()).length}</strong><small>Suspended on this page</small></article></div>
   <label className="admin-suite-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name, username, email or account ID"/></label>
   <div className="admin-suite-list">{busy&&users.length===0?<p>Loading members…</p>:filtered.length===0?<p>No members match this search.</p>:filtered.map(u=>{const suspended=Boolean(u.banned_until&&new Date(u.banned_until).getTime()>Date.now());return <article className="admin-suite-member" key={u.id}><div className="admin-suite-avatar">{u.profile?.avatar_url?<img src={u.profile.avatar_url} alt=""/>:<Users size={20}/>}</div><div className="admin-suite-member-info"><strong>{u.profile?.display_name||u.profile?.username||"Strimmer member"}</strong><small>{u.profile?.username?"@"+u.profile.username+" · ":""}{u.email||u.id}</small><small>Joined {new Date(u.created_at).toLocaleDateString("en-NG")} · {u.email_confirmed_at?"Verified email":"Email unconfirmed"}</small></div><button type="button" className={suspended?"admin-suite-restore":"admin-suite-suspend"} disabled={busy} onClick={()=>void changeAccount(u)}>{suspended?"Restore":"Suspend"}</button></article>})}</div>
   <div className="admin-suite-pagination"><button type="button" onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page===1||busy}><ChevronLeft size={16}/> Previous</button><span>Page {page}</span><button type="button" onClick={()=>setPage(p=>p+1)} disabled={!hasMore||busy}>Next <ChevronRight size={16}/></button></div>
   <p className="admin-suite-footnote">Account suspension blocks sign-in through Supabase Auth. It does not delete the member or their content. Your own administrator account cannot be suspended from this tool.</p>
  </>}
  {module==="platform"&&<>
   <article className="admin-suite-card admin-maintenance-card"><div className="admin-suite-card-heading"><span className="admin-suite-icon"><Wrench/></span><div><strong>Maintenance settings</strong><small>Save the planned maintenance state and public notice.</small></div><span className={maintenance.enabled?"admin-suite-state-warning":"admin-suite-state-ok"}>{maintenance.enabled?"Enabled":"Disabled"}</span></div>
    <label className="admin-suite-toggle"><span><strong>Maintenance mode setting</strong><small>Configuration only: public traffic is not blocked by this setting yet.</small></span><input type="checkbox" checked={maintenance.enabled} onChange={e=>setMaintenance(v=>({...v,enabled:e.target.checked}))}/></label>
    <label className="admin-suite-field">Maintenance notice<textarea rows={2} maxLength={300} value={maintenance.message} onChange={e=>setMaintenance(v=>({...v,message:e.target.value}))}/></label>
    <button type="button" className="button button-gold" disabled={busy} onClick={()=>void saveSetting("maintenance_mode",maintenance)}>Save maintenance settings</button>
   </article>
   <article className="admin-suite-card"><div className="admin-suite-card-heading"><span className="admin-suite-icon"><ToggleRight/></span><div><strong>Feature availability controls</strong><small>Configure intended feature availability for the next runtime integration.</small></div></div>
    <div className="admin-suite-feature-grid">{featureNames.map(item=>{const Icon=item.icon;return <label className="admin-suite-feature" key={item.key}><span className="admin-suite-feature-icon"><Icon size={21}/></span><strong>{item.label}</strong><input type="checkbox" checked={Boolean(flags[item.key])} onChange={e=>setFlags(v=>({...v,[item.key]:e.target.checked}))}/><small>{flags[item.key]?"Enabled in settings":"Disabled in settings"}</small></label>})}</div>
    <button type="button" className="button button-gold" disabled={busy} onClick={()=>void saveSetting("feature_flags",flags)}>Save feature settings</button>
   </article>
   <p className="admin-suite-footnote">These settings are stored securely and are not yet wired to hide or block each feature throughout the app. The switches are configuration controls, not a claim of global enforcement.</p>
  </>}
  {module==="finance"&&<>
   <div className="admin-suite-toolbar"><span><CircleDollarSign size={16}/> Finance overview</span><select value={days} onChange={e=>setDays(Number(e.target.value))}><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option><option value={365}>365 days</option></select></div>
   <div className="admin-suite-stats"><article><Wallet/><strong>{money(finance?.platform_revenue_ngn)}</strong><small>Platform ledger · NGN</small></article><article><Activity/><strong>{Number(finance?.platform_ledger_entries||0).toLocaleString()}</strong><small>Ledger entries</small></article><article><HeartHandshake/><strong>{Number(finance?.marketplace_payouts?.count||0)}</strong><small>Marketplace payouts</small></article></div>
   <div className="admin-suite-finance-grid">{[{title:"Marketplace payouts",data:finance?.marketplace_payouts?.by_status},{title:"Wallet withdrawals",data:finance?.wallet_withdrawals?.by_status},{title:"Manual payment reviews",data:finance?.manual_payments?.by_status},{title:"Art & auction payments",data:finance?.art_payments?.by_status}].map(group=><article className="admin-suite-card" key={group.title}><strong>{group.title}</strong>{group.data?Object.entries(group.data).map(([k,v])=><div className="admin-suite-finance-row" key={k}><span>{k.replaceAll("_"," ")}</span><b>{Number(v).toLocaleString()}</b></div>):<small>Loading report…</small>}</article>)}</div>
   <p className="admin-suite-footnote">{finance?.note||"Finance totals are separated by currency where needed. This is a reporting view and does not initiate transfers or change balances."}</p>
  </>}
  {module==="ai"&&<>
   <div className="admin-suite-stats"><article><MessageCircle/><strong>{Number(ai?.conversations||0).toLocaleString()}</strong><small>AI conversations stored</small></article><article><Bot/><strong>{Number(ai?.personal_ai_profiles||0).toLocaleString()}</strong><small>Personal AI profiles</small></article><article><Sparkles/><strong>{Number(ai?.enabled_personal_ais||0).toLocaleString()}</strong><small>Enabled personal AIs</small></article><article><Activity/><strong>{Number(ai?.auto_reply_enabled||0).toLocaleString()}</strong><small>Auto-reply enabled</small></article></div>
   <article className="admin-suite-card"><div className="admin-suite-card-heading"><span className="admin-suite-icon"><Bot/></span><div><strong>Strimmer AI service overview</strong><small>Aggregate usage and adoption indicators.</small></div><span className="admin-suite-state-ok">Connected data</span></div><p>{ai?.privacy||"AI reporting is loading."}</p><p className="admin-suite-footnote">This dashboard does not read or learn from private user messages. AI learning must use explicit permissions, privacy controls and approved public or opted-in data sources.</p></article>
  </>}

  {module==="security"&&<>
   <div className="admin-suite-stats"><article><ShieldCheck/><strong>{access?.role?.replaceAll("_"," ")||"Loading"}</strong><small>Your administrator role</small></article><article><Users/><strong>{admins.length}</strong><small>Authorized administrators</small></article></div>
   <article className="admin-suite-card"><div className="admin-suite-card-heading"><span className="admin-suite-icon"><ShieldCheck/></span><div><strong>Administrator access matrix</strong><small>Only the super administrator can change roles. Each role is enforced by the protected Edge Function.</small></div></div>
    <div className="admin-suite-health-list">{admins.map((item:any)=><div className="admin-suite-health-row" key={item.user_id}><span className="admin-suite-health-dot" data-healthy="true"/><div><strong>{item.profile?.display_name||item.profile?.username||item.user_id}</strong><small>{item.profile?.username?"@"+item.profile.username+" · ":""}{item.user_id}</small></div>{access?.role==="super_admin"?<select aria-label="Administrator role" disabled={busy||item.user_id===access?.user_id} value={item.role} onChange={e=>void updateRole(item.user_id,e.target.value)}><option value="super_admin">Super admin</option><option value="operations_admin">Operations</option><option value="moderator">Moderator</option><option value="finance_admin">Finance</option><option value="analyst">Analyst</option></select>:<b>{String(item.role).replaceAll("_"," ")}</b>}</div>)}</div>
   </article>
   <p className="admin-suite-footnote">Super admin: all controls and role management. Operations: platform settings and campaigns. Moderator: member and content moderation. Finance: finance reporting. Analyst: read-only analytics, AI and system health. Sensitive role changes are recorded in the audit log.</p>
  </>}
  {module==="approvals"&&<>
   <article className="admin-suite-card"><div className="admin-suite-card-heading"><span className="admin-suite-icon"><ShieldCheck/></span><div><strong>Request a second-admin approval</strong><small>Requests expire after seven days and cannot be approved by the person who created them.</small></div></div>
    <label className="admin-suite-field">Sensitive action<select value={approvalAction} onChange={e=>setApprovalAction(e.target.value)}><option value="maintenance_enable">Enable maintenance mode</option><option value="feature_disable">Disable a platform feature</option><option value="member_suspend">Suspend a member</option><option value="campaign_deactivate">Deactivate a campaign</option><option value="payout_mark_paid">Mark a payout as paid</option></select></label>
    <label className="admin-suite-field">Reason for approval<textarea rows={3} maxLength={500} value={approvalSummary} onChange={e=>setApprovalSummary(e.target.value)} placeholder="Explain the action and why it is needed."/></label>
    <button type="button" className="button button-gold" disabled={busy||approvalSummary.trim().length<4} onClick={()=>void createApproval()}>Submit approval request</button>
   </article>
   <article className="admin-suite-card"><div className="admin-suite-card-heading"><span className="admin-suite-icon"><ScrollText/></span><div><strong>Approval queue</strong><small>{approvals.filter((x:any)=>x.status==="pending").length} pending · latest 200 requests</small></div></div>
    {approvals.length===0?<p className="admin-suite-footnote">No approval requests yet.</p>:approvals.map((item:any)=><div className="admin-suite-approval-row" key={item.id}><div><strong>{String(item.action_key).replaceAll("_"," ")}</strong><small>{item.summary}</small><small>Requested {new Date(item.created_at).toLocaleString("en-NG")} · {item.status}</small></div>{item.status==="pending"&&item.requested_by!==access?.user_id&&<div className="admin-suite-approval-actions"><button type="button" disabled={busy} onClick={()=>void decideApproval(item.id,"approved")}>Approve</button><button type="button" disabled={busy} onClick={()=>void decideApproval(item.id,"rejected")}>Reject</button></div>}</div>)}
    <label className="admin-suite-field">Decision note (optional)<textarea rows={2} maxLength={500} value={approvalNote} onChange={e=>setApprovalNote(e.target.value)} placeholder="Add context for your decision."/></label>
   </article>
   <p className="admin-suite-footnote">Important: an approval records authorization only. It does not automatically execute the underlying suspension, maintenance change, feature switch or payout transfer. The operation must still be completed separately by an authorized administrator.</p>
  </>}
  {module==="system"&&<>
   <div className="admin-suite-stats"><article><ShieldCheck/><strong>{system?.database_connected?"Healthy":"Check"}</strong><small>Core database queries</small></article><article><Activity/><strong>{Number(system?.events_24h||0).toLocaleString()}</strong><small>Analytics events · 24 hours</small></article><article><Users/><strong>{Number(system?.open_reports||0).toLocaleString()}</strong><small>Open community reports</small></article><article><ScrollText/><strong>{Number(system?.admin_actions_7d||0).toLocaleString()}</strong><small>Admin actions · 7 days</small></article></div>
   <article className="admin-suite-card"><div className="admin-suite-card-heading"><span className="admin-suite-icon"><Activity/></span><div><strong>Core service checks</strong><small>Live database query checks from the protected admin service.</small></div><span className={system?.database_connected?"admin-suite-state-ok":"admin-suite-state-warning"}>{system?.database_connected?"Connected":"Needs attention"}</span></div>
    <div className="admin-suite-health-list">{(system?.services||[]).map((item:any)=><div className="admin-suite-health-row" key={item.key}><span className="admin-suite-health-dot" data-healthy={item.healthy?"true":"false"}/><div><strong>{String(item.key).replaceAll("_"," ")}</strong><small>{item.detail}</small></div><b>{item.healthy?"Online":"Error"}</b></div>)}</div>
   </article>
   <p className="admin-suite-footnote">{system?.note||"System checks are loading. This page does not expose secrets or private message content."}</p>
  </>}
 </section>;
}
