import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../../core/lib/supabase";
type Announcement={id:string;title:string;body:string;category:string;published_at:string|null};
const DISMISSED_KEY="strimmer-dismissed-announcement:";
export function PlatformAnnouncementBanner(){const [item,setItem]=useState<Announcement|null>(null);const [hidden,setHidden]=useState(false);
 useEffect(()=>{let active=true;void (supabase as any).rpc("strimmer_latest_platform_announcement").then(({data,error}:any)=>{if(!active||error||!data?.length)return;const latest=data[0] as Announcement;let dismissed=false;try{dismissed=window.localStorage.getItem(DISMISSED_KEY+latest.id)==="yes";}catch{}if(!dismissed)setItem(latest);});return()=>{active=false;};},[]);
 if(!item||hidden)return null;const close=()=>{try{window.localStorage.setItem(DISMISSED_KEY+item.id,"yes");}catch{}setHidden(true);};
 return <aside className={"platform-announcement-banner "+(item.category==="important"?"is-important":item.category==="maintenance"?"is-maintenance":"")} aria-label="Strimmer announcement"><div className="platform-announcement-mark">✦</div><div className="platform-announcement-copy"><span>{item.category==="feature"?"NEW FEATURE":item.category==="event"?"COMMUNITY EVENT":item.category==="maintenance"?"SERVICE UPDATE":item.category==="important"?"IMPORTANT NOTICE":"STRIMMER ANNOUNCEMENT"}</span><strong>{item.title}</strong><p>{item.body}</p>{item.category==="feature"&&<Link className="platform-announcement-cta" to="/whats-new">Explore Version 2 →</Link>}</div><button type="button" onClick={close} aria-label="Dismiss announcement">×</button></aside>;
}