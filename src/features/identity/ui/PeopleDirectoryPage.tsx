import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Share2, Search, Crosshair, MoreVertical, Radar, Users, X, MessageCircle } from "lucide-react";
import { DiscoverMap, type MapMember } from "./DiscoverMap";
import { supabase } from "../../../core/lib/supabase";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../application/AuthProvider";
import { getPublicProfile, searchPublicProfiles, setProfileFollow } from "../data/public-profile-service";
import type { PublicProfileData, PublicProfileSummary } from "../domain/public-profile";
import { AccountCategoryBadge } from "./AccountCategoryBadge";
import { MemberQrCard } from "./MemberQrCard";

interface PeopleDirectoryPageProps {
  onBack(): void;
  mode?: "map" | "members";
}

interface DirectoryMember extends PublicProfileSummary {
  isFollowing: boolean;
  badges: string[];
}

export function PeopleDirectoryPage({ onBack, mode = "map" }: PeopleDirectoryPageProps) {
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const isDark = ["dark-gold", "midnight"].includes(document.documentElement.dataset.strimmerTheme ?? "");
  const mapNeedle = search.trim().toLowerCase();
  const pinned: MapMember[] = nearby
    .filter((item) => item.approximate_latitude && item.approximate_longitude)
    .filter((item) => !mapNeedle || (item.display_name || item.username || "").toLowerCase().includes(mapNeedle))
    .map((item) => ({ id: item.member_id, name: item.display_name || item.username || "Member", avatarUrl: item.avatar_url, latitude: item.approximate_latitude, longitude: item.approximate_longitude }));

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
      if (loc.data) {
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
        {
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
        ← {selectedId ? (mode === "members" ? "Back to Members" : "Back to Discover Map") : "Back to Strimmer"}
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
      ) : mode === "members" ? (
        <section className="members-directory-page">
          <header className="members-directory-heading"><div><p className="eyebrow">STRIMMER COMMUNITY</p><h1>Members</h1><p>Find people, creators and communities across Strimmer.</p></div><span className="members-total"><Users size={17}/>{members.length}</span></header>
          <label className="members-directory-search"><Search size={19}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search members by name or username" aria-label="Search Strimmer members" maxLength={60}/></label>
          {error && <p className="discover-map-error" role="alert">{error}</p>}
          {loading ? <p className="identity-muted">Loading members…</p> : members.length ? <div className="members-directory-grid">{members.map(member => {
            const name = member.display_name || member.username || "Member";
            return <article className="members-directory-card" key={member.id}>
              <button type="button" className="members-directory-avatar" onClick={()=>void openProfile(member.id)} aria-label={"Open " + name}><span>{name.slice(0,1).toUpperCase()}</span>{member.avatar_url && <img src={member.avatar_url} alt="" onError={event=>event.currentTarget.remove()}/>}</button>
              <div className="members-directory-info"><strong>{name}</strong><small>@{member.username || "member"}</small><div className="public-profile-badges">{member.badges.map(badge=><AccountCategoryBadge key={badge} label={badge} compact/>)}</div></div>
              <div className="members-directory-actions"><button type="button" onClick={()=>void openProfile(member.id)}>View profile</button>{user && user.id!==member.id && <button type="button" aria-label={"Message " + name} onClick={()=>window.location.assign("/messages?to="+member.id)}><MessageCircle size={18}/></button>}</div>
            </article>;
          })}</div> : <p className="identity-muted">No members match your search.</p>}
        </section>
      ) : (
        <section className="discover-map-screen">
          <DiscoverMap center={mapLocation} members={pinned} dark={isDark} onSelect={(id) => void openProfile(id)} />

          <label className="discover-map-search dm-search"><Search size={20} aria-hidden="true"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search" aria-label="Search people" maxLength={60}/></label>

          <button className="dm-menu" type="button" onClick={() => setMenuOpen((value) => !value)} aria-expanded={menuOpen} aria-label="Map tools"><MoreVertical size={26} aria-hidden="true"/></button>

          {menuOpen && <div className="dm-tools" role="menu" aria-label="Map tools">
            <button type="button" role="menuitem" className={nearbyEnabled ? "is-on" : ""} onClick={() => { setMenuOpen(false); void toggleNearby(); }}><Radar size={20} aria-hidden="true"/>{nearbyEnabled ? "Nearby on" : "Nearby off"}</button>
            <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); void locateOnMap(); }} disabled={mapBusy}><Crosshair size={20} aria-hidden="true"/>Locate me</button>
            <button type="button" role="menuitem" className={showPeople ? "is-on" : ""} onClick={() => setShowPeople((value) => !value)}><Users size={20} aria-hidden="true"/>People</button>
            <button type="button" role="menuitem" onClick={() => setMenuOpen(false)}><X size={20} aria-hidden="true"/>Close</button>
          </div>}

          {showPeople && <section className="dm-sheet" aria-label="Nearby people">
            <header className="dm-sheet-head"><strong>{nearby.length ? "Nearby friends" : "People"}</strong>{nearby.length > 0 && <small>{nearby.length} active nearby</small>}</header>
            <div className="dm-cards">
              {(nearby.length ? nearby.map((item) => ({ id: item.member_id, name: item.display_name || item.username || "Member", avatarUrl: item.avatar_url, distance: item.approximate_distance_km })) : members.map((member) => ({ id: member.id, name: member.display_name || member.username || "Member", avatarUrl: member.avatar_url, distance: null as number | null }))).map((item) => (
                <article key={item.id} className="dm-card">
                  <button type="button" className="dm-card-face" onClick={() => void openProfile(item.id)} aria-label={"Open " + item.name}>
                    <span className="dm-initial">{item.name.slice(0, 1).toUpperCase()}</span>{item.avatarUrl && <img src={item.avatarUrl} alt="" onError={(event) => event.currentTarget.remove()}/>}
                  </button>
                  <strong>{item.name}</strong>
                  {item.distance != null && <small>{item.distance.toFixed(1)} km away</small>}
                  <button type="button" className="dm-msg" aria-label={"Message " + item.name} onClick={() => user ? window.location.assign("/messages?to=" + item.id) : setError("Sign in to message members.")}><MessageCircle size={18} aria-hidden="true"/></button>
                </article>
              ))}
            </div>
          </section>}
          {error && <p className="discover-map-error" role="alert">{error}</p>}
        </section>
      )}
    </main>
  );
}
