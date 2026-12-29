import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BadgeCheck, BookOpen, Film, Gift, Music, Play, Settings, Share2, Video, Grid3X3 } from "lucide-react";
import { useAuth } from "../application/AuthProvider";
import { getPublicProfile } from "../data/public-profile-service";
import { supabase } from "../../../core/lib/supabase";
import "../../../shared/ui/gold-black.css";
import "./my-profile.css";

type PublicData = Awaited<ReturnType<typeof getPublicProfile>>;
type Tab = "posts" | "videos" | "music" | "ebooks" | "gifts";
type MemberShort = { id: string; caption: string; video_path: string; created_at: string };

const TABS: { id: Tab; label: string; icon: typeof Video }[] = [
  { id: "posts", label: "Posts", icon: Grid3X3 },
  { id: "videos", label: "Videos", icon: Video },
  { id: "music", label: "Music", icon: Music },
  { id: "ebooks", label: "Ebooks", icon: BookOpen },
  { id: "gifts", label: "Gifts", icon: Gift },
];

/** The signed-in member's profile, in the Strimmer gold and black design. Every part is tappable. */
export function MyProfilePage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [data, setData] = useState<PublicData | null>(null);
  const [shorts, setShorts] = useState<MemberShort[]>([]);
  const [tab, setTab] = useState<Tab>("posts");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    getPublicProfile(user.id, user.id)
      .then((result) => { if (active) setData(result); })
      .catch(() => { if (active) setNotice("Your profile could not be loaded."); });
    void supabase.from("shorts").select("id,caption,video_path,created_at")
      .eq("creator_id", user.id).order("created_at", { ascending: false }).limit(24)
      .then(({ data: rows }) => { if (active) setShorts((rows ?? []) as MemberShort[]); });
    return () => { active = false; };
  }, [user?.id]);

  const creations = data?.creations ?? [];
  const items = useMemo(() => ({
    posts: data?.posts ?? [],
    videos: creations.filter((item) => /video/i.test(item.category)),
    music: creations.filter((item) => /music|audio/i.test(item.category)),
    ebooks: creations.filter((item) => /ebook|stor|novel|book/i.test(item.category)),
  }), [data]);

  if (!user || !profile) {
    return <main className="my-profile gb-surface"><p className="my-profile-notice">Sign in to see your profile.</p></main>;
  }

  const name = profile.display_name || profile.username || "Strimmer member";
  const verified = (data?.badges.length ?? 0) > 0;
  const postCount = (data?.posts.length ?? 0) + creations.length + shorts.length;
  const coverUrl = (profile as any).cover_url as string | null | undefined;
  const shortUrl = (path: string) => supabase.storage.from("strimmer-post-media").getPublicUrl(path).data.publicUrl;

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

  return <main className="my-profile gb-surface">
    <header className="my-profile-top">
      <div className="my-profile-brand"><span className="my-profile-mark">S</span><strong>Strimmer</strong></div>
      <Link to="/settings" className="my-profile-round" aria-label="Settings"><Settings size={20} aria-hidden="true" /></Link>
    </header>

    <button type="button" className={"my-profile-cover" + (coverUrl ? " has-photo" : "")} style={coverUrl ? { backgroundImage: `url("${coverUrl}")` } : undefined} onClick={() => navigate("/profile/edit")} aria-label="Change cover photo">
      <span className="my-profile-cover-rays" />
      <span className="my-profile-cover-word">Strimmer</span>
      <span className="my-profile-cover-tag">STREAM · SHARE · EARN</span>
    </button>

    <section className="my-profile-identity">
      <button type="button" className="my-profile-avatar" onClick={() => navigate("/profile/edit")} aria-label="Edit profile photo">
        {profile.avatar_url ? <img src={profile.avatar_url} alt={name} /> : <span>{name.slice(0, 1).toUpperCase()}</span>}
        {verified && <span className="my-profile-avatar-badge"><BadgeCheck size={16} aria-hidden="true" /></span>}
      </button>
      <div className="my-profile-name">
        <h1>{name}</h1>
        {verified && <Link to="/account" className="my-profile-verified" aria-label="Verified account, view categories"><BadgeCheck size={18} aria-hidden="true" /></Link>}
      </div>
      {profile.username && <p className="my-profile-handle">@{profile.username}</p>}
      {profile.bio && <p className="my-profile-bio">{profile.bio}</p>}
    </section>

    <section className="my-profile-stats" aria-label="Profile statistics">
      <button type="button" onClick={() => navigate("/discover")}><strong>{(data?.followers ?? 0).toLocaleString()}</strong><span>Followers</span></button>
      <button type="button" onClick={() => navigate("/discover")}><strong>{(data?.following ?? 0).toLocaleString()}</strong><span>Following</span></button>
      <button type="button" onClick={() => setTab("posts")}><strong>{postCount.toLocaleString()}</strong><span>Posts</span></button>
      <button type="button" onClick={() => setTab("videos")}><strong>{creations.length.toLocaleString()}</strong><span>Creations</span></button>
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

    {tab === "posts" && (items.posts.length + shorts.length === 0
      ? <p className="my-profile-empty">Your posts and shorts will appear here.</p>
      : <section className="my-profile-grid">
          {shorts.map((short) => <button key={"short-" + short.id} type="button" className="my-profile-tile is-media" onClick={() => navigate("/shorts?short=" + short.id)} aria-label={"Open short: " + (short.caption || "video")}>
            <video src={shortUrl(short.video_path)} muted playsInline preload="metadata" />
            <span className="my-profile-tile-badge"><Film size={12} aria-hidden="true" /> Short</span>
          </button>)}
          {items.posts.map((post) => <button key={post.id} type="button" className={"my-profile-tile" + (post.media_url ? " is-media" : " is-text")} onClick={() => navigate("/#post-" + post.id)} aria-label="Open post">
            {post.media_url && post.media_type === "image" && <img src={post.media_url} alt="" loading="lazy" />}
            {post.media_url && post.media_type === "video" && <video src={post.media_url} muted playsInline preload="metadata" />}
            {!post.media_url && <p>{post.body}</p>}
            {post.media_url && post.media_type === "video" && <span className="my-profile-tile-icon"><Play size={16} aria-hidden="true" /></span>}
          </button>)}
        </section>)}

    {(tab === "videos" || tab === "music" || tab === "ebooks") && (tab === "videos"
      ? (shorts.length + items.videos.length === 0
          ? <p className="my-profile-empty">Nothing here yet.</p>
          : <section className="my-profile-grid">
              {shorts.map((short) => <button key={"short-" + short.id} type="button" className="my-profile-tile is-media" onClick={() => navigate("/shorts?short=" + short.id)} aria-label={"Open short: " + (short.caption || "video")}>
                <video src={shortUrl(short.video_path)} muted playsInline preload="metadata" />
                <span className="my-profile-tile-badge"><Film size={12} aria-hidden="true" /> Short</span>
              </button>)}
              {items.videos.map((item) => <button key={item.id} type="button" className="my-profile-tile" onClick={() => navigate("/marketplace?item=" + item.id)} aria-label={"Open " + item.title}>
                <span className="my-profile-tile-icon"><Play size={22} aria-hidden="true" /></span>
                <span className="my-profile-tile-title">{item.title}</span>
              </button>)}
            </section>)
      : (items[tab] .length === 0
          ? <p className="my-profile-empty">Nothing here yet.</p>
          : <section className="my-profile-grid">
              {items[tab].map((item) => <button key={item.id} type="button" className="my-profile-tile" onClick={() => navigate("/marketplace?item=" + item.id)} aria-label={"Open " + item.title}>
                <span className="my-profile-tile-icon">{tab === "music" ? <Music size={22} aria-hidden="true" /> : <BookOpen size={22} aria-hidden="true" />}</span>
                <span className="my-profile-tile-title">{item.title}</span>
              </button>)}
            </section>))}

    {tab === "gifts" && <p className="my-profile-empty">Gifts you receive will show here.</p>}
  </main>;
}
