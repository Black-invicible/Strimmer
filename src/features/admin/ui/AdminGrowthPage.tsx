import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, BarChart3, CalendarDays, Check, Copy, ExternalLink, Link2, MousePointerClick, RefreshCw, Share2, Smartphone, Globe2, Eye, Megaphone, Users } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import { Link } from "react-router-dom";
import "./admin-tools.css";

type Traffic = {
  days:number; total_views:number; unique_sessions:number;
  top_pages:{label:string;count:number}[]; referrers:{label:string;count:number}[];
  campaign_traffic:{label:string;count:number}[]; devices:{label:string;count:number}[];
  daily:{date:string;views:number}[];
};
type Campaign = {id:string;campaign_code:string;title:string;destination_path:string;source:string;medium:string;description:string;active:boolean;created_at:string};

const moneyDate=(value:string)=>new Date(value).toLocaleDateString("en-NG",{day:"numeric",month:"short"});
const shortPath=(value:string)=>value==="/"?"Home":value;

export function AdminGrowthPage({initialTab="analytics"}:{initialTab?:"analytics"|"campaigns"}) {
  const [tab,setTab]=useState<"analytics"|"campaigns">(initialTab);
  const [days,setDays]=useState(30);
  const [traffic,setTraffic]=useState<Traffic|null>(null);
  const [campaigns,setCampaigns]=useState<Campaign[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [saving,setSaving]=useState(false);
  const [copied,setCopied]=useState("");
  const [title,setTitle]=useState("Strimmer Launch Campaign");
  const [code,setCode]=useState("strimmer-launch-social-2026");
  const [destination,setDestination]=useState("/");
  const [source,setSource]=useState("whatsapp");
  const [medium,setMedium]=useState("social");
  const [description,setDescription]=useState("Official Strimmer launch campaign");

  const invoke=useCallback(async(action:string,args:Record<string,unknown>={})=>{
    const {data,error:invokeError}=await supabase.functions.invoke("strimmer-admin-analytics",{body:{action,...args}});
    if(invokeError)throw invokeError;
    if(data?.error)throw new Error(data.error);
    return data;
  },[]);
  const loadTraffic=useCallback(async()=>{
    setBusy(true);setError("");
    try{const data=await invoke("traffic",{days});setTraffic(data as Traffic);}
    catch(cause){setError(cause instanceof Error?cause.message:"Visitor analytics could not load.");}
    finally{setBusy(false);}
  },[days,invoke]);
  const loadCampaigns=useCallback(async()=>{
    setBusy(true);setError("");
    try{const data=await invoke("campaigns-list");setCampaigns((data.campaigns||[]) as Campaign[]);}
    catch(cause){setError(cause instanceof Error?cause.message:"Campaigns could not load.");}
    finally{setBusy(false);}
  },[invoke]);
  useEffect(()=>{void loadCampaigns();},[loadCampaigns]);
  useEffect(()=>{if(tab==="analytics")void loadTraffic();else void loadCampaigns();},[tab,loadTraffic,loadCampaigns]);
  const campaignUrl=(campaign:Campaign)=>{
    const url=new URL(campaign.destination_path,window.location.origin);
    url.searchParams.set("utm_source",campaign.source);
    url.searchParams.set("utm_medium",campaign.medium);
    url.searchParams.set("utm_campaign",campaign.campaign_code);
    return url.toString();
  };
  const createCampaign=async()=>{
    setSaving(true);setError("");
    try{
      await invoke("campaign-create",{title,campaign_code:code.toLowerCase().trim(),destination_path:destination,source,medium,description});
      await loadCampaigns();setTab("campaigns");
    }catch(cause){setError(cause instanceof Error?cause.message:"Campaign could not be created.");}
    finally{setSaving(false);}
  };
  const toggleCampaign=async(item:Campaign)=>{
    setError("");
    try{await invoke("campaign-toggle",{id:item.id,active:!item.active});await loadCampaigns();}
    catch(cause){setError(cause instanceof Error?cause.message:"Campaign status could not be changed.");}
  };
  const copyLink=async(item:Campaign)=>{
    try{await navigator.clipboard.writeText(campaignUrl(item));setCopied(item.id);window.setTimeout(()=>setCopied(""),1800);}
    catch{setError("Copy was blocked by this browser. Select and copy the campaign URL manually.");}
  };
  const maxDaily=Math.max(1,...(traffic?.daily||[]).map(x=>x.views));
  const totalCampaigns=useMemo(()=>campaigns.length,[campaigns]);
  return <section className="admin-centre gb-surface admin-tools-page admin-growth-page">
    <header className="adm-page-head">
      <Link to="/admin" className="adm-back">← Admin Control Centre</Link>
      <div><p className="eyebrow">GROWTH & ACQUISITION</p><h1>Visitor analytics & campaigns</h1><p>Understand where visits come from, what people view most, and which launch campaigns bring visitors to Strimmer.</p></div>
    </header>
    <nav className="admin-growth-tabs" aria-label="Growth tools">
      <button type="button" className={tab==="analytics"?"active":""} onClick={()=>setTab("analytics")}><BarChart3 size={17}/> Visitor analytics</button>
      <button type="button" className={tab==="campaigns"?"active":""} onClick={()=>setTab("campaigns")}><Megaphone size={17}/> Campaign manager</button>
    </nav>
    {error&&<p className="global-error" role="alert">{error}</p>}
    {tab==="analytics"?<>
      <div className="admin-growth-toolbar"><div><p className="eyebrow">AUDIENCE OVERVIEW</p><strong>Traffic performance</strong></div><div className="admin-growth-actions"><select value={days} onChange={e=>setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select><button type="button" className="button button-outline" onClick={()=>void loadTraffic()} disabled={busy}><RefreshCw size={15}/> Refresh</button></div></div>
      <section className="admin-growth-kpis">
        <article><span><Eye size={17}/> Page views</span><strong>{busy&&!traffic?"—":(traffic?.total_views||0).toLocaleString()}</strong><small>Recorded page visits · {days} days</small></article>
        <article><span><Users size={17}/> Visitor sessions</span><strong>{busy&&!traffic?"—":(traffic?.unique_sessions||0).toLocaleString()}</strong><small>Distinct browser sessions</small></article>
        <article><span><Globe2 size={17}/> Pages tracked</span><strong>{traffic?.top_pages.length||0}</strong><small>Pages with recorded visits</small></article>
        <article><span><Megaphone size={17}/> Campaigns</span><strong>{totalCampaigns.toLocaleString()}</strong><small>Campaign links created</small></article>
      </section>
      <section className="admin-growth-card"><div className="admin-growth-card-head"><div><h2>Daily visits</h2><p>Page views recorded each day.</p></div><Activity size={19}/></div>
        {busy&&!traffic?<p className="identity-muted">Loading visitor analytics…</p>:<div className="admin-growth-bars">{(traffic?.daily||[]).map(item=><div className="admin-growth-bar" key={item.date} title={item.date+": "+item.views+" views"}><strong>{item.views||""}</strong><i style={{height:Math.max(3,item.views/maxDaily*100)+"%"}}/><small>{item.date.slice(5)}</small></div>)}</div>}
      </section>
      <div className="admin-growth-columns">
        <section className="admin-growth-card"><div className="admin-growth-card-head"><div><h2>Most viewed pages</h2><p>Where visitors spend their time.</p></div><Eye size={19}/></div>{(traffic?.top_pages||[]).length?traffic!.top_pages.map((item,i)=><div className="admin-growth-rank" key={item.label}><b>{i+1}</b><span>{shortPath(item.label)}</span><strong>{item.count.toLocaleString()}</strong></div>):<p className="identity-muted">No page views recorded in this period yet.</p>}</section>
        <section className="admin-growth-card"><div className="admin-growth-card-head"><div><h2>Where visits came from</h2><p>Referring sites and campaign sources.</p></div><Share2 size={19}/></div>{(traffic?.referrers||[]).length?traffic!.referrers.map((item,i)=><div className="admin-growth-rank" key={item.label}><b>{i+1}</b><span>{item.label}</span><strong>{item.count.toLocaleString()}</strong></div>):<p className="identity-muted">Referrer data will appear as new visits are recorded.</p>}</section>
        <section className="admin-growth-card"><div className="admin-growth-card-head"><div><h2>Campaign performance</h2><p>Visits carrying a campaign tag.</p></div><MousePointerClick size={19}/></div>{(traffic?.campaign_traffic||[]).length?traffic!.campaign_traffic.map((item,i)=><div className="admin-growth-rank" key={item.label}><b>{i+1}</b><span>{item.label}</span><strong>{item.count.toLocaleString()}</strong></div>):<p className="identity-muted">No tagged campaign visits yet.</p>}</section>
        <section className="admin-growth-card"><div className="admin-growth-card-head"><div><h2>Visitor devices</h2><p>Broad device categories only.</p></div><Smartphone size={19}/></div>{(traffic?.devices||[]).length?traffic!.devices.map((item,i)=><div className="admin-growth-rank" key={item.label}><b>{i+1}</b><span>{item.label}</span><strong>{item.count.toLocaleString()}</strong></div>):<p className="identity-muted">Device data will appear as visits are recorded.</p>}</section>
      </div>
      <p className="admin-growth-privacy">Privacy: this dashboard records page paths, broad device type, referrer host and campaign tags. It does not collect message contents, passwords, payment details or IP addresses. Browser privacy settings and blockers may reduce recorded visits.</p>
    </>:<>
      <section className="admin-growth-card admin-campaign-create">
        <div className="admin-growth-card-head"><div><p className="eyebrow">CREATE TRACKABLE LINK</p><h2>New campaign</h2><p>Generate a tagged Strimmer link for social media, creators, ads, QR codes or launch partners.</p></div><Link2 size={20}/></div>
        <div className="admin-campaign-form">
          <label>Campaign name<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={120}/></label>
          <label>Campaign code<input value={code} onChange={e=>setCode(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,"-"))} maxLength={60}/></label>
          <label>Destination path<input value={destination} onChange={e=>setDestination(e.target.value)} placeholder="/"/></label>
          <label>Traffic source<input value={source} onChange={e=>setSource(e.target.value)} placeholder="whatsapp"/></label>
          <label>Medium<input value={medium} onChange={e=>setMedium(e.target.value)} placeholder="social"/></label>
          <label className="wide">Campaign notes<textarea value={description} onChange={e=>setDescription(e.target.value)} maxLength={500} rows={2}/></label>
        </div>
        <button type="button" className="button button-gold" onClick={()=>void createCampaign()} disabled={saving||title.trim().length<2||code.trim().length<3||!destination.startsWith("/")||destination.startsWith("//")}>{saving?"Creating campaign…":"Create campaign link"}</button>
      </section>
      <section className="admin-growth-card"><div className="admin-growth-card-head"><div><h2>Campaign links</h2><p>Copy links and pause or reactivate campaigns.</p></div><button type="button" className="button button-outline" onClick={()=>void loadCampaigns()} disabled={busy}><RefreshCw size={15}/> Refresh</button></div>
        {busy&&campaigns.length===0?<p className="identity-muted">Loading campaigns…</p>:campaigns.length===0?<p className="identity-muted">No campaigns yet. Create the Strimmer launch campaign above.</p>:campaigns.map(item=><article className="admin-campaign-row" key={item.id}><div className="admin-campaign-row-top"><div><strong>{item.title}</strong><small>{item.campaign_code} · {item.source} / {item.medium}</small></div><span className={item.active?"is-live":"is-paused"}>{item.active?"Active":"Paused"}</span></div><div className="admin-campaign-url"><code>{campaignUrl(item)}</code><button type="button" onClick={()=>void copyLink(item)} aria-label="Copy campaign link">{copied===item.id?<Check size={17}/>:<Copy size={17}/>}</button><a href={campaignUrl(item)} target="_blank" rel="noreferrer" aria-label="Open campaign link"><ExternalLink size={17}/></a></div><p>{item.description}</p><div className="admin-campaign-row-actions"><button type="button" className="button button-outline" onClick={()=>void toggleCampaign(item)}>{item.active?"Pause campaign":"Activate campaign"}</button><small>Created {new Date(item.created_at).toLocaleDateString("en-NG")}</small></div></article>)}
      </section>
    </>}
  </section>;
}
