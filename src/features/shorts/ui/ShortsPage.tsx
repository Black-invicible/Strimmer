import { useSearchParams } from "react-router-dom";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { Bookmark, Camera, Check, Heart, MessageCircle, Play, Plus, RefreshCw, Send, Share2, Volume2, VolumeX, X, Film, Music2, Search, Clapperboard, Home, Users, UserRound } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import { addShortComment, followShortCreator, getShortComments, getShorts, publishShort, setShortLike, setShortSaved, type ShortComment, type ShortItem } from "../data/shorts-service";
import "./shorts.css";

interface ShortsPageProps { user: User | null; onSignIn: () => void; }
function durationOf(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    const timeout = window.setTimeout(() => { URL.revokeObjectURL(url); video.removeAttribute("src"); reject(new Error("Video details are taking too long to load. Try another video.")); }, 15000);
    video.onloadedmetadata = () => { window.clearTimeout(timeout); const duration = video.duration; URL.revokeObjectURL(url); resolve(duration); };
    video.onerror = () => { window.clearTimeout(timeout); URL.revokeObjectURL(url); reject(new Error("This video could not be read. Try another file.")); };
    video.src = url;
  });
}
function initials(name: string) { return name.trim().slice(0, 1).toUpperCase() || "S"; }
function compactCount(value: number) {
  if (value >= 1000000) return (value / 1000000).toFixed(value >= 10000000 ? 0 : 1).replace(/\.0$/, "") + "M";
  if (value >= 1000) return (value / 1000).toFixed(value >= 10000 ? 0 : 1).replace(/\.0$/, "") + "K";
  return String(value);
}

