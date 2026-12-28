import { useEffect, useState } from "react";
import { BarChart3, Pin, ShieldCheck, Users, Vote, UserPlus, Plus, X, Check, Lock, Timer, Ban, ShieldAlert } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";

type Props = { sessionId: string; hostId: string; userId: string; comments: Array<{id:string;user_id:string;body:string;created_at:string}>; viewerCount:number };
type Poll = { id:string; question:string; options:string[]; is_open:boolean };
type Invite = { id:string; guest_id:string; status:string };
type Mod = { id:string; moderator_id:string };

export function LiveHostTools({sessionId,hostId,userId,comments,viewerCount}:Props) {
 const [tab,setTab]=useState<"polls"|"moderators"|"guests"|"analytics"|"safety">("polls");
 const [polls,setPolls]=useState<Poll[]>([]);
 const [votes,setVotes]=useState<Record<string,number[]>>({});
 const [question,setQuestion]=useState("");
 const [options,setOptions]=useState(["",""]);
 const [moderatorId,setModeratorId]=useState("");
 const [guestId,setGuestId]=useState("");
 const [mods,setMods]=useState<Mod[]>([]);
 const [invites,setInvites]=useState<Invite[]>([]);
 const [pinned,setPinned]=useState<string|null>(null);
 const [metrics,setMetrics]=useState({joins:0,chat:0,reactions:0,gifts:0,shares:0});
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 const [profiles,setProfiles]=useState<Record<string,string>>({});
 const [pollTotals,setPollTotals]=useState<Record<string,number[]>>({});
 const [slowMode,setSlowMode]=useState(0);
 const [blockedWords,setBlockedWords]=useState("");

 async function refresh() {
  const [p,m,i,pin,e,safety] = await Promise.all([
   (supabase as any).from("strimmer_live_polls").select("id,question,options,is_open").eq("session_id",sessionId).order("created_at",{ascending:false}).limit(8),
   (supabase as any).from("strimmer_live_moderators").select("id,moderator_id").eq("session_id",sessionId),
   (supabase as any).from("strimmer_live_guest_invites").select("id,guest_id,status").eq("session_id",sessionId).order("created_at",{ascending:false}).limit(12),
   (supabase as any).from("strimmer_live_pinned_comments").select("comment_id").eq("session_id",sessionId).maybeSingle(),
   (supabase as any).from("strimmer_live_analytics_events").select("event_type").eq("session_id",sessionId),
   (supabase as any).from("strimmer_live_chat_settings").select("slow_mode_seconds,blocked_words").eq("session_id",sessionId).maybeSingle()
  ]);
  setPolls((p.data||[]) as Poll[]); setMods((m.data||[]) as Mod[]); setInvites((i.data||[]) as Invite[]);
  setPinned(pin.data?.comment_id||null);
  setSlowMode(Number(safety.data?.slow_mode_seconds||0));
  setBlockedWords((safety.data?.blocked_words||[]).join(", "));
  const counts={joins:0,chat:0,reactions:0,gifts:0,shares:0};
  (e.data||[]).forEach((row:any)=>{if(row.event_type==="join")counts.joins++;if(row.event_type==="chat")counts.chat++;if(row.event_type==="reaction")counts.reactions++;if(row.event_type==="gift")counts.gifts++;if(row.event_type==="share")counts.shares++;});
  setMetrics(counts);
  const ids=[...(m.data||[]).map((x:any)=>x.moderator_id),...(i.data||[]).map((x:any)=>x.guest_id)];
  if(ids.length){const {data}=await supabase.from("profiles").select("id,display_name,username").in("id",ids);const map:Record<string,string>={};(data||[]).forEach((x:any)=>map[x.id]=x.display_name||x.username||"Strimmer member");setProfiles(map);}
  const pollIds=(p.data||[]).map((x:any)=>x.id);
  if(pollIds.length){const {data}=await (supabase as any).from("strimmer_live_poll_votes").select("poll_id,option_index").in("poll_id",pollIds);const total:Record<string,number[]>={};(p.data||[]).forEach((x:any)=>total[x.id]=Array((x.options as string[]).length).fill(0));(data||[]).forEach((x:any)=>{if(total[x.poll_id]&&x.option_index<total[x.poll_id].length)total[x.poll_id][x.option_index]++;});setPollTotals(total);}
 }
 useEffect(()=>{void refresh();const channel=supabase.channel("host-tools-"+sessionId)
  .on("postgres_changes",{event:"*",schema:"public",table:"strimmer_live_polls",filter:"session_id=eq."+sessionId},()=>void refresh())
  .on("postgres_changes",{event:"*",schema:"public",table:"strimmer_live_guest_invites",filter:"session_id=eq."+sessionId},()=>void refresh())
  .on("postgres_changes",{event:"INSERT",schema:"public",table:"strimmer_live_analytics_events",filter:"session_id=eq."+sessionId},()=>void refresh())
  .subscribe();return()=>{void supabase.removeChannel(channel);};},[sessionId]);

 async function createPoll(){
  const clean=options.map(x=>x.trim()).filter(Boolean);
  if(question.trim().length<3||clean.length<2){setNotice("Add a question and at least two options.");return;}
  setBusy(true);const {error}=await (supabase as any).from("strimmer_live_polls").insert({session_id:sessionId,host_id:hostId,question:question.trim(),options:clean});
  setBusy(false);if(error){setNotice(error.message);return;}setQuestion("");setOptions(["",""]);setNotice("Poll published to your live audience.");await refresh();
 }
 async function closePoll(id:string){const {error}=await (supabase as any).from("strimmer_live_polls").update({is_open:false,closed_at:new Date().toISOString()}).eq("id",id).eq("host_id",hostId);setNotice(error?.message||"Poll closed.");await refresh();}
 async function addMember(kind:"moderator"|"guest"){
  const id=(kind==="moderator"?moderatorId:guestId).trim();
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)){setNotice("Enter the member's Strimmer user ID (UUID).");return;}
  if(id===userId){setNotice("You are already the host.");return;}
  setBusy(true);
  const result=kind==="moderator"
   ? await (supabase as any).from("strimmer_live_moderators").upsert({session_id:sessionId,host_id:hostId,moderator_id:id},{onConflict:"session_id,moderator_id"})
   : await (supabase as any).from("strimmer_live_guest_invites").upsert({session_id:sessionId,host_id:hostId,guest_id:id,status:"pending"},{onConflict:"session_id,guest_id"});
  setBusy(false);if(result.error){setNotice(result.error.message);return;}
  if(kind==="moderator")setModeratorId("");else setGuestId("");
  setNotice(kind==="moderator"?"Moderator added.":"Guest invitation sent.");await refresh();
 }
 async function pinComment(commentId:string){
  const result=pinned===commentId
   ? await (supabase as any).from("strimmer_live_pinned_comments").delete().eq("session_id",sessionId)
   : await (supabase as any).from("strimmer_live_pinned_comments").upsert({session_id:sessionId,comment_id:commentId,pinned_by:userId},{onConflict:"session_id"});
  setNotice(result.error?.message||(pinned===commentId?"Pinned comment removed.":"Comment pinned for viewers."));await refresh();
 }
 async function removeModerator(id:string){const {error}=await (supabase as any).from("strimmer_live_moderators").delete().eq("id",id).eq("host_id",hostId);setNotice(error?.message||"Moderator removed.");await refresh();}
 async function revokeInvite(id:string){const {error}=await (supabase as any).from("strimmer_live_guest_invites").update({status:"revoked"}).eq("id",id).eq("host_id",hostId);setNotice(error?.message||"Invitation revoked.");await refresh();}
 async function removeComment(id:string){const {error}=await (supabase as any).from("strimmer_live_comments").delete().eq("id",id).eq("session_id",sessionId);setNotice(error?.message||"Comment removed by host.");}
 async function saveSafety(){const words=Array.from(new Set(blockedWords.split(/[\n,]/).map(x=>x.trim().toLowerCase()).filter(Boolean))).slice(0,50).map(x=>x.slice(0,40));setBusy(true);const {error}=await (supabase as any).from("strimmer_live_chat_settings").upsert({session_id:sessionId,host_id:hostId,slow_mode_seconds:slowMode,blocked_words:words,updated_at:new Date().toISOString()},{onConflict:"session_id"});setBusy(false);setNotice(error?.message||"Live chat safety settings saved and enforced.");}
 async function moderateUser(targetId:string,kind:"timeout"|"ban"){if(targetId===hostId)return;const {error}=await (supabase as any).from("strimmer_live_moderation_actions").insert({session_id:sessionId,host_id:hostId,target_user_id:targetId,action_type:kind,reason:kind==="ban"?"Removed by live host":"10-minute live chat timeout",expires_at:kind==="timeout"?new Date(Date.now()+10*60*1000).toISOString():null,created_by:userId});setNotice(error?.message||(kind==="ban"?"Member banned from this live chat.":"Member timed out for 10 minutes."));}

 return <section className="gl-pro-tools" aria-label="Creator live tools">
  <header><div><strong>Creator control room</strong><small>Manage your audience while you broadcast</small></div><span className="gl-pro-live">PRO TOOLS</span></header>
  <nav aria-label="Creator tools">
   <button className={tab==="polls"?"active":""} onClick={()=>setTab("polls")}><Vote/>Polls</button>
   <button className={tab==="moderators"?"active":""} onClick={()=>setTab("moderators")}><ShieldCheck/>Moderators</button>
   <button className={tab==="guests"?"active":""} onClick={()=>setTab("guests")}><UserPlus/>Guests</button>
   <button className={tab==="analytics"?"active":""} onClick={()=>setTab("analytics")}><BarChart3/>Analytics</button>
   <button className={tab==="safety"?"active":""} onClick={()=>setTab("safety")}><ShieldAlert/>Safety</button>
  </nav>
  {notice&&<p className="gl-pro-notice" role="status">{notice}<button onClick={()=>setNotice("")} aria-label="Dismiss"><X/></button></p>}
  {tab==="polls"&&<div className="gl-pro-panel">
   <strong>Launch a live poll</strong><input value={question} maxLength={240} onChange={e=>setQuestion(e.target.value)} placeholder="Ask your audience a question"/>
   {options.map((value,index)=><div className="gl-pro-option" key={index}><input value={value} maxLength={100} onChange={e=>setOptions(old=>old.map((x,i)=>i===index?e.target.value:x))} placeholder={"Option "+(index+1)}/>{options.length>2&&<button onClick={()=>setOptions(old=>old.filter((_,i)=>i!==index))} aria-label="Remove option"><X/></button>}</div>)}
   {options.length<6&&<button className="gl-pro-secondary" onClick={()=>setOptions(old=>[...old,""])}><Plus/> Add option</button>}
   <button className="gl-pro-primary" disabled={busy} onClick={()=>void createPoll()}><Vote/> Publish poll</button>
   {polls.map(p=><article className="gl-pro-record" key={p.id}><div><strong>{p.question}</strong><small>{p.is_open?"Voting open":"Closed"}</small></div>{p.options.map((option,index)=><div className="gl-pro-result" key={index}><span>{option}</span><b>{pollTotals[p.id]?.[index]||0}</b></div>)}{p.is_open&&<button className="gl-pro-secondary" onClick={()=>void closePoll(p.id)}>Close poll</button>}</article>)}
  </div>}
  {tab==="moderators"&&<div className="gl-pro-panel"><strong>Moderation team</strong><p>Enter a member's Strimmer user ID to appoint them as a moderator.</p><div className="gl-pro-inline"><input value={moderatorId} onChange={e=>setModeratorId(e.target.value)} placeholder="Member user ID"/><button onClick={()=>void addMember("moderator")} disabled={busy}><Plus/></button></div>{mods.map(m=><article className="gl-pro-member" key={m.id}><span><ShieldCheck/>{profiles[m.moderator_id]||m.moderator_id}</span><button onClick={()=>void removeModerator(m.id)} aria-label="Remove moderator"><X/></button></article>)}</div>}
  {tab==="guests"&&<div className="gl-pro-panel"><strong>Invite a guest</strong><p>Send a guest invitation to another Strimmer member.</p><div className="gl-pro-inline"><input value={guestId} onChange={e=>setGuestId(e.target.value)} placeholder="Guest member user ID"/><button onClick={()=>void addMember("guest")} disabled={busy}><UserPlus/></button></div>{invites.map(inv=><article className="gl-pro-member" key={inv.id}><span><Users/>{profiles[inv.guest_id]||inv.guest_id}</span><small>{inv.status}</small>{inv.status==="pending"&&<button onClick={()=>void revokeInvite(inv.id)} aria-label="Revoke invitation"><X/></button>}</article>)}<p className="gl-pro-footnote"><Lock/> Guest invitations are saved in the live room. LiveKit multi-host publishing still requires the guest-publish token permission to be enabled in the room token service.</p></div>}
  {tab==="analytics"&&<div className="gl-pro-panel"><strong>Live performance</strong><div className="gl-pro-metrics">{[["Joins",metrics.joins],["Chat",metrics.chat],["Reactions",metrics.reactions],["Gifts",metrics.gifts],["Shares",metrics.shares],["Current viewers",viewerCount]].map(([label,value])=><div key={label}><b>{value}</b><small>{label}</small></div>)}</div><p>Event counts are collected from live room activity. Current viewer count is shown above the broadcast preview.</p></div>}
  {tab==="safety"&&<div className="gl-pro-panel"><strong>Live chat protection</strong><p>Rules are enforced by the database, not just hidden in the app.</p><label className="gl-pro-safety-label">Slow mode<select value={slowMode} onChange={e=>setSlowMode(Number(e.target.value))}><option value={0}>Off</option><option value={5}>5 seconds</option><option value={10}>10 seconds</option><option value={15}>15 seconds</option><option value={30}>30 seconds</option><option value={60}>60 seconds</option></select></label><label className="gl-pro-safety-label">Blocked words<textarea value={blockedWords} onChange={e=>setBlockedWords(e.target.value)} rows={4} maxLength={2000} placeholder="Enter words separated by commas"/></label><button className="gl-pro-primary" disabled={busy} onClick={()=>void saveSafety()}><ShieldCheck/> Save chat rules</button><p className="gl-pro-footnote">Use the actions below viewer comments to apply a 10-minute timeout or a permanent ban from this live chat. This does not block the member's entire Strimmer account.</p></div>}
  <div className="gl-pro-pin"><strong><Pin/> Pin or moderate a viewer comment</strong>{comments.slice(-8).reverse().map(c=><div key={c.id} className="gl-pro-comment-row"><button className={pinned===c.id?"pinned":""} onClick={()=>void pinComment(c.id)}><span>{c.body}</span>{pinned===c.id?<Check/>:<Pin/>}</button><button className="gl-pro-comment-delete" onClick={()=>void removeComment(c.id)} aria-label="Remove comment"><X/></button>{c.user_id!==hostId&&<><button className="gl-pro-comment-delete" onClick={()=>void moderateUser(c.user_id,"timeout")} aria-label="Timeout member"><Timer/></button><button className="gl-pro-comment-delete" onClick={()=>void moderateUser(c.user_id,"ban")} aria-label="Ban member from this live"><Ban/></button></>}</div>)}</div>
 </section>;
}
