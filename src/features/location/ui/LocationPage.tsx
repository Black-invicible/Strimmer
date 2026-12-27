import { useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Crosshair, MapPin, ShieldCheck, EyeOff, Trash2, LoaderCircle, Navigation, Users, RefreshCw } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";

type SavedLocation={latitude:number;longitude:number;accuracy_m:number|null;updated_at:string};
type LocationSettings={nearby_discovery_enabled:boolean};
type NearbyMember={member_id:string;username:string|null;display_name:string|null;avatar_url:string|null;approximate_distance_km:number};

export function LocationPage({user}:{user:User}){
 const [saved,setSaved]=useState<SavedLocation|null>(null);
 const [nearbyEnabled,setNearbyEnabled]=useState(false);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [showMap,setShowMap]=useState(false);
 const [nearbyMembers,setNearbyMembers]=useState<NearbyMember[]>([]);
 const [nearbyLoading,setNearbyLoading]=useState(false);
 const [nearbyError,setNearbyError]=useState("");
 const [message,setMessage]=useState("");
 const [error,setError]=useState("");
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
   setLoading(false);
  }
  void load();return()=>{active=false};
 },[user.id]);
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
  void loadNearby();
  return()=>{active=false};
 },[nearbyEnabled,saved?.updated_at]);
 const mapQuery=useMemo(()=>{
  if(!saved)return "";
  const d=.012,w=Math.max(-180,saved.longitude-d),e=Math.min(180,saved.longitude+d),s=Math.max(-90,saved.latitude-d),n=Math.min(90,saved.latitude+d);
  return new URLSearchParams({bbox:[w,s,e,n].join(","),layer:"mapnik",marker:saved.latitude+","+saved.longitude}).toString();
 },[saved]);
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
  else setMessage(next?"Your opt-in preference is saved. Nearby discovery will become active when that rollout is enabled.":"Nearby discovery preference switched off.");
 }
 async function clearLocation(){
  setBusy(true);setError("");setMessage("");
  const {error:deleteError}=await(supabase as any).from("strimmer_user_locations").delete().eq("user_id",user.id);
  if(deleteError)setError(deleteError.message);else{setSaved(null);setShowMap(false);setMessage("Your saved exact location has been deleted from Strimmer.")}
  setBusy(false);
 }
 return <main className="location-page">
  <header className="location-hero"><div><p className="eyebrow">STRIMMER LOCATION</p><h1>Your location. Your control.</h1><p>Use location to find your way, save a private position and prepare to share it only with people you choose.</p></div><span className="location-mark"><MapPin size={27}/></span></header>
  <div className="location-grid">
   <section className="location-panel">
    <h2>My location</h2><p>Strimmer asks for device permission only when you press the button. Your exact coordinates are private and readable only by your account in this first release.</p>
    <div className="location-actions">
     <button className="location-action primary" type="button" onClick={captureLocation} disabled={busy||loading}><Crosshair size={17}/>{busy?"Getting location…":saved?"Refresh my location":"Use my current location"}</button>
     {saved&&<button className="location-action" type="button" onClick={()=>setShowMap(v=>!v)}><Navigation size={16}/>{showMap?"Hide map":"Preview on map"}</button>}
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
     <h2>Discovery preference</h2><p>Nearby discovery is opt-in. You can save your choice now; your profile will not appear in Nearby until that feature is activated.</p>
     <div className="location-setting-row"><span><strong>Opt in to Nearby</strong><small>Allow Strimmer to include you when Nearby discovery launches. Off by default.</small></span><button type="button" className="location-switch" role="switch" aria-checked={nearbyEnabled} aria-label="Opt in to Nearby discovery" onClick={()=>void updateNearby(!nearbyEnabled)} disabled={loading||busy}/></div>
     <div className="location-privacy-list">
      <div className="location-privacy-item"><ShieldCheck size={17}/><span><b>Private by default.</b> Exact coordinates are never displayed on your public profile.</span></div>
      <div className="location-privacy-item"><EyeOff size={17}/><span><b>No background tracking.</b> This release reads location only after you press the button.</span></div>
      <div className="location-privacy-item"><Trash2 size={17}/><span><b>You can erase it.</b> Clear your saved coordinates whenever you want.</span></div>
     </div>
    </section>
    <section className="location-panel location-nearby-panel" style={{marginTop:16}}>
     <div className="location-nearby-heading"><div><h2><Users size={18}/> People nearby</h2><p>Members appear here only when they have opted in and saved a location. Strimmer shows approximate distance, never their coordinates.</p></div><button className="location-action" type="button" onClick={()=>{setNearbyError("");setNearbyMembers([]);if(nearbyEnabled&&saved){void (supabase as any).rpc("strimmer_nearby_members",{p_radius_km:50,p_limit:40}).then(({data,error:rpcError}:any)=>{if(rpcError)setNearbyError(rpcError.message);else setNearbyMembers((data||[]) as NearbyMember[])});}}} disabled={!nearbyEnabled||!saved||nearbyLoading}><RefreshCw size={15}/> Refresh</button></div>
     {!nearbyEnabled?<p className="location-nearby-empty">Turn on Nearby discovery above to see members who have also opted in.</p>:!saved?<p className="location-nearby-empty">Save your current location first. Your coordinates remain private.</p>:nearbyLoading?<p className="location-nearby-empty"><LoaderCircle size={15}/> Finding opted-in members within 50 km…</p>:nearbyError?<p className="location-nearby-empty location-nearby-error">{nearbyError}</p>:nearbyMembers.length===0?<p className="location-nearby-empty">No opted-in members found within 50 km yet. Check back as more people join Nearby.</p>:
      <div className="location-nearby-list">{nearbyMembers.map(member=><a className="location-nearby-person" key={member.member_id} href={"/discover?profile="+encodeURIComponent(member.member_id)}>
       <span className="location-nearby-avatar">{member.avatar_url?<img src={member.avatar_url} alt=""/>:(member.display_name||member.username||"S").slice(0,1).toUpperCase()}</span>
       <span className="location-nearby-copy"><strong>{member.display_name||member.username||"Strimmer member"}</strong><small>@{member.username||"member"}</small></span>
       <span className="location-nearby-distance">~{member.approximate_distance_km} km</span>
      </a>)}</div>}
    </section>
    <section className="location-panel" style={{marginTop:16}}><h2>Next upgrades</h2><p>Private live sharing and location tags across Feed, Shorts, Stories, Status, Live and Marketplace are the next stages.</p>
     <div className="location-privacy-list">
      <div className="location-privacy-item"><span><b>01 · Foundation</b> — permission, private location storage and privacy settings.</span></div>
      <div className="location-privacy-item"><span><b>02 · Nearby</b> — opted-in members and nearby places with approximate distances.</span></div>
      <div className="location-privacy-item"><span><b>03 · Live sharing</b> — selected contacts, expiry timers and an instant stop control.</span></div>
      <div className="location-privacy-item"><span><b>04 · Location tags</b> — feed, Shorts, Stories, Status, Live and Marketplace.</span></div>
     </div>
    </section>
   </div>
  </div>
 </main>;
}