export function ShortsPage({ user, onSignIn }: ShortsPageProps) {
  const [items, setItems] = useState<ShortItem[]>([]);
  const [searchParams] = useSearchParams();
  const requestedShort = searchParams.get("short");
  useEffect(() => {
    if (!requestedShort || items.length === 0) return;
    requestAnimationFrame(() => feedRef.current?.querySelector('[data-short-id="' + requestedShort + '"]')?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [requestedShort, items.length]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [feedMode, setFeedMode] = useState<"for-you" | "following" | "saved">("for-you");
  const [following, setFollowing] = useState<string[]>([]);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState<Record<string, boolean>>({});
  const [playbackProgress, setPlaybackProgress] = useState<Record<string, number>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const [comments, setComments] = useState<ShortComment[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [uploadCoachOpen, setUploadCoachOpen] = useState(() => { try { return window.localStorage.getItem("strimmer-shorts-upload-coach-dismissed") !== "1"; } catch { return true; } });
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [caption, setCaption] = useState("");
  const [tags, setTags] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadStage, setUploadStage] = useState<"idle" | "uploading" | "publishing">("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const videoRefs = useRef(new Map<string, HTMLVideoElement>());
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const previewUrl = useMemo(() => file ? URL.createObjectURL(file) : "", [file]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true); setError("");
    try {
      const rows = await getShorts(user?.id, feedMode, following);
      setItems(rows);
      setActiveId((current) => current && rows.some((row) => row.id === current) ? current : rows[0]?.id || null);
      return rows;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Shorts could not be loaded.");
      return null;
    } finally { if (!quiet) setLoading(false); }
  }, [user?.id, feedMode, following]);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!user) { setFollowing([]); return; }
    let live = true;
    void supabase.from("creator_follows").select("creator_id").eq("follower_id", user.id)
      .then(({ data, error: followError }) => { if (live && !followError) setFollowing((data ?? []).map((row) => row.creator_id)); });
    return () => { live = false; };
  }, [user?.id]);

  useEffect(() => {
    const channel = supabase.channel("strimmer-shorts-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "shorts" }, () => { void refresh(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "short_reactions" }, () => { void refresh(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "short_comments" }, (payload) => {
        void refresh();
        const changedShortId = String((payload.new as { short_id?: string } | null)?.short_id ?? (payload.old as { short_id?: string } | null)?.short_id ?? "");
        if (commentsFor && changedShortId === commentsFor) void getShortComments(commentsFor).then(setComments).catch(() => undefined);
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refresh, commentsFor]);

  const visibleItems = useMemo(() => {
    if (feedMode === "following") return items.filter((item) => following.includes(item.creator_id));
    if (feedMode === "saved") return items.filter((item) => item.saved_by_me);
    return items;
  }, [items, feedMode, following]);

  useEffect(() => {
    const root = feedRef.current;
    if (!root) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActiveId((visible.target as HTMLElement).dataset.shortId ?? null);
    }, { root, threshold: [0.55, 0.8] });
    root.querySelectorAll("[data-short-id]").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [visibleItems]);

  useEffect(() => {
    for (const [id, video] of videoRefs.current) {
      if (id === activeId && !paused[id]) void video.play().catch(() => setPaused((old) => ({ ...old, [id]: true })));
      else video.pause();
    }
  }, [activeId, paused, visibleItems]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) videoRefs.current.forEach((video) => video.pause());
      else if (activeId && !paused[activeId]) void videoRefs.current.get(activeId)?.play().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [activeId, paused]);

  async function handleLike(item: ShortItem) {
    if (!user) { onSignIn(); return; }
    const next = !item.liked_by_me;
    setItems((old) => old.map((row) => row.id === item.id ? { ...row, liked_by_me: next, likes: Math.max(0, row.likes + (next ? 1 : -1)) } : row));
    try { await setShortLike(item.id, user.id, next); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Like could not be saved."); void refresh(); }
  }
  async function handleSave(item: ShortItem) {
    if (!user) { onSignIn(); return; }
    const next = !item.saved_by_me;
    setItems((old) => old.map((row) => row.id === item.id ? { ...row, saved_by_me: next } : row));
    try { await setShortSaved(item.id, user.id, next); setNotice(next ? "Saved to your collection." : "Removed from saved."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Save could not be updated."); void refresh(); }
  }
  async function openComments(item: ShortItem) {
    setCommentsFor(item.id); setComments([]); setCommentDraft("");
    try { setComments(await getShortComments(item.id)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Comments could not be loaded."); }
  }
  async function sendComment(event: FormEvent) {
    event.preventDefault();
    if (!user) { onSignIn(); return; }
    if (!commentsFor) return;
    setCommentBusy(true);
    try {
      const created = await addShortComment(commentsFor, user.id, commentDraft);
      setComments((old) => [...old, created]); setCommentDraft("");
      setItems((old) => old.map((row) => row.id === commentsFor ? { ...row, comments_count: row.comments_count + 1 } : row));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Comment could not be sent."); }
    finally { setCommentBusy(false); }
  }
  async function toggleFollow(item: ShortItem) {
    if (!user) { onSignIn(); return; }
    const currently = following.includes(item.creator_id);
    setFollowing((old) => currently ? old.filter((id) => id !== item.creator_id) : [...old, item.creator_id]);
    try { await followShortCreator(item.creator_id, user.id, !currently); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Follow could not be updated."); setFollowing((old) => currently ? [...old, item.creator_id] : old.filter((id) => id !== item.creator_id)); }
  }
  async function chooseVideo(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    event.currentTarget.value = "";
    setUploadError(""); setFile(selected); setDuration(0); setUploadProgress(0);
    if (!selected) return;
    const supportedExtension = /\.(mp4|webm|mov|m4v)$/i.test(selected.name);
    const supportedMime = selected.type.toLowerCase().startsWith("video/");
    if (!supportedMime && !supportedExtension) { setUploadError("Choose an MP4, WebM or MOV video."); setFile(null); return; }
    if (selected.size > 100 * 1024 * 1024) { setUploadError("Video must be 100 MB or smaller."); setFile(null); return; }
    try {
      const length = await durationOf(selected);
      if (length > 60) { setUploadError("Strimmer Shorts videos must be 60 seconds or less."); setFile(null); return; }
      setDuration(length);
    } catch (cause) { setUploadError(cause instanceof Error ? cause.message : "Video could not be checked."); setFile(null); }
  }
  async function submitShort(event: FormEvent) {
    event.preventDefault();
    if (!user) { onSignIn(); return; }
    if (!file || !duration) { setUploadError("Select a video of 60 seconds or less."); return; }
    setPublishing(true); setUploadError(""); setUploadStage("uploading"); setUploadProgress(0);
    try {
      const cleanTags = tags.split(/[\s,]+/).map((tag) => tag.replace(/^#/, "").trim()).filter(Boolean).slice(0, 12);
      const published = await publishShort(user.id, file, caption, cleanTags, duration, (percent) => setUploadProgress(percent));
      setUploadStage("publishing");
      const { data: publicMedia } = supabase.storage.from("strimmer-post-media").getPublicUrl(published.video_path);
      const metadata = user.user_metadata ?? {};
      const displayName = String(metadata.display_name || metadata.full_name || metadata.name || user.email?.split("@")[0] || "Strimmer creator");
      const optimistic: ShortItem = {
        id: published.id, creator_id: user.id, caption: caption.trim().slice(0, 2200), tags: cleanTags,
        video_path: published.video_path, mime_type: published.mime_type || file.type, duration_seconds: Number(duration.toFixed(2)),
        visibility: "public", created_at: new Date().toISOString(), video_url: publicMedia.publicUrl,
        profiles: { id: user.id, username: String(metadata.username || user.email?.split("@")[0] || ""), display_name: displayName, avatar_url: typeof metadata.avatar_url === "string" ? metadata.avatar_url : null },
        likes: 0, comments_count: 0, liked_by_me: false, saved_by_me: false,
      };
      setItems((old) => [optimistic, ...old.filter((item) => item.id !== published.id)]);
      setActiveId(published.id);
      setComposerOpen(false); setFile(null); setDuration(0); setCaption(""); setTags("");
      setNotice("Your Short is published.");
      requestAnimationFrame(() => feedRef.current?.querySelector('[data-short-id="' + published.id + '"]')?.scrollIntoView({ behavior: "smooth", block: "start" }));
      void refresh(true);
    } catch (cause) { setUploadError(cause instanceof Error ? cause.message : "Your Short could not be published."); }
    finally { setPublishing(false); setUploadStage("idle"); }
  }
  async function share(item: ShortItem) {
    const url = window.location.origin + "/shorts?short=" + item.id;
    try {
      if (navigator.share) await navigator.share({ title: "Strimmer Short", text: item.caption, url });
      else { await navigator.clipboard.writeText(url); setNotice("Short link copied."); }
    } catch (cause) { if (!(cause instanceof DOMException && cause.name === "AbortError")) setError("Sharing is not available on this device."); }
  }

  return <main className="shorts-page">
    <section className="shorts-app">
      <header className="shorts-topbar">
        <div className="shorts-brand"><span className="shorts-brand-mark"><Clapperboard size={18} /></span><strong>strimmer<span>.</span></strong></div>
        <nav className="shorts-feed-tabs" aria-label="Short video feeds">
          <button type="button" className="shorts-secondary-tab" onClick={() => { window.location.href = "/"; }}>Community</button>
          <button type="button" className="shorts-secondary-tab" onClick={() => { window.location.href = "/discover"; }}>Nearby</button>
          <button type="button" className={feedMode === "following" ? "is-active" : ""} onClick={() => setFeedMode("following")}>Following</button>
          <button type="button" className={feedMode === "for-you" ? "is-active" : ""} onClick={() => setFeedMode("for-you")}>For You</button>
        </nav>
        <div className="shorts-top-actions">
          <button type="button" aria-label="Refresh feed" title="Refresh feed" onClick={() => void refresh()} disabled={loading}><RefreshCw size={19} className={loading ? "spin-icon" : ""} /></button>
          <button type="button" aria-label="Search creators" title="Search creators" onClick={() => { window.location.href = "/discover"; }}><Search size={20} /></button>
          <button type="button" className={"shorts-upload-trigger" + (uploadCoachOpen ? " is-coach-target" : "")} aria-label="Upload a Short" title="Upload a Short" onClick={() => { setUploadCoachOpen(false); try { window.localStorage.setItem("strimmer-shorts-upload-coach-dismissed", "1"); } catch {} user ? setComposerOpen(true) : onSignIn(); }}><span className="shorts-create-mark">S</span></button>
        </div>
      </header>
      {uploadCoachOpen && <div className="shorts-upload-coach" role="dialog" aria-label="How to upload a Short"><button type="button" className="shorts-upload-coach-dismiss" aria-label="Dismiss upload tip" onClick={() => { setUploadCoachOpen(false); try { window.localStorage.setItem("strimmer-shorts-upload-coach-dismissed", "1"); } catch {} }}>×</button><span className="shorts-upload-coach-symbol">S</span><div><strong>This S button is your Upload button</strong><p>Tap the gold S to choose a video from your gallery or record one, add a caption, and publish your Short.</p><button type="button" onClick={() => { setUploadCoachOpen(false); try { window.localStorage.setItem("strimmer-shorts-upload-coach-dismissed", "1"); } catch {} user ? setComposerOpen(true) : onSignIn(); }}>Upload a Short</button></div></div>}
      <div className="shorts-content">
        {error && <p className="shorts-alert" role="alert">{error}<button type="button" onClick={() => setError("")} aria-label="Dismiss error"><X size={15} /></button></p>}
        {notice && <p className="shorts-toast" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss notice"><X size={14} /></button></p>}
        {loading ? <div className="shorts-state"><RefreshCw className="spin-icon" size={30} /><strong>Loading your next moment…</strong></div> : visibleItems.length === 0 ? (
          <div className="shorts-state shorts-empty-state"><span className="shorts-empty-icon"><Film size={34} /></span>
            <h2>{feedMode === "following" ? "Your Following feed is waiting." : feedMode === "saved" ? "No saved Shorts yet." : "The feed is ready for its first moment."}</h2>
            <p>{feedMode === "following" ? "Follow creators and their new videos will appear here." : feedMode === "saved" ? "Tap the bookmark on any video to keep it here." : "Be the first to share a video with the Strimmer community."}</p>
            <button className="shorts-primary-button" type="button" onClick={() => feedMode === "saved" ? setFeedMode("for-you") : user ? setComposerOpen(true) : onSignIn()}>{feedMode === "saved" ? <Plus size={18} /> : <span className="shorts-create-mark">S</span>} {feedMode === "saved" ? "Explore videos" : "Create a Short"}</button>
          </div>
        ) : (
          <div className="shorts-feed" ref={feedRef}>
            {visibleItems.map((item) => {
              const creator = item.profiles;
              const isFollowing = following.includes(item.creator_id);
              const isOwn = user?.id === item.creator_id;
              return <article className="shorts-card" data-short-id={item.id} key={item.id}>
                <video ref={(node) => { if (node) videoRefs.current.set(item.id, node); else videoRefs.current.delete(item.id); }} src={item.video_url} loop playsInline muted={muted} preload="metadata" onClick={() => setPaused((old) => ({ ...old, [item.id]: !old[item.id] }))} onPlay={() => setPaused((old) => ({ ...old, [item.id]: false }))} onPause={() => setPaused((old) => ({ ...old, [item.id]: true }))} onTimeUpdate={(event) => { const video = event.currentTarget; if (Number.isFinite(video.duration) && video.duration > 0) setPlaybackProgress((old) => ({ ...old, [item.id]: Math.min(100, (video.currentTime / video.duration) * 100) })); }} onEnded={() => setPlaybackProgress((old) => ({ ...old, [item.id]: 0 }))} onError={() => setError("This Short could not be played. Check your connection and try refreshing.")} />
                <div className="shorts-video-shade" />
                <div className="shorts-video-top"><span className="shorts-live-mark"><span /> SHORTS</span><button type="button" onClick={() => setMuted((old) => !old)} aria-label={muted ? "Turn sound on" : "Mute video"} title={muted ? "Sound on" : "Mute"}>{muted ? <VolumeX size={20} /> : <Volume2 size={20} />}</button></div>
                {paused[item.id] && <button className="shorts-play-overlay" onClick={() => setPaused((old) => ({ ...old, [item.id]: false }))} aria-label="Play video"><Play size={48} fill="currentColor" /></button>}
                <div className="shorts-video-info">
                  <div className="shorts-author-row">
                    <div className="shorts-author">
                      <span className="shorts-avatar">{creator?.avatar_url ? <img src={creator.avatar_url} alt="" /> : initials(creator?.display_name || "Strimmer")}</span>
                      <span className="shorts-author-copy"><strong>{creator?.display_name || "Strimmer creator"}</strong><small>@{creator?.username || "creator"}</small></span>
                    </div>
                    {!isOwn && <button type="button" className={isFollowing ? "shorts-follow is-following" : "shorts-follow"} onClick={() => void toggleFollow(item)} aria-label={isFollowing ? "Unfollow creator" : "Follow creator"}>{isFollowing ? <Check size={15} /> : <Plus size={16} />}</button>}
                  </div>
                  {item.caption && <p className="shorts-description">{item.caption}</p>}
                  {item.tags.length > 0 && <div className="shorts-tags">{item.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>}
                  <div className="shorts-sound"><Music2 size={14} /><span>Original audio · {creator?.display_name || "Strimmer creator"}</span></div>
                </div>
                <aside className="shorts-action-rail" aria-label="Video actions">
                  <button type="button" className={item.liked_by_me ? "is-liked" : ""} onClick={() => void handleLike(item)} aria-label={item.liked_by_me ? "Unlike video" : "Like video"} title="Like"><span className="shorts-action-icon"><Heart fill={item.liked_by_me ? "currentColor" : "none"} /></span><small>{compactCount(item.likes)}</small></button>
                  <button type="button" onClick={() => void openComments(item)} aria-label="Open comments" title="Comments"><span className="shorts-action-icon"><MessageCircle /></span><small>{compactCount(item.comments_count)}</small></button>
                  <button type="button" className={item.saved_by_me ? "is-saved" : ""} onClick={() => void handleSave(item)} aria-label={item.saved_by_me ? "Remove saved video" : "Save video"} title="Save"><span className="shorts-action-icon"><Bookmark fill={item.saved_by_me ? "currentColor" : "none"} /></span><small>{item.saved_by_me ? "Saved" : "Save"}</small></button>
                  <button type="button" onClick={() => void share(item)} aria-label="Share video" title="Share"><span className="shorts-action-icon"><Share2 /></span><small>Share</small></button>
                  <span className="shorts-record-disc"><Music2 size={19} /></span>
                </aside>
                <div className="shorts-progress" role="progressbar" aria-label="Video playback progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(playbackProgress[item.id] ?? 0)}><span style={{ width: `${playbackProgress[item.id] ?? 0}%` }} /></div>
              </article>;
            })}
          </div>
        )}
      </div>
      <nav className="shorts-mobile-nav" aria-label="Main navigation">
        <button type="button" onClick={() => { window.location.href = "/"; }} aria-label="Home"><Home size={22} strokeWidth={2.4} /><span>Home</span></button>
        <button type="button" onClick={() => { window.location.href = "/discover"; }} aria-label="Friends"><Users size={22} strokeWidth={2.4} /><span>Friends</span></button>
        <button type="button" className="shorts-mobile-nav-active" aria-current="page" aria-label="Shorts"><Film size={22} strokeWidth={2.5} /><span>Shorts</span></button>
        <button type="button" onClick={() => { window.location.href = "/messages"; }} aria-label="Inbox"><MessageCircle size={22} strokeWidth={2.4} /><span>Inbox</span></button>
        <button type="button" onClick={() => { window.location.href = "/profile"; }} aria-label="Profile"><UserRound size={22} strokeWidth={2.4} /><span>Profile</span></button>
      </nav>
    </section>

    {composerOpen && <div className="shorts-modal-backdrop shorts-wa-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !publishing) setComposerOpen(false); }}>
      <section className="shorts-modal shorts-wa-composer" role="dialog" aria-modal="true" aria-labelledby="shorts-create-title">
        <div className="shorts-wa-header"><button type="button" className="shorts-wa-back" onClick={() => !publishing && setComposerOpen(false)} aria-label="Back"><X size={21} /></button><div><h2 id="shorts-create-title">New Short</h2><small>Share a moment with everyone</small></div><span className="shorts-wa-header-mark"><Clapperboard size={19} /></span></div>
        <form onSubmit={(event) => void submitShort(event)}>
          {!file ? <div className="shorts-wa-empty">
            <div className="shorts-wa-empty-icon"><Film size={34} /></div><strong>Add a video to your Short</strong><span>Choose a video from your phone or record one now.</span>
            <div className="shorts-wa-source-grid">
              <button type="button" onClick={() => galleryInputRef.current?.click()}><span><Film size={22} /></span><b>Gallery</b><small>Choose video</small></button>
              <button type="button" onClick={() => cameraInputRef.current?.click()}><span><Camera size={22} /></span><b>Camera</b><small>Record video</small></button>
            </div>
            <input ref={galleryInputRef} className="shorts-file-input" type="file" accept="video/*,.mp4,.webm,.mov,.m4v" onChange={(event) => void chooseVideo(event)} aria-label="Choose a video from your gallery" />
            <input ref={cameraInputRef} className="shorts-file-input" type="file" accept="video/*" capture="environment" onChange={(event) => void chooseVideo(event)} aria-label="Record a video with your camera" />
            <small className="shorts-wa-limit">MP4, WebM or MOV · Maximum 60 seconds · 100 MB</small>
          </div> : <div className="shorts-wa-selected">
            <video className="shorts-upload-preview" src={previewUrl} controls playsInline />
            <div className="shorts-wa-file-row"><span className="shorts-wa-file-icon"><Film size={17} /></span><span><strong>{file.name}</strong><small>{Math.round(file.size / (1024 * 1024) * 10) / 10} MB · {Math.round(duration)} seconds</small></span><button type="button" onClick={() => { if (!publishing) { setFile(null); setDuration(0); } }} disabled={publishing} aria-label="Remove selected video"><X size={18} /></button></div>
            <button className="shorts-wa-change" type="button" onClick={() => galleryInputRef.current?.click()} disabled={publishing}>Change video</button>
            <input ref={galleryInputRef} className="shorts-file-input" type="file" accept="video/*,.mp4,.webm,.mov,.m4v" onChange={(event) => void chooseVideo(event)} aria-label="Choose a different video" />
            <input ref={cameraInputRef} className="shorts-file-input" type="file" accept="video/*" capture="environment" onChange={(event) => void chooseVideo(event)} aria-label="Record a video with your camera" />
          </div>}
          <label className="shorts-wa-caption"><textarea value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={2200} rows={3} placeholder="Add a caption…" /></label>
          <label className="shorts-wa-tags"><span>#</span><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="Add hashtags (optional)" /></label>
          {uploadError && <p className="shorts-alert" role="alert">{uploadError}</p>}
          {publishing && <div className="shorts-wa-uploading"><div className="shorts-wa-upload-copy"><span className="shorts-wa-spinner" /><span>{uploadStage === "uploading" ? `Uploading your video… ${uploadProgress}%` : "Publishing your Short…"}</span></div><div className="shorts-wa-progress" role="progressbar" aria-label="Video upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={uploadProgress}><span style={{ width: `${uploadProgress}%` }} /></div><small className="shorts-wa-progress-note">Your upload can retry automatically if the connection drops.</small></div>}
          <div className="shorts-wa-footer"><span>{duration ? "Video ready to share" : "Your Short will be public."}</span><button className="shorts-wa-send" type="submit" disabled={publishing || !file || !duration} aria-label="Publish Short">{publishing ? <RefreshCw size={20} className="spin-icon" /> : <Send size={20} />}</button></div>
        </form>
      </section>
    </div>}

    {commentsFor && <div className="shorts-modal-backdrop shorts-comments-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommentsFor(null); }}>
      <section className="shorts-comments-panel" role="dialog" aria-modal="true" aria-label="Comments">
        <div className="shorts-modal-head"><div><h2>Comments <span>{comments.length}</span></h2><small>Join the conversation</small></div><button className="shorts-close-button" onClick={() => setCommentsFor(null)} aria-label="Close comments"><X /></button></div>
        <div className="shorts-comments-list">{comments.length ? comments.map((comment) => <article key={comment.id}><span className="shorts-comment-avatar">{initials(comment.profiles?.display_name || "S")}</span><div><strong>{comment.profiles?.display_name || "Strimmer member"}</strong><p>{comment.body}</p><small>{new Date(comment.created_at).toLocaleDateString()}</small></div></article>) : <div className="shorts-no-comments"><MessageCircle size={28} /><strong>No comments yet</strong><span>Be the first to say something.</span></div>}</div>
        <form className="shorts-comment-form" onSubmit={(event) => void sendComment(event)}><input value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} maxLength={1000} placeholder="Add a comment…" /><button type="submit" disabled={commentBusy || !commentDraft.trim()} aria-label="Send comment"><Send size={19} /></button></form>
      </section>
    </div>}
  </main>;
}
