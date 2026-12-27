import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Crosshair, MapPin, ShieldCheck, EyeOff, Trash2, LoaderCircle, Navigation, Users, RefreshCw, Share2, Clock3, Check, X, StopCircle, ExternalLink } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";

type SavedLocation={latitude:number;longitude:number;accuracy_m:number|null;updated_at:string};
type LocationSettings={nearby_discovery_enabled:boolean};
type NearbyMember={member_id:string;username:string|null;display_name:string|null;avatar_url:string|null;approximate_distance_km:number;approximate_latitude:number;approximate_longitude:number};
type Member={id:string;username:string|null;display_name:string|null;avatar_url:string|null};
type LiveShare={id:string;owner_id:string;latitude:number;longitude:number;accuracy_m:number|null;expires_at:string;stopped_at:string|null;created_at:string};
type ShareInvite={share_id:string;user_id:string;added_by:string;accepted_at:string|null;created_at:string;owner?:Member};
type ReceivedShare=LiveShare&{owner?:Member};
const DURATION_OPTIONS=[{value:"15",label:"15 minutes"},{value:"60",label:"1 hour"},{value:"480",label:"8 hours"}];

export function LocationPage({user}:{user:User}){
 const [saved,setSaved]=useState<SavedLocation|null>(null);
 const [nearbyEnabled,setNearbyEnabled]=useState(false);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [showMap,setShowMap]=useState(false);
 const [showFullMap,setShowFullMap]=useState(false);
 const [nearbyMembers,setNearbyMembers]=useState<NearbyMember[]>([]);
 const [nearbyLoading,setNearbyLoading]=useState(false);
 const [nearbyError,setNearbyError]=useState("");
 const [message,setMessage]=useState("");
 const [error,setError]=useState("");
 const [contacts,setContacts]=useState<Member[]>([]);
 const [selectedRecipients,setSelectedRecipients]=useState<string[]>([]);
 const [shareDuration,setShareDuration]=useState("60");
 const [activeShare,setActiveShare]=useState<LiveShare|null>(null);
 const [activeRecipients,setActiveRecipients]=useState<Member[]>([]);
 const [pendingInvites,setPendingInvites]=useState<ShareInvite[]>([]);
 const [receivedShares,setReceivedShares]=useState<ReceivedShare[]>([]);
 const [shareBusy,setShareBusy]=useState(false);
 const [shareError,setShareError]=useState("");
 const [shareMessage,setShareMessage]=useState("");

 const loadSharing=useCallback(async()=>{
  const now=new Date().toISOString();
  const [ownShares,convA,convB,memberships]=await Promise.all([
   (supabase as any).from("strimmer_live_location_shares").select("*").eq("owner_id",user.id).is("stopped_at",null).gt("expires_at",now).order("created_at",{ascending:false}).limit(1),
   supabase.from("direct_conversations").select("user_a,user_b").eq("user_a",user.id),
   supabase.from("direct_conversations").select("user_a,user_b").eq("user_b",user.id),
   (supabase as any).from("strimmer_location_share_members").select("share_id,user_id,added_by,accepted_at,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(50)
  ]);
  if(ownShares.error)setShareError(ownShares.error.message);
  const ownerShare=(ownShares.data?.[0]||null) as LiveShare|null;
  setActiveShare(ownerShare);
  if(convA.error||convB.error)setShareError(convA.error?.message||convB.error?.message||"Could not load your contacts.");
  const contactIds=[...new Set([...(convA.data||[]).map((row:any)=>row.user_b),...(convB.data||[]).map((row:any)=>row.user_a)])].filter((id:string)=>id!==user.id);
  let contactRows:Member[]=[];
  if(contactIds.length){
   const {data,error:profileError}=await supabase.from("profiles").select("id,username,display_name,avatar_url").in("id",contactIds);
   if(profileError)setShareError(profileError.message);
   contactRows=(data||[]) as Member[];
  }
  setContacts(contactRows);
  if(memberships.error){setShareError(memberships.error.message);setPendingInvites([]);setReceivedShares([]);return}
  const rows=(memberships.data||[]) as ShareInvite[];
  const pending=rows.filter(row=>!row.accepted_at);
  const accepted=rows.filter(row=>Boolean(row.accepted_at));
  const ownerIds=[...new Set([...pending.map(row=>row.added_by),...accepted.map(row=>row.added_by)])];
  const profileMap:Record<string,Member>={};
  if(ownerIds.length){
   const {data}=await supabase.from("profiles").select("id,username,display_name,avatar_url").in("id",ownerIds);
   for(const profile of (data||[]) as Member[])profileMap[profile.id]=profile;
  }
  setPendingInvites(pending.map(row=>({...row,owner:profileMap[row.added_by]})));
  if(accepted.length){
   const {data,error:shareError}=await(supabase as any).from("strimmer_live_location_shares").select("*").in("id",accepted.map(row=>row.share_id)).is("stopped_at",null).gt("expires_at",now);
   if(shareError)setShareError(shareError.message);
   setReceivedShares(((data||[]) as LiveShare[]).map(row=>({...row,owner:profileMap[row.owner_id]})));
  }else setReceivedShares([]);
  if(ownerShare){
   const {data:recipientRows,error:recipientError}=await(supabase as any).from("strimmer_location_share_members").select("user_id").eq("share_id",ownerShare.id);
   if(recipientError)setShareError(recipientError.message);
   const ids=(recipientRows||[]).map((row:any)=>row.user_id);
   if(ids.length){
    const {data}=await supabase.from("profiles").select("id,username,display_name,avatar_url").in("id",ids);
    setActiveRecipients((data||[]) as Member[]);
   }else setActiveRecipients([]);
  }else setActiveRecipients([]);
 },[user.id]);

 useEffect(()=>{
  let active=true;
  async function load(){
   setLoading(true);
   const [loc,prefs]=await Promise.all([
    (supabase as any).from("strimmer_user_locations").select("latitude,longitude,accuracy_m,updated_at").eq("user_id",user.id).maybeSingle(),
    (supabase as any).from("strimmer_location_settings").select("nearby_discovery_enabled").eq("user_id",user.id).maybeSingle()
   ]);
   if(!active)return;
   if(loc.error)setError(loc.error.message);else setSaved(loc.data as SavedLocation|null);
   if(prefs.error)setError(prefs.error.message);else setNearbyEnabled(Boolean((prefs.data as LocationSettings|null)?.nearby_discovery_enabled));
   await loadSharing();
   if(active)setLoading(false);
  }
  void load();return()=>{active=false};
 },[user.id,loadSharing]);

 useEffect(()=>{
  if(!nearbyEnabled||!saved){setNearbyMembers([]);setNearbyError("");return}
  let active=true;
  async function loadNearby(){
   setNearbyLoading(true);setNearbyError("");
   const {data,error:rpcError}=await(supabase as any).rpc("strimmer_nearby_members",{p_radius_km:50,p_limit:40});
   if(!active)return;
   if(rpcError){setNearbyError(rpcError.message);setNearbyMembers([])}
   else setNearbyMembers((data||[]) as NearbyMember[]);
   setNearbyLoading(false);
  }
  void loadNearby();return()=>{active=false};
 },[nearbyEnabled,saved?.updated_at]);

 useEffect(()=>{
  const channel=supabase.channel("strimmer-location-share-"+user.id)
   .on("postgres_changes",{event:"*",schema:"public",table:"strimmer_location_share_members"},()=>{void loadSharing()})
   .on("postgres_changes",{event:"*",schema:"public",table:"strimmer_live_location_shares"},()=>{void loadSharing()})
   .subscribe();
  return()=>{void supabase.removeChannel(channel)};
 },[user.id,loadSharing]);


 const mapBounds=useMemo(()=>{
  if(!saved)return null;
  const points=[{latitude:saved.latitude,longitude:saved.longitude},...nearbyMembers.map(member=>({latitude:member.approximate_latitude,longitude:member.approximate_longitude}))];
  const minLat=Math.min(...points.map(point=>point.latitude)),maxLat=Math.max(...points.map(point=>point.latitude));
  const minLon=Math.min(...points.map(point=>point.longitude)),maxLon=Math.max(...points.map(point=>point.longitude));
  const latPad=Math.max(.025,(maxLat-minLat)*.18),lonPad=Math.max(.025,(maxLon-minLon)*.18);
  return {south:Math.max(-90,minLat-latPad),north:Math.min(90,maxLat+latPad),west:Math.max(-180,minLon-lonPad),east:Math.min(180,maxLon+lonPad)};
 },[saved,nearbyMembers]);
 const mapQuery=useMemo(()=>{
  if(!saved||!mapBounds)return "";
  return new URLSearchParams({bbox:[mapBounds.west,mapBounds.south,mapBounds.east,mapBounds.north].join(","),layer:"mapnik"}).toString();
 },[saved,mapBounds]);
 function markerPosition(latitude:number,longitude:number){
  if(!mapBounds)return {left:"50%",top:"50%"};
  const x=Math.max(4,Math.min(96,((longitude-mapBounds.west)/(mapBounds.east-mapBounds.west))*100));
  const y=Math.max(7,Math.min(93,(1-(latitude-mapBounds.south)/(mapBounds.north-mapBounds.south))*100));
  return {left:x+"%",top:y+"%"};
 }

 function captureLocation(){
  setError("");setMessage("");
  if(!navigator.geolocation){setError("Location is not supported by this browser or device.");return}
  setBusy(true);
  navigator.geolocation.getCurrentPosition(async position=>{
   const next:SavedLocation={latitude:position.coords.latitude,longitude:position.coords.longitude,accuracy_m:Number.isFinite(position.coords.accuracy)?position.coords.accuracy:null,updated_at:new Date().toISOString()};
   const {error:saveError}=await(supabase as any).from("strimmer_user_locations").upsert({user_id:user.id,...next},{onConflict:"user_id"});
   if(saveError)setError(saveError.message);else{setSaved(next);setShowMap(false);setMessage("Your location is saved privately to your Strimmer account.")}
   setBusy(false);
  },geoError=>{
   const reasons:Record<number,string>={1:"Location permission was denied. Allow location access in your device or browser settings, then try again.",2:"Your device could not determine a location. Try moving near a window or enabling device location.",3:"Location lookup timed out. Check your connection and try again."};
   setError(reasons[geoError.code]||geoError.message||"Could not get your location.");setBusy(false);
  },{enableHighAccuracy:true,timeout:20000,maximumAge:0});
 }

 async function updateNearby(next:boolean){
  setError("");setMessage("");setNearbyEnabled(next);
  const {error:saveError}=await(supabase as any).from("strimmer_location_settings").upsert({user_id:user.id,nearby_discovery_enabled:next,updated_at:new Date().toISOString()},{onConflict:"user_id"});
  if(saveError){setNearbyEnabled(!next);setError(saveError.message)}
  else setMessage(next?"Your opt-in preference is saved. Nearby discovery is active when this feature is available.":"Nearby discovery switched off.");
 }

 async function clearLocation(){
  setBusy(true);setError("");setMessage("");
  const {error:deleteError}=await(supabase as any).from("strimmer_user_locations").delete().eq("user_id",user.id);
  if(deleteError)setError(deleteError.message);else{setSaved(null);setShowMap(false);setMessage("Your saved exact location has been deleted from Strimmer.")}
  setBusy(false);
 }

 function toggleRecipient(id:string){
  setSelectedRecipients(current=>current.includes(id)?current.filter(value=>value!==id):current.length>=8?current:[...current,id]);
 }

 async function startLiveShare(){
  if(!selectedRecipients.length){setShareError("Choose at least one person from your existing Strimmer chats.");return}
  if(!navigator.geolocation){setShareError("This device does not support location sharing.");return}
  setShareBusy(true);setShareError("");setShareMessage("");
  navigator.geolocation.getCurrentPosition(async position=>{
   try{
    const {data:shareId,error:createError}=await(supabase as any).rpc("strimmer_start_live_location_share",{
     p_recipient_ids:selectedRecipients,
     p_duration_minutes:Number(shareDuration),
     p_latitude:position.coords.latitude,
     p_longitude:position.coords.longitude,
     p_accuracy_m:Number.isFinite(position.coords.accuracy)?position.coords.accuracy:null
    });
    if(createError)throw createError;
    if(!shareId)throw new Error("Strimmer did not create a live location session.");
    setSelectedRecipients([]);
    await loadSharing();
    setShareMessage("Live location invitations sent. Recipients must accept before they can see your location.");
   }catch(cause){setShareError(cause instanceof Error?cause.message:"Could not start live location sharing.")}
   finally{setShareBusy(false)}
  },geoError=>{
   setShareError(geoError.code===1?"Allow location access to start sharing.":"Your device could not determine your current location.");
   setShareBusy(false);
  },{enableHighAccuracy:true,timeout:20000,maximumAge:0});
 }

 async function stopLiveShare(){
  if(!activeShare)return;
  setShareBusy(true);setShareError("");setShareMessage("");
  const {error:stopError}=await(supabase as any).from("strimmer_live_location_shares").update({stopped_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",activeShare.id).eq("owner_id",user.id);
  if(stopError)setShareError(stopError.message);
  else{setActiveShare(null);setActiveRecipients([]);setShareMessage("Live location sharing has stopped. Recipients can no longer view your location.");}
  setShareBusy(false);
 }

 async function acceptInvite(invite:ShareInvite){
  setShareBusy(true);setShareError("");
  const {error:acceptError}=await(supabase as any).from("strimmer_location_share_members").update({accepted_at:new Date().toISOString()}).eq("share_id",invite.share_id).eq("user_id",user.id).is("accepted_at",null);
  if(acceptError)setShareError(acceptError.message);else await loadSharing();
  setShareBusy(false);
 }
 async function declineInvite(invite:ShareInvite){
  setShareBusy(true);setShareError("");
  const {error:declineError}=await(supabase as any).from("strimmer_location_share_members").delete().eq("share_id",invite.share_id).eq("user_id",user.id);
  if(declineError)setShareError(declineError.message);else await loadSharing();
  setShareBusy(false);
 }
 async function stopViewingShare(share:ReceivedShare){
  setShareBusy(true);setShareError("");
  const {error:removeError}=await(supabase as any).from("strimmer_location_share_members").delete().eq("share_id",share.id).eq("user_id",user.id);
  if(removeError)setShareError(removeError.message);else await loadSharing();
  setShareBusy(false);
 }

 return <main className="location-page">
  {showFullMap&&saved&&<div className="location-fullscreen-map" role="dialog" aria-modal="true" aria-label="Strimmer member map">
   <header className="location-fullscreen-header"><button type="button" className="location-map-back" onClick={()=>setShowFullMap(false)} aria-label="Back to Location"><X size={20}/><span>Back</span></button><div><strong>Strimmer Map</strong><small>{nearbyMembers.length+1} visible profile{nearbyMembers.length===0?"":"s"} · approximate member locations</small></div><button type="button" className="location-map-refresh" onClick={()=>{if(nearbyEnabled&&saved){setNearbyLoading(true);void(supabase as any).rpc("strimmer_nearby_members",{p_radius_km:50,p_limit:40}).then(({data,error:rpcError}:any)=>{if(rpcError)setNearbyError(rpcError.message);else setNearbyMembers((data||[]) as NearbyMember[]);setNearbyLoading(false);});}}} aria-label="Refresh nearby profiles"><RefreshCw size={18}/></button></header>
   <div className="location-fullscreen-canvas"><iframe title="Strimmer map" loading="lazy" referrerPolicy="no-referrer" src={"https://www.openstreetmap.org/export/embed.html?"+mapQuery}/>
    <a className="location-map-pin location-map-pin-self" style={markerPosition(saved.latitude,saved.longitude)} href={"/discover?profile="+encodeURIComponent(user.id)} aria-label="Open your profile"><span className="location-map-pin-avatar">{user.user_metadata?.avatar_url?<img src={String(user.user_metadata.avatar_url)} alt=""/>:<MapPin size={19}/>}</span><b>You</b></a>
    {nearbyMembers.map(member=><a key={member.member_id} className="location-map-pin" style={markerPosition(member.approximate_latitude,member.approximate_longitude)} href={"/discover?profile="+encodeURIComponent(member.member_id)} aria-label={"Open "+(member.display_name||member.username||"member")+" profile"}><span className="location-map-pin-avatar">{member.avatar_url?<img src={member.avatar_url} alt=""/>:(member.display_name||member.username||"S").slice(0,1).toUpperCase()}</span><b>{member.display_name||member.username||"Member"}</b></a>)}
   </div><div className="location-map-legend"><span><i/> You</span><span><i/> Nearby members who opted in</span><small>Member pins are intentionally approximate for privacy. Tap a profile photo or name to open that profile.</small></div>
  </div>}

  <header className="location-hero"><div><p className="eyebrow">STRIMMER LOCATION</p><h1>Your location. Your control.</h1><p>Use location to find your way, save a private position and share live updates only with people you choose.</p></div><span className="location-mark"><MapPin size={27}/></span></header>
  <div className="location-grid">
   <section className="location-panel">
    <h2>My location</h2><p>Strimmer asks for device permission only when you press the button. Your exact coordinates are private and readable only by your account unless you approve a live share.</p>
    <div className="location-actions">
     <button className="location-action primary" type="button" onClick={captureLocation} disabled={busy||loading}><Crosshair size={17}/>{busy?"Getting location…":saved?"Refresh my location":"Use my current location"}</button>
     {saved&&<button className="location-action" type="button" onClick={()=>setShowFullMap(true)}><Navigation size={16}/>Open full-screen map</button>}
     {saved&&<button className="location-action" type="button" onClick={()=>setShowMap(v=>!v)}>{showMap?"Hide preview":"Preview map"}</button>}
     {saved&&<button className="location-action" type="button" onClick={()=>void clearLocation()} disabled={busy}><Trash2 size={16}/>Clear saved location</button>}
    </div>
    {loading&&<div className="location-status"><LoaderCircle size={14}/> Loading your private location settings…</div>}
    {saved&&<div className="location-coordinates">
     <div className="location-coordinate"><small>Latitude</small><strong>{saved.latitude.toFixed(5)}</strong></div>
     <div className="location-coordinate"><small>Longitude</small><strong>{saved.longitude.toFixed(5)}</strong></div>
     <div className="location-coordinate"><small>Device accuracy</small><strong>{saved.accuracy_m===null?"Not provided":"±"+Math.round(saved.accuracy_m)+" m"}</strong></div>
     <div className="location-coordinate"><small>Last saved</small><strong>{new Date(saved.updated_at).toLocaleString()}</strong></div>
    </div>}
    {showMap&&saved&&<div className="location-map"><iframe title="Map preview of your saved location" loading="lazy" referrerPolicy="no-referrer" src={"https://www.openstreetmap.org/export/embed.html?"+mapQuery}/></div>}
    {showMap&&<p className="location-map-note">The map preview is provided by OpenStreetMap. Your coordinates are sent to that map provider only when you choose to preview the map.</p>}
    {message&&<div className="location-status" role="status">{message}</div>}
    {error&&<div className="location-status error" role="alert">{error}</div>}
   </section>
   <div>
    <section className="location-panel">
     <h2>Discovery preference</h2><p>Nearby discovery is opt-in. You can switch this off at any time. Exact coordinates are never shown in Nearby.</p>
     <div className="location-setting-row"><span><strong>Opt in to Nearby</strong><small>Allow other opted-in members to discover your approximate distance. Off by default.</small></span><button type="button" className="location-switch" role="switch" aria-checked={nearbyEnabled} aria-label="Opt in to Nearby discovery" onClick={()=>void updateNearby(!nearbyEnabled)} disabled={loading||busy}/></div>
     <div className="location-privacy-list">
      <div className="location-privacy-item"><ShieldCheck size={17}/><span><b>Private by default.</b> Exact coordinates are never displayed on your public profile.</span></div>
      <div className="location-privacy-item"><EyeOff size={17}/><span><b>No background tracking.</b> Live sharing updates while Strimmer remains open anywhere in the app and location access is active.</span></div>
      <div className="location-privacy-item"><Trash2 size={17}/><span><b>You can erase it.</b> Clear your saved coordinates whenever you want.</span></div>
     </div>
    </section>
    <section className="location-panel location-nearby-panel" style={{marginTop:16}}>
     <div className="location-nearby-heading"><div><h2><Users size={18}/> People nearby</h2><p>Members appear here only when they have opted in and saved a location. Strimmer shows approximate distance, never their coordinates.</p></div><button className="location-action" type="button" onClick={()=>{setNearbyError("");setNearbyMembers([]);if(nearbyEnabled&&saved){void(supabase as any).rpc("strimmer_nearby_members",{p_radius_km:50,p_limit:40}).then(({data,error:rpcError}:any)=>{if(rpcError)setNearbyError(rpcError.message);else setNearbyMembers((data||[]) as NearbyMember[])});}}} disabled={!nearbyEnabled||!saved||nearbyLoading}><RefreshCw size={15}/> Refresh</button></div>
     {!nearbyEnabled?<p className="location-nearby-empty">Turn on Nearby discovery above to see members who have also opted in.</p>:!saved?<p className="location-nearby-empty">Save your current location first. Your coordinates remain private.</p>:nearbyLoading?<p className="location-nearby-empty"><LoaderCircle size={15}/> Finding opted-in members within 50 km…</p>:nearbyError?<p className="location-nearby-empty location-nearby-error">{nearbyError}</p>:nearbyMembers.length===0?<p className="location-nearby-empty">No opted-in members found within 50 km yet. Check back as more people join Nearby.</p>:
      <div className="location-nearby-list">{nearbyMembers.map(member=><a className="location-nearby-person" key={member.member_id} href={"/discover?profile="+encodeURIComponent(member.member_id)}>
       <span className="location-nearby-avatar">{member.avatar_url?<img src={member.avatar_url} alt=""/>:(member.display_name||member.username||"S").slice(0,1).toUpperCase()}</span>
       <span className="location-nearby-copy"><strong>{member.display_name||member.username||"Strimmer member"}</strong><small>@{member.username||"member"}</small></span>
       <span className="location-nearby-distance">~{member.approximate_distance_km} km</span>
      </a>)}</div>}
    </section>
    <section className="location-panel location-sharing-panel" style={{marginTop:16}}>
     <div className="location-nearby-heading"><div><h2><Share2 size={18}/> Live location sharing</h2><p>Share your moving location with people you already chat with. They must accept the invitation before seeing your live position.</p></div></div>
     {activeShare?
      <div className="location-active-share">
       <div className="location-share-live"><span className="location-live-dot"/> Sharing is active <span className="location-share-count">{activeRecipients.length} recipient{activeRecipients.length===1?"":"s"}</span></div>
       <p>Expires {new Date(activeShare.expires_at).toLocaleString()}. Your location updates while Strimmer is open anywhere in the app and device location is enabled.</p>
       <div className="location-share-recipients">{activeRecipients.map(person=><span className="location-share-chip" key={person.id}>{person.display_name||person.username||"Member"}</span>)}</div>
       <button className="location-action danger" type="button" onClick={()=>void stopLiveShare()} disabled={shareBusy}><StopCircle size={16}/> Stop sharing now</button>
      </div>
      :<div className="location-share-create">
       <div className="location-setting-row"><span><strong>Sharing duration</strong><small>Sharing automatically expires after this period.</small></span><select value={shareDuration} onChange={event=>setShareDuration(event.target.value)} className="location-duration-select">{DURATION_OPTIONS.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
       <div className="location-share-contact-heading"><strong>Choose people from your chats</strong><small>Up to 8 recipients. Only existing direct conversations are listed.</small></div>
       {contacts.length===0?<p className="location-nearby-empty">Start a Strimmer chat with someone first. Your contacts will appear here.</p>:
        <div className="location-share-contact-list">{contacts.map(person=><button key={person.id} type="button" className={"location-share-contact"+(selectedRecipients.includes(person.id)?" selected":"")} onClick={()=>toggleRecipient(person.id)} disabled={shareBusy}>
         <span className="location-share-avatar">{person.avatar_url?<img src={person.avatar_url} alt=""/>:(person.display_name||person.username||"S").slice(0,1).toUpperCase()}</span>
         <span className="location-share-contact-copy"><strong>{person.display_name||person.username||"Strimmer member"}</strong><small>@{person.username||"member"}</small></span>
         <span className="location-share-check">{selectedRecipients.includes(person.id)?<Check size={16}/>:null}</span>
        </button>)}</div>}
       <button className="location-action primary" type="button" onClick={()=>void startLiveShare()} disabled={shareBusy||selectedRecipients.length===0}><Share2 size={16}/>{shareBusy?"Starting…":"Share my live location"}</button>
      </div>}
     {pendingInvites.length>0&&<div className="location-invites"><h3>Location requests</h3>{pendingInvites.map(invite=><div className="location-invite-row" key={invite.share_id}>
      <span className="location-share-avatar">{invite.owner?.avatar_url?<img src={invite.owner.avatar_url} alt=""/>:(invite.owner?.display_name||invite.owner?.username||"S").slice(0,1).toUpperCase()}</span>
      <span className="location-share-contact-copy"><strong>{invite.owner?.display_name||invite.owner?.username||"A Strimmer member"}</strong><small>Wants to share their live location with you.</small></span>
      <button className="location-invite-accept" type="button" onClick={()=>void acceptInvite(invite)} disabled={shareBusy} aria-label="Accept location request"><Check size={16}/></button>
      <button className="location-invite-decline" type="button" onClick={()=>void declineInvite(invite)} disabled={shareBusy} aria-label="Decline location request"><X size={16}/></button>
     </div>)}</div>}
     {receivedShares.length>0&&<div className="location-invites"><h3>Live locations shared with you</h3>{receivedShares.map(share=><div className="location-invite-row" key={share.id}>
      <span className="location-share-avatar">{share.owner?.avatar_url?<img src={share.owner.avatar_url} alt=""/>:(share.owner?.display_name||share.owner?.username||"S").slice(0,1).toUpperCase()}</span>
      <span className="location-share-contact-copy"><strong>{share.owner?.display_name||share.owner?.username||"Strimmer member"}</strong><small>Live until {new Date(share.expires_at).toLocaleTimeString()}</small></span>
      <a className="location-invite-map" href={"https://www.google.com/maps?q="+share.latitude+","+share.longitude} target="_blank" rel="noreferrer" aria-label="Open shared live location in map"><ExternalLink size={16}/></a>
      <button className="location-invite-decline" type="button" onClick={()=>void stopViewingShare(share)} disabled={shareBusy} aria-label="Stop viewing shared location"><X size={16}/></button>
     </div>)}</div>}
     {shareMessage&&<div className="location-status" role="status">{shareMessage}</div>}
     {shareError&&<div className="location-status error" role="alert">{shareError}</div>}
    </section>
    <section className="location-panel" style={{marginTop:16}}><h2>Privacy controls</h2><div className="location-privacy-list">
     <div className="location-privacy-item"><span><b>Selected people only.</b> Invitations can only be sent to people with an existing Strimmer direct chat.</span></div>
     <div className="location-privacy-item"><span><b>Approval required.</b> Recipients must accept before any exact live coordinates are visible.</span></div>
     <div className="location-privacy-item"><span><b>Stop at any time.</b> Stop sharing or remove yourself from a shared location immediately.</span></div>
     <div className="location-privacy-item"><span><b>Automatic expiry.</b> Every session ends after 15 minutes, 1 hour or 8 hours.</span></div>
    </div></section>
   </div>
  </div>
 </main>;
}
