import { useCallback, useEffect, useState } from "react";
import { Share2, Search, SlidersHorizontal, Crosshair, Layers3, MapPin, MessageCircle, LocateFixed, Users } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../application/AuthProvider";
import { getPublicProfile, searchPublicProfiles, setProfileFollow } from "../data/public-profile-service";
import type { PublicProfileData, PublicProfileSummary } from "../domain/public-profile";
import { AccountCategoryBadge } from "./AccountCategoryBadge";
import { MemberQrCard } from "./MemberQrCard";

interface PeopleDirectoryPageProps {
  onBack(): void;
}

interface DirectoryMember extends PublicProfileSummary {
  isFollowing: boolean;
  badges: string[];
}

export function PeopleDirectoryPage({ onBack }: PeopleDirectoryPageProps) {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [members, setMembers] = useState<DirectoryMember[]>([]);
  const [selected, setSelected] = useState<PublicProfileData | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyFollow, setBusyFollow] = useState(false);
  const [error, setError] = useState("");
  const [shareNotice, setShareNotice] = useState("");
  const [mapLocation, setMapLocation] = useState<{latitude:number;longitude:number}|null>(null);
  const [nearby, setNearby] = useState<Array<{member_id:string;display_name:string|null;username:string|null;avatar_url:string|null;approximate_distance_km:number;approximate_latitude:number;approximate_longitude:number}>>([]);
  const [nearbyEnabled, setNearbyEnabled] = useState(false);
  const [mapBusy, setMapBusy] = useState(false);
  const [showPeople, setShowPeople] = useState(true);
  const [mapLayer, setMapLayer] = useState<"mapnik"|"cyclemap">("mapnik");

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await searchPublicProfiles(search);
      setMembers(result.profiles.map((profile) => ({
        ...profile,
        isFollowing: result.followedIds.has(profile.id),
        badges: result.badgesByUser.get(profile.id) ?? [],
      })));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load Strimmer members.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void (async () => {
      const [loc,prefs,address] = await Promise.all([
        (supabase as any).from("strimmer_user_locations").select("latitude,longitude").eq("user_id",user.id).maybeSingle(),
        (supabase as any).from("strimmer_location_settings").select("nearby_discovery_enabled").eq("user_id",user.id).maybeSingle(),
        (supabase as any).from("strimmer_member_addresses").select("latitude,longitude").eq("user_id",user.id).maybeSingle()
      ]);
      if (!active) return;
      if (loc.data) setMapLocation({latitude:Number(loc.data.latitude),longitude:Number(loc.data.longitude)});
      else if (address.data) setMapLocation({latitude:Number(address.data.latitude),longitude:Number(address.data.longitude)});
      const enabled = Boolean(prefs.data?.nearby_discovery_enabled);
      setNearbyEnabled(enabled);
      if (enabled && loc.data) {
        const {data} = await (supabase as any).rpc("strimmer_nearby_members",{p_radius_km:50,p_limit:40});
        if (active) setNearby((data || []) as typeof nearby);
      }
    })();
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadMembers(); }, search.trim().length > 0 ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [loadMembers, search]);

  async function locateOnMap() {
    if (!user) { setError("Sign in to use nearby discovery."); return; }
    if (!navigator.geolocation) { setError("Location is not supported on this device."); return; }
    setMapBusy(true); setError("");
    navigator.geolocation.getCurrentPosition(async position => {
      const point = {latitude:position.coords.latitude,longitude:position.coords.longitude};
      const {error:saveError} = await (supabase as any).from("strimmer_user_locations").upsert({user_id:user.id,...point,accuracy_m:position.coords.accuracy,updated_at:new Date().toISOString()},{onConflict:"user_id"});
      if (saveError) setError(saveError.message);
      else {
        setMapLocation(point);
        if (nearbyEnabled) {
          const {data,error:nearbyError} = await (supabase as any).rpc("strimmer_nearby_members",{p_radius_km:50,p_limit:40});
          if (nearbyError) setError(nearbyError.message); else setNearby((data || []) as typeof nearby);
        }
      }
      setMapBusy(false);
    }, cause => { setError(cause.message || "Could not access your location."); setMapBusy(false); }, {enableHighAccuracy:true,timeout:15000,maximumAge:30000});
  }

  async function toggleNearby() {
    if (!user) { setError("Sign in to enable Nearby."); return; }
    const next = !nearbyEnabled;
    const {error:saveError} = await (supabase as any).from("strimmer_location_settings").upsert({user_id:user.id,nearby_discovery_enabled:next,updated_at:new Date().toISOString()},{onConflict:"user_id"});
    if (saveError) { setError(saveError.message); return; }
    setNearbyEnabled(next);
    if (!next) setNearby([]);
    else if (mapLocation) {
      const {data,error:nearbyError} = await (supabase as any).rpc("strimmer_nearby_members",{p_radius_km:50,p_limit:40});
      if (nearbyError) setError(nearbyError.message); else setNearby((data || []) as typeof nearby);
    }
  }

  async function openProfile(memberId: string) {
    setSearchParams({ profile: memberId });
    setSelectedId(memberId);
    setSelected(null);
    try {
      const data = await getPublicProfile(memberId, user?.id ?? null);
      setSelected(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open this profile.");
    }
  }

  useEffect(() => {
    const profileId = searchParams.get("profile");
    if (!profileId) return;
    setSelectedId(profileId);
    setSelected(null);
    void getPublicProfile(profileId, user?.id ?? null).then(setSelected).catch((cause) => {
      setError(cause instanceof Error ? cause.message : "Could not open this profile.");
    });
  }, [searchParams, user?.id]);

  async function toggleFollow() {
    if (!user || !selected?.profile || busyFollow) return;
    setBusyFollow(true);
    setError("");
    try {
      await setProfileFollow(user.id, selected.profile.id, !selected.isFollowing);
      setSelected((current) => current ? {
        ...current,
        isFollowing: !current.isFollowing,
        followers: Math.max(0, current.followers + (current.isFollowing ? -1 : 1)),
      } : current);
      await loadMembers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update follow status.");
    } finally {
      setBusyFollow(false);
    }
  }

  return (
    <main className="people-page">
      <button className="text-button" type="button" onClick={selectedId ? () => { setSelectedId(null); setSelected(null); setError(""); setSearchParams({}, { replace: true }); } : onBack}>
        ← {selectedId ? "Back to members" : "Back to Strimmer"}
      </button>

      {selectedId ? (
        <section className="public-profile-view">
          {!selected ? <p className="identity-muted">Loading member profile…</p> : !selected.profile ? <p className="identity-muted">This profile is unavailable.</p> : (
            <>
              <header className="public-profile-header">
                <div className="public-profile-avatar">
                  {selected.profile.avatar_url ? <img src={selected.profile.avatar_url} alt="" /> : <span>{(selected.profile.display_name || selected.profile.username || "S").slice(0, 1).toUpperCase()}</span>}
                </div>
                <div className="public-profile-heading">
                  <p className="eyebrow">STRIMMER MEMBER</p>
                  <h1>{selected.profile.display_name || selected.profile.username || "Member"}</h1>
                  <p>@{selected.profile.username || "member"}</p>
                  <div className="public-profile-badges">{selected.badges.map((badge) => <AccountCategoryBadge key={badge} label={badge} compact />)}</div>
                </div>
              </header>
              <p className="public-profile-bio">{selected.profile.bio || "This member has not added a bio yet."}</p>
              <div className="public-profile-meta"><span>Member since {new Date(selected.profile.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span><button className="public-profile-share" type="button" onClick={() => {
                const url = `${window.location.origin}/discover?profile=${encodeURIComponent(selected.profile!.id)}`;
                const share = async () => {
                  if (navigator.share) {
                    try { await navigator.share({ title: `${selected.profile!.display_name} on Strimmer`, text: "View this Strimmer profile.", url }); setShareNotice("Profile shared."); }
                    catch (cause) { if (cause instanceof Error && cause.name !== "AbortError") setShareNotice("Could not open the share menu."); }
                  } else {
                    try { await navigator.clipboard.writeText(url); setShareNotice("Profile link copied."); }
                    catch { setShareNotice("Your browser could not copy the profile link."); }
                  }
                };
                void share();
              }}><Share2 size={15} /> Share profile</button></div>
              {shareNotice && <p className="public-profile-share-notice" role="status">{shareNotice}</p>}
              <MemberQrCard value={`${window.location.origin}/discover?profile=${encodeURIComponent(selected.profile.id)}`} title="Member QR code" description="Scan to open this member's public Strimmer profile." fileName={`strimmer-${selected.profile.username || "member"}-qr.png`} />
              <div className="public-profile-stats">
                <div><strong>{selected.followers}</strong><span>Followers</span></div>
                <div><strong>{selected.following}</strong><span>Following</span></div>
                <div><strong>{selected.creations.length}</strong><span>Creations</span></div>
              </div>
              {user && user.id !== selected.profile.id && (
                <button className={selected.isFollowing ? "button button-outline" : "button button-gold"} type="button" onClick={() => void toggleFollow()} disabled={busyFollow}>
                  {busyFollow ? "Please wait…" : selected.isFollowing ? "Following · Unfollow" : "＋ Follow"}
                </button>
              )}
              {user && user.id !== selected.profile.id && (
                <button className="button button-outline" type="button" onClick={() => window.location.assign(`/messages?to=${selected.profile!.id}`)}>
                  Message
                </button>
              )}
              <section className="public-profile-section">
                <h2>Published creations</h2>
                {selected.creations.length ? <div className="public-creation-grid">{selected.creations.map((creation) => (
                  <article className="public-creation-card" key={creation.id}>
                    <span>{creation.category}</span><h3>{creation.title}</h3><p>{creation.description}</p>
                    <strong>{creation.price === 0 ? "Free" : `₦${creation.price.toLocaleString("en-NG")}`}</strong>
                  </article>
                ))}</div> : <p className="identity-muted">No approved public creations yet.</p>}
              </section>
              <section className="public-profile-section">
                <h2>Recent public posts</h2>
                {selected.posts.length ? <div className="public-post-list">{selected.posts.map((post) => (
                  <article className="public-post-card" key={post.id}><p>{post.body || "Shared a creation on Strimmer."}</p><time>{new Date(post.created_at).toLocaleDateString()}</time></article>
                ))}</div> : <p className="identity-muted">No public posts yet.</p>}
              </section>
            </>
          )}
        </section>
      ) : (
        <section className="discover-map-screen">
          <iframe className="discover-map-tiles" title="Discover map" src={"https://www.openstreetmap.org/export/embed.html?bbox="+encodeURIComponent(((mapLocation?.longitude||0)-.12)+","+((mapLocation?.latitude||0)-.12)+","+((mapLocation?.longitude||0)+.12)+","+((mapLocation?.latitude||0)+.12))+"&layer="+mapLayer} loading="lazy"/>
          <div className="discover-map-wash"/>
          <header className="discover-map-top">
            <label className="discover-map-search"><Search size={22}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search people or places" maxLength={60}/><button type="button" onClick={()=>setShowPeople(value=>!value)} aria-label="Show people list"><Users size={20}/></button></label>
            <button className="discover-map-round" type="button" onClick={()=>void toggleNearby()} title={nearbyEnabled?"Turn off Nearby":"Turn on Nearby"}><SlidersHorizontal size={21}/></button>
          </header>
          <div className="discover-map-tools">
            <button type="button" onClick={()=>void locateOnMap()} disabled={mapBusy} aria-label="Locate me" title="Locate me">{mapBusy?<span className="discover-map-spinner"/>:<Crosshair size={21}/>}</button>
            <button type="button" onClick={()=>setMapLayer(value=>value==="mapnik"?"cyclemap":"mapnik")} aria-label="Change map layer" title="Change map layer"><Layers3 size={21}/></button>
          </div>
          {nearbyEnabled && nearby.map(member=><button key={member.member_id} className="discover-map-pin" style={{left:(50+(member.approximate_longitude-(mapLocation?.longitude||0))*350)+"%",top:(50-(member.approximate_latitude-(mapLocation?.latitude||0))*350)+"%"}} onClick={()=>void openProfile(member.member_id)} type="button" aria-label={"Open "+(member.display_name||member.username||"member")}><span>{member.avatar_url?<img src={member.avatar_url} alt=""/>:(member.display_name||member.username||"S").slice(0,1).toUpperCase()}</span></button>)}
          {mapLocation&&<div className="discover-map-me"><LocateFixed size={19}/></div>}
          <button className="discover-map-add" type="button" onClick={()=>void locateOnMap()} aria-label="Update my location"><MapPin size={21}/></button>
          <section className={"discover-people-sheet"+(showPeople?"":" is-collapsed")}>
            <div className="discover-sheet-handle" onClick={()=>setShowPeople(value=>!value)}><span/></div>
            <div className="discover-sheet-heading"><div><strong>Discover people</strong><small><i/> {nearbyEnabled?nearby.length+" active nearby":"Explore Strimmer members"}</small></div><button type="button" onClick={()=>setShowPeople(value=>!value)}>{showPeople?"Hide":"See all"} <span>›</span></button></div>
            {error&&<p className="discover-map-error" role="alert">{error}</p>}
            {showPeople&&<div className="discover-people-strip">{loading?<p>Finding people…</p>:members.length?members.map(member=><article key={member.id} className="discover-person-card"><button className="discover-person-avatar" type="button" onClick={()=>void openProfile(member.id)}>{member.avatar_url?<img src={member.avatar_url} alt=""/>:(member.display_name||member.username||"S").slice(0,1).toUpperCase()}</button><strong>{member.display_name||member.username||"Member"}</strong><small>@{member.username||"member"}</small><button className="discover-person-message" type="button" onClick={()=>user?window.location.assign("/messages?to="+member.id):setError("Sign in to message members.")}><MessageCircle size={14}/> Message</button></article>):<p className="discover-map-empty">No members found. Try another search.</p>}</div>}
            <div className="discover-map-privacy">{nearbyEnabled?"Nearby is opt-in. Map pins show approximate positions only.":"Turn on Nearby to see opted-in members on the map."}</div>
          </section>
        </section>>
      )}
    </main>
  );
}
