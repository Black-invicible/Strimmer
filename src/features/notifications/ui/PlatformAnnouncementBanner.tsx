import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../../core/lib/supabase";
type Announcement={id:string;title:string;body:string;category:string;published_at:string|null;image_path:string|null;display_mode:"popup"|"banner"};
const DISMISSED_KEY="strimmer-dismissed-announcement:";
export function PlatformAnnouncementBanner(){
 const [item,setItem]=useState<Announcement|null>(null);const [hidden,setHidden]=useState(false);const [imageUrl,setImageUrl]=useState("");
 useEffect(()=>{let active=true;void (supabase as any).rpc("strimmer_latest_platform_announcement").then(async({data,error}:any)=>{if(!active||error||!data?.length)return;const latest=data[0] as Announcement;let dismissed=false;try{dismissed=window.localStorage.getItem(DISMISSED_KEY+latest.id)==="yes";}catch{}if(dismissed)return;let url="";if(latest.image_path){const {data:signed}=await supabase.storage.from("strimmer-community-assets").createSignedUrl(latest.image_path,1800);url=signed?.signedUrl||"";}if(active){setImageUrl(url);setItem(latest);}});return()=>{active=false;};},[]);
 useEffect(()=>{if(!item||item.display_mode!=="popup")return;const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")close();};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey);},[item]);
 if(!item||hidden)return null;const close=()=>{try{window.localStorage.setItem(DISMISSED_KEY+item.id,"yes");}catch{}setHidden(true);};
 const label=item.category==="advertisement"?"SPONSORED":item.category==="feature"?"NEW FEATURE":item.category==="event"?"COMMUNITY EVENT":item.category==="maintenance"?"SERVICE UPDATE":item.category==="important"?"IMPORTANT NOTICE":"STRIMMER ANNOUNCEMENT";
 const copy=<><span>{label}</span><strong>{item.title}</strong><p>{item.body}</p>{item.category==="feature"&&<Link className="platform-announcement-cta" to="/whats-new" onClick={close}>Explore what’s new →</Link>}</>;
 if(item.display_mode==="popup")return <div role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)close();}} style={{position:"fixed",inset:0,zIndex:10000,display:"grid",placeItems:"center",padding:18,background:"rgba(0,0,0,.72)",backdropFilter:"blur(7px)"}}>
  <section role="dialog" aria-modal="true" aria-label={item.title} className={"platform-announcement-popup "+(item.category==="important"?"is-important":"")} style={{position:"relative",width:"min(100%,520px)",maxHeight:"min(88dvh,760px)",overflowY:"auto",borderRadius:24,background:"linear-gradient(150deg,#fff,#f8f5ed)",color:"#211d14",border:"1px solid rgba(190,150,65,.55)",boxShadow:"0 28px 100px rgba(0,0,0,.5)"}}>
   <button type="button" onClick={close} aria-label="Close announcement" style={{position:"absolute",top:12,right:12,zIndex:2,width:38,height:38,borderRadius:999,border:"1px solid rgba(0,0,0,.15)",background:"rgba(255,255,255,.94)",color:"#17130d",fontSize:26,lineHeight:1,cursor:"pointer"}}>×</button>
   {imageUrl&&<img src={imageUrl} alt={item.title} style={{display:"block",width:"100%",maxHeight:300,objectFit:"cover",background:"#eee"}} />}
   <div className="platform-announcement-copy" style={{padding:"24px 26px 26px",display:"grid",gap:10}}>{copy}</div>
   <div style={{padding:"0 26px 24px"}}><button type="button" onClick={close} className="button button-gold" style={{width:"100%"}}>Got it</button></div>
  </section>
 </div>;
 return <aside className={"platform-announcement-banner "+(item.category==="important"?"is-important":item.category==="maintenance"?"is-maintenance":"")} aria-label="Strimmer announcement">{imageUrl&&<img src={imageUrl} alt="" style={{width:76,height:76,objectFit:"cover",borderRadius:12,flexShrink:0}} />}<div className="platform-announcement-mark">✦</div><div className="platform-announcement-copy">{copy}</div><button type="button" onClick={close} aria-label="Dismiss announcement">×</button></aside>;
}
