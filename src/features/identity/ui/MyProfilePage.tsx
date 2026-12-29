import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BadgeCheck, BookOpen, Gift, Music, Play, Settings, Share2, Video, Grid3X3 } from "lucide-react";
import { useAuth } from "../application/AuthProvider";
import { getPublicProfile } from "../data/public-profile-service";
import "../../../shared/ui/gold-black.css";
import "./my-profile.css";

type PublicData = Awaited<ReturnType<typeof getPublicProfile>>;
type Tab = "posts" | "videos" | "music" | "ebooks" | "gifts";

const TABS: { id: Tab; label: string; icon: typeof Video }[] = [
  { id: "posts", label: "Posts", icon: Grid3X3 },
  { id: "videos", label: "Videos", icon: Video },
  { id: "music", label: "Music", icon: Music },
  { id: "ebooks", label: "Ebooks", icon: BookOpen },
  { id: "gifts", label: "Gifts", icon: Gift },
];

/** The signed-in member's profile, in the Strimmer gold and black design. */
export function MyProfilePage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [data, setData] = useState<PublicData | null>(null);
  const [tab, setTab] = useState<Tab>("posts");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    getPublicProfile(user.id, user.id)
      .then((result) => { if (active) setData(result); })
      .catch(() => { if (active) setNotice("Your profile could not be loaded."); });
    return () => { active = false; };
  }, [user?.id]);

  const creations = data?.creations ?? [];
  const items = useMemo(() => ({
    posts: data?.posts ?? [],
    videos: creations.filter((item) => /video/i.test(item.category)),
    music: creations.filter((item) => /music|audio/i.test(item.category)),
    ebooks: creations.filter((item) => /ebook|stor|novel|book/i.test(item.category)),
    gifts: [] as never[],
  }), [data]);

  if (!user || !profile) {
    return <main className="my-profile gb-surface"><p className="my-profile-notice">Sign in to see your profile.</p></main>;
  }

  const name = profile.display_name || profile.username || "Strimmer member";
  const verified = (data?.badges.length ?? 0) > 0;
  const postCount = (data?.posts.length ?? 0) + creations.length;

  const share = async () => {
    const url = `${window.location.origin}/discover?profile=${user.id}`;
    try {
      if (navigator.share) await navigator.share({ title: name, url });
      else await navigator.clipboard.writeText(url);
      setNotice("Profile link ready to share.");
    } catch {
      setNotice("Could not share the profile link.");
    }
  };

  const current = items[tab];

  return <main className="my-profile gb-surface">
    <header className="my-profile-top">
      <div className="my-profile-brand"><span className="my-profile-mark">S</span><strong>Strimmer</strong></div>
      <button type="button" className="my-profile-round" onClick={() => navigate("/settings")} aria-label="Settings"><Settings size={20} aria-hidden="true" /></button>
    </header>

    <section className="my-profile-cover" aria-hidden="true">
      <span className="my-profile-cover-rays" />
      <span className="my-profile-cover-word">Strimmer</span>
      <span className="my-profile-cover-tag">STREAM · SHARE · EARN</span>
    </section>

    <section className="my-profile-identity">
      <div className="my-profile-avatar">
        {profile.avatar_url ? <img src={profile.avatar_url} alt={name} /> : <span>{name.slice(0, 1).toUpperCase()}</span>}
        {verified && <span className="my-profile-avatar-badge"><BadgeCheck size={16} aria-label="Verified" /></span>}
      </div>
      <div className="my-profile-name">
        <h1>{name}</h1>
        {verified && <BadgeCheck size={18} aria-label="Verified" className="my-profile-verified" />}
      </div>
      {profile.username && <p className="my-profile-handle">@{profile.username}</p>}
      {profile.bio && <p className="my-profile-bio">{profile.bio}</p>}
    </section>

    <section className="my-profile-stats" aria-label="Profile statistics">
      <div><strong>{(data?.followers ?? 0).toLocaleString()}</strong><span>Followers</span></div>
      <div><strong>{(data?.following ?? 0).toLocaleString()}</strong><span>Following</span></div>
      <div><strong>{postCount.toLocaleString()}</strong><span>Posts</span></div>
      <div><strong>{creations.length.toLocaleString()}</strong><span>Creations</span></div>
    </section>

    <section className="my-profile-actions">
      <button type="button" className="my-profile-primary" onClick={() => navigate("/profile/edit")}>Edit Profile</button>
      <button type="button" className="my-profile-secondary" onClick={() => void share()}><Share2 size={16} aria-hidden="true" /> Share Profile</button>
    </section>

    {notice && <p className="my-profile-notice" role="status">{notice}</p>}

    <nav className="my-profile-tabs" aria-label="Profile sections">
      {TABS.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" className={tab === id ? "is-on" : ""} aria-pressed={tab === id} onClick={() => setTab(id)}>
          <Icon size={16} aria-hidden="true" /><span>{label}</span>
        </button>
      ))}
    </nav>

    {tab === "posts" && (items.posts.length === 0
      ? <p className="my-profile-empty">Your posts will appear here.</p>
      : <section className="my-profile-grid">
          {items.posts.map((post) => post.media_url && post.media_type === "image"
            ? <article key={post.id} className="my-profile-tile is-media"><img src={post.media_url} alt={post.body || "Photo post"} loading="lazy" /></article>
            : post.media_url && post.media_type === "video"
              ? <article key={post.id} className="my-profile-tile is-media"><video src={post.media_url} muted playsInline preload="metadata" /></article>
              : <article key={post.id} className="my-profile-tile is-text"><p>{post.body}</p></article>)}
        </section>)}

    {(tab === "videos" || tab === "music" || tab === "ebooks") && (current.length === 0
      ? <p className="my-profile-empty">Nothing here yet.</p>
      : <section className="my-profile-grid">
          {(current as typeof creations).map((item) => <article key={item.id} className="my-profile-tile">
            <span className="my-profile-tile-icon">{tab === "videos" ? <Play size={22} aria-hidden="true" /> : tab === "music" ? <Music size={22} aria-hidden="true" /> : <BookOpen size={22} aria-hidden="true" />}</span>
            <span className="my-profile-tile-title">{item.title}</span>
          </article>)}
        </section>)}

    {tab === "gifts" && <p className="my-profile-empty">Gifts you receive will show here.</p>}
  </main>;
}
