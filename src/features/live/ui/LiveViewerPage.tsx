import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Room, RoomEvent, Track } from "livekit-client";
import { ArrowLeft, Eye, MessageCircle, Send, Volume2, VolumeX, X } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import "./live-studio.css";

type Props={sessionId:string;user:User|null;onBack:()=>void;onSignIn:()=>void};
type Comment={id:string;body:string;user_id:string;created_at:string};
export function LiveViewerPage({sessionId,user,onBack,onSignIn}:Props){
 const [session,setSession]=useState<any>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true),[comments,setComments]=useState<Comment[]>([]),[message,setMessage]=useState(""),[muted,setMuted]=useState(false),[viewers,setViewers]=useState(0);
 const videoRef=useRef<HTMLVideoElement>(null),audioRef=useRef<HTMLDivElement>(null),roomRef=useRef<Room|null>(null),chatRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{let active=true;void supabase.from("strimmer_live_sessions").select("*").eq("id",sessionId).eq("status","live").maybeSingle().then(({data,error})=>{if(!active)return;if(error||!data){setError("This live broadcast has ended or is unavailable.");setLoading(false);return;}setSession(data);setLoading(false);});return()=>{active=false;};},[sessionId]);
 useEffect(()=>{audioRef.current?.querySelectorAll("audio").forEach(element=>{element.muted=muted;});},[muted]);\n useEffect(()=>{if(!session||!user)return;let active=true;const room=new Room({adaptiveStream:true,dynacast:true});roomRef.current=room;
 const attach=(track:any)=>{if(track.kind==="video"&&videoRef.current){track.attach(videoRef.current);videoRef.current.play().catch(()=>{});}};
 room.on(RoomEvent.TrackSubscribed,track=>attach(track));
 room.on(RoomEvent.TrackUnsubscribed,track=>track.detach());
 const count=()=>setViewers(Math.max(0,room.numParticipants));room.on(RoomEvent.ParticipantConnected,count);room.on(RoomEvent.ParticipantDisconnected,count);
 void (async()=>{try{const {data,error}=await supabase.functions.invoke("strimmer-livekit-token",{body:{roomName:session.room_name,role:"viewer"}});if(error)throw error;if(!data?.token||!data?.url)throw new Error(data?.error||"Could not get access to this live room.");await room.connect(data.url,data.token);if(!active){await room.disconnect();return;}room.remoteParticipants.forEach(p=>p.trackPublications.forEach(pub=>{if(pub.track)attach(pub.track);}));count();}catch(e){if(active)setError(e instanceof Error?e.message:"Unable to join this live broadcast.");}})();
 return()=>{active=false;void room.disconnect();roomRef.current=null;};},[session,user]);
 useEffect(()=>{if(!session)return;let active=true;void supabase.from("strimmer_live_comments").select("*").eq("session_id",sessionId).order("created_at",{ascending:true}).limit(100).then(({data})=>{if(active)setComments(data||[]);});
 const channel=supabase.channel("live-comments-"+sessionId).on("postgres_changes",{event:"INSERT",schema:"public",table:"strimmer_live_comments",filter:"session_id=eq."+sessionId},payload=>setComments(prev=>[...prev,payload.new as Comment].slice(-100))).subscribe();
 return()=>{active=false;void supabase.removeChannel(channel);};},[sessionId,session]);
 useEffect(()=>{chatRef.current?.scrollTo({top:chatRef.current.scrollHeight,behavior:"smooth"});},[comments]);
 async function send(){if(!user){onSignIn();return;}const body=message.trim();if(!body)return;setMessage("");const {error}=await supabase.from("strimmer_live_comments").insert({session_id:sessionId,user_id:user.id,body});if(error){setMessage(body);setError(error.message);}}
 return <main className="live-studio-page live-viewer-page">
 <header className="live-studio-header"><button className="live-back" onClick={onBack}><ArrowLeft/></button><div className="live-brand"><span className="live-brand-mark">S</span><strong>Strimmer Live</strong></div><button className="live-settings" onClick={()=>setMuted(v=>!v)} aria-label="Toggle sound">{muted?<VolumeX/>:<Volume2/>}</button></header>
 <section className="live-preview-wrap live-watch-wrap"><div ref={audioRef} className="live-audio-track-bin" aria-hidden="true"/><video ref={videoRef} autoPlay playsInline muted={muted} className="live-watch-video"/>{(loading||error)&&<div className="live-preview-placeholder"><strong>{loading?"Joining live broadcast…":"Live unavailable"}</strong><span>{error}</span>{error&&<button onClick={onBack}>Go back</button>}</div>}<div className="live-indicator"><span/> LIVE</div><div className="live-viewer-count"><Eye size={16}/>{viewers} watching</div></section>
 {session&&<><div className="live-title-panel"><strong>{session.title}</strong><small>{session.category} · {session.audience==="public"?"Public":"Followers only"}</small></div><section className="live-viewer-chat"><h2><MessageCircle/> Live chat</h2><div className="live-viewer-comments" ref={chatRef}>{comments.map(c=><p key={c.id}><strong>{c.user_id===user?.id?"You": "Strimmer member"}</strong> {c.body}</p>)}</div>{session.allow_comments&&<div className="live-viewer-compose"><input value={message} maxLength={500} onChange={e=>setMessage(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void send();}} placeholder="Say something…"/><button onClick={()=>void send()}><Send/></button></div>}</section></>}
 {error&&<div className="live-notice"><span>{error}</span><button onClick={()=>setError("")}><X/></button></div>}
 <button className="live-go-button" onClick={onBack}>LEAVE LIVE</button>
 </main>;
}