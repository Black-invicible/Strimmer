import { useCallback, useEffect, useState } from "react";
import { Share2 } from "lucide-react";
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
    const timer = window.setTimeout(() => { void loadMembers(); }, search.trim().length > 0 ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [loadMembers, search]);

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
        <>
          <header className="people-page-heading">
            <p className="eyebrow">Find your people</p>
            <h1>Discover members.</h1>
            <p>Meet creators, artists, businesses, learners and communities across Strimmer.</p>
          </header>
          <label className="people-search-field">
            <span>Search by name or username</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search Strimmer members…" maxLength={60} />
          </label>
          {error && <p className="auth-feedback error" role="alert">{error}</p>}
          {loading ? <p className="identity-muted">Finding members…</p> : members.length ? (
            <div className="people-directory-grid">{members.map((member) => (
              <article className="people-directory-card" key={member.id}>
                <button className="people-member-main" type="button" onClick={() => void openProfile(member.id)}>
                  <span className="people-member-avatar">{member.avatar_url ? <img src={member.avatar_url} alt="" /> : (member.display_name || member.username || "S").slice(0, 1).toUpperCase()}</span>
                  <span className="people-member-copy"><strong>{member.display_name || member.username || "Strimmer member"}</strong><small>@{member.username || "member"}</small></span>
                </button>
                <p>{member.bio || "A member of the Strimmer community."}</p>
                <div className="people-member-badges">{member.badges.slice(0, 3).map((badge) => <AccountCategoryBadge key={badge} label={badge} compact />)}</div>
                <button className="button button-outline people-view-button" type="button" onClick={() => void openProfile(member.id)}>View profile</button>
              </article>
            ))}</div>
          ) : <p className="identity-muted">{search.trim().length > 0 && search.trim().length < 2 ? "Enter at least two characters to search." : "No members found."}</p>}
          {error && <button className="button button-outline" type="button" onClick={() => void loadMembers()}>Try again</button>}
        </>
      )}
    </main>
  );
}
