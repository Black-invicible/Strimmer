import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { Bookmark, Camera, Check, Heart, MessageCircle, Play, Plus, RefreshCw, Send, Share2, Volume2, VolumeX, X, Film } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import { addShortComment, followShortCreator, getShortComments, getShorts, publishShort, setShortLike, setShortSaved, type ShortComment, type ShortItem } from "../data/shorts-service";
import "./shorts.css";

interface ShortsPageProps { user: User | null; onSignIn: () => void; }
function durationOf(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => { const duration = video.duration; URL.revokeObjectURL(url); resolve(duration); };
    video.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This video could not be read. Try another file.")); };
    video.src = url;
  });
}
function initials(name: string) { return name.trim().slice(0, 1).toUpperCase() || "S"; }

export function ShortsPage({ user, onSignIn }: ShortsPageProps) {
  const [items, setItems] = useState<ShortItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [feedMode, setFeedMode] = useState<"for-you" | "following" | "saved">("for-you");
  const [following, setFollowing] = useState<string[]>([]);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState<Record<string, boolean>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const [comments, setComments] = useState<ShortComment[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [caption, setCaption] = useState("");
  const [tags, setTags] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const videoRefs = useRef(new Map<string, HTMLVideoElement>());
  const previewUrl = useMemo(() => file ? URL.createObjectURL(file) : "", [file]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  const feedRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const rows = await getShorts(user?.id);
      setItems(rows);
      setActiveId((current) => current || rows[0]?.id || null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Shorts could not be loaded."); }
    finally { setLoading(false); }
  }, [user?.id]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!user) { setFollowing([]); return; }
    let live = true;
    void supabase.from("creator_follows").select("creator_id").eq("follower_id", user.id)
      .then(({ data }) => { if (live) setFollowing((data ?? []).map((row) => row.creator_id)); });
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

  async function handleLike(item: ShortItem) {
    if (!user) { onSignIn(); return; }
    const next = !item.liked_by_me;
    setItems((old) => old.map((row) => row.id === item.id ? { ...row, liked_by_me: next, likes: row.likes + (next ? 1 : -1) } : row));
    try { await setShortLike(item.id, user.id, next); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Like could not be saved."); void refresh(); }
  }
  async function handleSave(item: ShortItem) {
    if (!user) { onSignIn(); return; }
    const next = !item.saved_by_me;
    setItems((old) => old.map((row) => row.id === item.id ? { ...row, saved_by_me: next } : row));
    try { await setShortSaved(item.id, user.id, next); setNotice(next ? "Short saved to your collection." : "Short removed from saved."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Save could not be updated."); void refresh(); }
  }
  async function openComments(item: ShortItem) {
    setCommentsFor(item.id); setComments([]);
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
    setUploadError(""); setFile(selected); setDuration(0);
    if (!selected) return;
    if (!selected.type.startsWith("video/")) { setUploadError("Choose a video file."); setFile(null); return; }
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
    setPublishing(true); setUploadError("");
    try {
      await publishShort(user.id, file, caption, tags.split(/[\s,]+/).filter(Boolean), duration);
      setComposerOpen(false); setFile(null); setDuration(0); setCaption(""); setTags("");
      await refresh(); setNotice("Your Short is live.");
      feedRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) { setUploadError(cause instanceof Error ? cause.message : "Your Short could not be published."); }
    finally { setPublishing(false); }
  }
  async function share(item: ShortItem) {
    const url = `${window.location.origin}/shorts?short=${item.id}`;
    try {
      if (navigator.share) await navigator.share({ title: "Strimmer Short", text: item.caption, url });
      else { await navigator.clipboard.writeText(url); setNotice("Short link copied."); }
    } catch (cause) { if (!(cause instanceof DOMException && cause.name === "AbortError")) setError("Sharing is not available on this device."); }
  }
  return <main className="shorts-page">
    <header className="shorts-heading">
      <div><p className="eyebrow">STRIMMER ORIGINALS</p><h1><Film size={27} /> Shorts</h1><p>Quick moments. Big creativity.</p></div>
      <button className="button button-gold shorts-create" type="button" onClick={() => user ? setComposerOpen(true) : onSignIn()}><Plus size={18} /> Create Short</button>
    </header>
    <div className="shorts-toolbar">
      <div className="shorts-tabs"><button type="button" className={feedMode === "for-you" ? "is-active" : ""} onClick={() => setFeedMode("for-you")}>For you</button><button type="button" className={feedMode === "following" ? "is-active" : ""} onClick={() => setFeedMode("following")}>Following</button><button type="button" className={feedMode === "saved" ? "is-active" : ""} onClick={() => setFeedMode("saved")}>Saved</button></div>
      <button className="icon-button" type="button" onClick={() => void refresh()} disabled={loading} aria-label="Refresh Shorts"><RefreshCw size={17} className={loading ? "spin-icon" : ""} /></button>
    </div>
    {error && <p className="global-error" role="alert">{error}</p>}
    {notice && <p className="social-notice" role="status">{notice}</p>}
    {loading ? <div className="shorts-empty"><RefreshCw className="spin-icon" /><p>Loading Shorts…</p></div> : visibleItems.length === 0 ? <div className="shorts-empty"><Film size={34} /><h2>{feedMode === "following" ? "Your following feed is quiet." : feedMode === "saved" ? "No saved Shorts yet." : "The first Short is waiting."}</h2><p>{feedMode === "following" ? "Follow creators to see their Shorts here." : feedMode === "saved" ? "Tap the bookmark on any Short and it will appear here." : "Upload a vertical video and share your first moment with Strimmer."}</p><button className="button button-gold" onClick={() => user ? setComposerOpen(true) : onSignIn()}><Plus size={17} /> Create the first Short</button></div> : (
      <div className="shorts-feed" ref={feedRef}>
        {visibleItems.map((item) => {
          const creator = item.profiles;
          const isFollowing = following.includes(item.creator_id);
          return <article className="shorts-card" data-short-id={item.id} key={item.id}>
            <video ref={(node) => { if (node) videoRefs.current.set(item.id, node); else videoRefs.current.delete(item.id); }} src={item.video_url} loop playsInline muted={muted} preload="metadata" onClick={() => setPaused((old) => ({ ...old, [item.id]: !old[item.id] }))} onPlay={() => setPaused((old) => ({ ...old, [item.id]: false }))} onPause={() => setPaused((old) => ({ ...old, [item.id]: true }))} />
            <div className="shorts-gradient" />
            {paused[item.id] && <button className="shorts-play-overlay" onClick={() => setPaused((old) => ({ ...old, [item.id]: false }))} aria-label="Play Short"><Play size={48} fill="currentColor" /></button>}
            <div className="shorts-topline"><span>STRIMMER SHORTS</span><button type="button" onClick={() => setMuted((old) => !old)} aria-label={muted ? "Unmute" : "Mute"}>{muted ? <VolumeX /> : <Volume2 />}</button></div>
            <div className="shorts-caption"><div className="shorts-creator"><span className="shorts-avatar">{creator?.avatar_url ? <img src={creator.avatar_url} alt="" /> : initials(creator?.display_name || "Strimmer")}</span><span><strong>{creator?.display_name || "Strimmer creator"}</strong><small>{creator?.username ? "@" + creator.username : "Creator"}</small></span>
              {user && user.id !== item.creator_id && <button type="button" className="shorts-follow" onClick={() => void toggleFollow(item)}>{isFollowing ? <><Check size={14} /> Following</> : <><Plus size={14} /> Follow</>}</button>}</div>
              {item.caption && <p>{item.caption}</p>}{item.tags.length > 0 && <div className="shorts-tags">{item.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>}
            </div>
            <div className="shorts-actions">
              <button type="button" className={item.liked_by_me ? "is-liked" : ""} onClick={() => void handleLike(item)} aria-label="Like Short"><Heart fill={item.liked_by_me ? "currentColor" : "none"} /><small>{item.likes}</small></button>
              <button type="button" onClick={() => void openComments(item)} aria-label="Comments"><MessageCircle /><small>{item.comments_count}</small></button>
              <button type="button" className={item.saved_by_me ? "is-saved" : ""} onClick={() => void handleSave(item)} aria-label="Save Short"><Bookmark fill={item.saved_by_me ? "currentColor" : "none"} /><small>Save</small></button>
              <button type="button" onClick={() => void share(item)} aria-label="Share Short"><Share2 /><small>Share</small></button>
              <div className="shorts-disc"><Film size={21} /></div>
            </div>
          </article>;
        })}
      </div>
    )}
    {composerOpen && <div className="shorts-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setComposerOpen(false); }}>
      <section className="shorts-modal" role="dialog" aria-modal="true" aria-labelledby="shorts-create-title">
        <div className="shorts-modal-head"><div><p className="eyebrow">CREATE SOMETHING</p><h2 id="shorts-create-title">Publish a Short</h2></div><button className="icon-button" onClick={() => setComposerOpen(false)} aria-label="Close"><X /></button></div>
        <form onSubmit={(event) => void submitShort(event)}>
          <label className="shorts-upload-zone"><Camera size={25} /><strong>{file ? file.name : "Choose or record a video"}</strong><span>MP4, WebM or MOV · Up to 60 seconds · 100 MB max</span><input type="file" accept="video/mp4,video/webm,video/quicktime,video/x-m4v" capture="environment" onChange={(event) => void chooseVideo(event)} /></label>
          {file && <video className="shorts-upload-preview" src={previewUrl} controls playsInline />}
          <label className="shorts-field">Caption<textarea value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={2200} rows={3} placeholder="Give your Short a voice…" /></label>
          <label className="shorts-field">Hashtags<input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="#music #art #comedy" /></label>
          {uploadError && <p className="global-error" role="alert">{uploadError}</p>}
          <div className="shorts-modal-footer"><span>{duration ? `${Math.round(duration)}s video ready` : "Vertical videos work best."}</span><button className="button button-gold" type="submit" disabled={publishing || !file || !duration}>{publishing ? <><RefreshCw className="spin-icon" size={16} /> Publishing…</> : <><Send size={16} /> Publish Short</>}</button></div>
        </form>
      </section>
    </div>}
    {commentsFor && <div className="shorts-modal-backdrop shorts-comments-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommentsFor(null); }}>
      <section className="shorts-comments-panel" role="dialog" aria-modal="true" aria-label="Short comments">
        <div className="shorts-modal-head"><h2>Comments</h2><button className="icon-button" onClick={() => setCommentsFor(null)} aria-label="Close comments"><X /></button></div>
        <div className="shorts-comments-list">{comments.length ? comments.map((comment) => <article key={comment.id}><strong>{comment.profiles?.display_name || "Strimmer member"}</strong><p>{comment.body}</p></article>) : <p className="identity-muted">No comments yet. Start the conversation.</p>}</div>
        <form className="shorts-comment-form" onSubmit={(event) => void sendComment(event)}><input value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} maxLength={1000} placeholder="Add a comment…" /><button className="button button-gold" disabled={commentBusy || !commentDraft.trim()} aria-label="Send comment"><Send size={17} /></button></form>
      </section>
    </div>}
  </main>;
}
