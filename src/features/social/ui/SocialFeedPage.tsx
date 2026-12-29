import { Video as LiveVideoIcon } from "lucide-react";
import "./social-feed-v2.css";
import "../../../shared/ui/gold-black.css";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode, type PointerEvent as ReactPointerEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { Heart, ThumbsUp, MessageCircle, Send, ImagePlus, X, RefreshCw, UserRound, ArrowUpRight, Reply, Share2, Bookmark, Flag, Ban, Pencil, Trash2, MoreHorizontal, Search, TrendingUp } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import type { StrimmerProfile } from "../../identity/domain/profile";
import { StatusRail } from "./StatusRail";
import { LinkifiedText } from "../../../core/ui/LinkifiedText";
import { getSocialFeed, publishPost, updateSocialPost, deleteSocialPost, getSavedPostIds, setPostSaved, blockStrimmerUser, reportStrimmerUser, getFollowingCreatorIds, getBlockedStrimmerUsers, unblockStrimmerUser, searchSocialPosts, searchStrimmerProfiles, getTrendingHashtags } from "../data/social-service";
import { addPostComment, getPostComments, getPostEngagement, getPostCommentLikes, setPostCommentLike, setPostReaction, updatePostComment, deletePostComment, type PostReaction } from "../data/engagement-service";

type FeedPost = Awaited<ReturnType<typeof getSocialFeed>>[number];
type FeedComment = Awaited<ReturnType<typeof getPostComments>>[number];

interface SocialFeedPageProps {
  user: User | null;
  profile: StrimmerProfile | null;
  onSignIn: () => void;
}

function SocialRichText({ text }: { text: string }) {
  const parts = text.split(/(@[A-Za-z0-9_]{2,30}|#[A-Za-z0-9_]{2,40})/g);
  return <>{parts.map((part, index) => /^[@#]/.test(part)
    ? <Link key={index} className="social-inline-tag" to={"/?search=" + encodeURIComponent(part)}>{part}</Link>
    : <LinkifiedText key={index} text={part} />)}</>;
}

function formatPostDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function HtmlStoryFrame({ src, title }: { src: string; title: string }) {
  const [renderedUrl, setRenderedUrl] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    setRenderedUrl("");
    setFailed(false);
    void fetch(src).then(async (response) => {
      if (!response.ok) throw new Error("Story could not be loaded.");
      const html = await response.text();
      // Some older uploads were stored with a plain-text content type.
      // Re-wrap the source as text/html so the browser renders the slides.
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      objectUrl = URL.createObjectURL(blob);
      if (active) setRenderedUrl(objectUrl);
    }).catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);

  if (failed) return <p className="identity-muted">This HTML story could not be displayed. Please ask the creator to re-upload it.</p>;
  if (!renderedUrl) return <p className="identity-muted">Preparing interactive slides…</p>;
  return <iframe className="social-story-frame" src={renderedUrl} title={title} loading="lazy" sandbox="allow-scripts allow-same-origin allow-forms" />;
}

export function SocialFeedPage({ user, profile, onSignIn }: SocialFeedPageProps) {
  const [searchParams] = useSearchParams();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [body, setBody] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!mediaFile) { setMediaPreview(null); return; }
    const url = URL.createObjectURL(mediaFile);
    setMediaPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [mediaFile]);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [engagement, setEngagement] = useState<Record<string, { likes: number; loves: number; reactions: Record<string, number>; comments: number; myReaction: PostReaction | null }>>({});
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, FeedComment[]>>({});
  const [commentLikes, setCommentLikes] = useState<Record<string, { count: number; liked: boolean }>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentSorts, setCommentSorts] = useState<Record<string, "top" | "newest">>({});
  const [replyTarget, setReplyTarget] = useState<{ postId: string; commentId: string; displayName: string } | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [feedView, setFeedView] = useState<"latest" | "following" | "saved" | "blocked" | "search">("latest");
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<Array<{ id: string; display_name: string | null; username: string | null; avatar_url: string | null }>>([]);
  const [blockedLoaded, setBlockedLoaded] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchProfiles, setSearchProfiles] = useState<Array<{id:string;display_name:string|null;username:string|null;avatar_url:string|null;bio:string|null}>>([]);
  const [trendingTags, setTrendingTags] = useState<Array<{hashtag:string;post_count:number}>>([]);
  const [savedLoaded, setSavedLoaded] = useState(false);
  const [moderationBusy, setModerationBusy] = useState<string | null>(null);
  const [openReactionPost, setOpenReactionPost] = useState<string | null>(null);
  const [hoveredReaction, setHoveredReaction] = useState<PostReaction | null>(null);
  const reactionGestureRef = useRef<{ postId: string; timer: number | null; opened: boolean; hovered: PostReaction | null } | null>(null);
  const suppressReactionClickRef = useRef(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setPosts(feedView === "search" ? await searchSocialPosts(searchTerm) : await getSocialFeed(feedView === "saved" ? savedIds : undefined, feedView === "following" ? followingIds : undefined));
    } catch (cause) {
      setError(cause instanceof TypeError && /fetch/i.test(cause.message) ? "Could not connect to Strimmer right now. Check your internet connection and refresh the feed." : cause instanceof Error ? cause.message : "The feed could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [feedView, savedIds, followingIds, searchTerm]);

  useEffect(() => { if (feedView !== "blocked") void refresh(); }, [refresh, feedView]);

  useEffect(() => { void getTrendingHashtags().then(setTrendingTags).catch(() => undefined); }, []);

  useEffect(() => {
    let active = true;
    if (!user) { setFollowingIds([]); setBlockedUsers([]); setBlockedLoaded(true); return; }
    setBlockedLoaded(false);
    void Promise.all([getFollowingCreatorIds(user.id), getBlockedStrimmerUsers(user.id)]).then(([follows, blocks]) => {
      if (!active) return;
      setFollowingIds(follows); setBlockedUsers(blocks); setBlockedLoaded(true);
    }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Your social connections could not be loaded."); });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    if (!user) { setSavedIds([]); setSavedLoaded(true); return; }
    setSavedLoaded(false);
    void getSavedPostIds(user.id).then((ids) => {
      if (active) setSavedIds(ids);
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : "Saved posts could not be loaded.");
    }).finally(() => { if (active) setSavedLoaded(true); });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    const term = searchParams.get("search");
    if (term) {
      setSearchTerm(term);
      void handleSocialSearch(undefined, term);
    }
  }, [searchParams]);

  useEffect(() => {
    const targetPost = searchParams.get("post");
    if (!targetPost || loading || posts.length === 0) return;
    window.setTimeout(() => document.getElementById("post-" + targetPost)?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
  }, [searchParams, loading, posts]);

  useEffect(() => {
    let active = true;
    void getPostEngagement(posts.map((post) => post.id), user?.id)
      .then((data) => { if (active) setEngagement(data); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Engagement could not be loaded."); });
    return () => { active = false; };
  }, [posts, user?.id]);

  async function handleSocialSearch(event?: FormEvent<HTMLFormElement>, term = searchTerm) {
    event?.preventDefault();
    const value = term.trim();
    if (!value) return;
    setSearchTerm(value);
    setLoading(true);
    setError("");
    try {
      const [foundPosts, foundProfiles] = await Promise.all([searchSocialPosts(value), searchStrimmerProfiles(value)]);
      setPosts(foundPosts);
      setSearchProfiles(foundProfiles);
      setFeedView("search");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Search could not be completed."); }
    finally { setLoading(false); }
  }

  async function handleShare(postId: string, postBody: string) {
    const url = window.location.origin + "/?post=" + encodeURIComponent(postId);
    try {
      if (navigator.share) {
        await navigator.share({ title: "Strimmer post", text: postBody.slice(0, 180), url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setNotice("Post link copied. Share it anywhere.");
      } else {
        window.prompt("Copy this Strimmer post link:", url);
      }
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return;
      setError(cause instanceof Error ? cause.message : "This post link could not be shared.");
    }
  }

  async function handleSavePost(postId: string) {
    if (!user) { onSignIn(); return; }
    const currentlySaved = savedIds.includes(postId);
    setModerationBusy(postId);
    try {
      await setPostSaved(postId, user.id, !currentlySaved);
      setSavedIds((items) => currentlySaved ? items.filter((id) => id !== postId) : [postId, ...items]);
      if (currentlySaved && feedView === "saved") setPosts((items) => items.filter((post) => post.id !== postId));
      setNotice(currentlySaved ? "Post removed from your saved collection." : "Post saved to your collection.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This post could not be saved.");
    } finally { setModerationBusy(null); }
  }

  async function handleEditPost(postId: string, currentBody: string) {
    const next = window.prompt("Edit your post:", currentBody);
    if (next === null || next.trim() === currentBody.trim()) return;
    setModerationBusy(postId);
    try {
      await updateSocialPost(postId, next);
      setPosts((items) => items.map((post) => post.id === postId ? { ...post, body: next.trim(), updated_at: new Date().toISOString() } as FeedPost : post));
      setNotice("Your post has been updated.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your post could not be updated."); }
    finally { setModerationBusy(null); }
  }

  async function handleDeletePost(postId: string) {
    if (!window.confirm("Delete this post permanently? Its comments and reactions may also be removed.")) return;
    setModerationBusy(postId);
    try {
      await deleteSocialPost(postId);
      setPosts((items) => items.filter((post) => post.id !== postId));
      setSavedIds((items) => items.filter((id) => id !== postId));
      setNotice("Your post has been deleted.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your post could not be deleted."); }
    finally { setModerationBusy(null); }
  }

  async function handleBlockUser(targetId: string, displayName: string) {
    if (!user) { onSignIn(); return; }
    if (!window.confirm("Block " + displayName + "? Their posts will be hidden from your feed.")) return;
    setModerationBusy(targetId);
    try {
      await blockStrimmerUser(targetId, user.id);
      setPosts((items) => items.filter((post) => post.author_id !== targetId));
      setBlockedUsers((items) => items.some((item) => item.id === targetId) ? items : [...items, { id: targetId, display_name: displayName, username: null, avatar_url: null }]);
      setNotice(displayName + " has been blocked. Their posts are hidden from your feed and private messages between both accounts are blocked.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "This account could not be blocked."); }
    finally { setModerationBusy(null); }
  }

  async function handleUnblockUser(targetId: string) {
    if (!user) { onSignIn(); return; }
    setModerationBusy(targetId);
    try {
      await unblockStrimmerUser(targetId, user.id);
      setBlockedUsers((items) => items.filter((item) => item.id !== targetId));
      setNotice("Account unblocked. Their public posts may appear in your feed again.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "This account could not be unblocked."); }
    finally { setModerationBusy(null); }
  }

  async function handleReportUser(targetId: string, displayName: string, postId: string) {
    if (!user) { onSignIn(); return; }
    const choice = window.prompt("Report " + displayName + " for:\n1. Spam\n2. Harassment\n3. Impersonation\n4. Inappropriate content\n5. Other", "1");
    if (!choice) return;
    const reasons = { "1": "spam", "2": "harassment", "3": "impersonation", "4": "inappropriate", "5": "other" } as const;
    const reason = reasons[choice.trim() as keyof typeof reasons];
    if (!reason) { setError("Choose a report reason from 1 to 5."); return; }
    const details = window.prompt("Add details for the moderation team (optional):", "Reported from post " + postId) ?? "";
    setModerationBusy(targetId);
    try {
      await reportStrimmerUser(targetId, user.id, reason, details || "Reported from public post " + postId, postId);
      setNotice("Report submitted. The moderation team can review it.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your report could not be submitted."); }
    finally { setModerationBusy(null); }
  }

  async function handleCommentLike(commentId: string) {
    if (!user) { onSignIn(); return; }
    const current = commentLikes[commentId] ?? { count: 0, liked: false };
    try {
      await setPostCommentLike(commentId, user.id, !current.liked);
      setCommentLikes((items) => ({
        ...items,
        [commentId]: { count: Math.max(0, current.count + (current.liked ? -1 : 1)), liked: !current.liked },
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your comment like could not be saved.");
    }
  }

  async function handleEditComment(comment: FeedComment) {
    const next = window.prompt("Edit your comment:", comment.body);
    if (next === null || next.trim() === comment.body.trim()) return;
    try {
      await updatePostComment(comment.id, next);
      setComments((items) => ({ ...items, [comment.post_id]: (items[comment.post_id] ?? []).map((row) => row.id === comment.id ? { ...row, body: next.trim() } : row) }));
      setNotice("Comment updated.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Comment could not be updated."); }
  }

  async function handleDeleteComment(comment: FeedComment) {
    if (!window.confirm("Delete this comment?")) return;
    try {
      const currentRows = comments[comment.post_id] ?? [];
      const removedIds = new Set<string>([comment.id]);
      let foundDescendant = true;
      while (foundDescendant) {
        foundDescendant = false;
        for (const row of currentRows) {
          if (row.parent_comment_id && removedIds.has(row.parent_comment_id) && !removedIds.has(row.id)) {
            removedIds.add(row.id);
            foundDescendant = true;
          }
        }
      }
      await deletePostComment(comment.id);
      setComments((items) => ({ ...items, [comment.post_id]: (items[comment.post_id] ?? []).filter((row) => !removedIds.has(row.id)) }));
      setCommentLikes((items) => Object.fromEntries(Object.entries(items).filter(([id]) => !removedIds.has(id))));
      setEngagement((items) => {
        const current = items[comment.post_id] ?? { likes: 0, loves: 0, reactions: {}, comments: 0, myReaction: null };
        return { ...items, [comment.post_id]: { ...current, comments: Math.max(0, current.comments - removedIds.size) } };
      });
      setNotice("Comment and its replies deleted.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Comment could not be deleted."); }
  }

  async function handleReaction(postId: string, reaction: PostReaction) {
    if (!user) { onSignIn(); return; }
    const current = engagement[postId]?.myReaction ?? null;
    const next = current === reaction ? null : reaction;
    try {
      await setPostReaction(postId, user.id, next);
      setEngagement((items) => {
        const item = items[postId] ?? { likes: 0, loves: 0, reactions: {}, comments: 0, myReaction: null };
        const likes = item.likes - (current === "like" ? 1 : 0) + (next === "like" ? 1 : 0);
        const loves = item.loves - (current === "love" ? 1 : 0) + (next === "love" ? 1 : 0);
        const reactions = { ...(item.reactions ?? {}) };
        if (current) reactions[current] = Math.max(0, (reactions[current] ?? 0) - 1);
        if (next) reactions[next] = (reactions[next] ?? 0) + 1;
        return { ...items, [postId]: { ...item, likes, loves, reactions, myReaction: next } };
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your reaction could not be saved.");
    }
  }

  function startReactionGesture(postId: string, event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const previous = reactionGestureRef.current;
    if (previous?.timer !== null && previous?.timer !== undefined) window.clearTimeout(previous.timer);
    const gesture = { postId, timer: null as number | null, opened: false, hovered: null as PostReaction | null };
    reactionGestureRef.current = gesture;
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Pointer capture is optional on older browsers. */ }
    gesture.timer = window.setTimeout(() => {
      if (reactionGestureRef.current !== gesture) return;
      gesture.opened = true;
      setOpenReactionPost(postId);
      setHoveredReaction(null);
    }, 280);
  }

  function moveReactionGesture(event: ReactPointerEvent<HTMLButtonElement>) {
    const gesture = reactionGestureRef.current;
    if (!gesture?.opened) return;
    const option = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-reaction-option]");
    const value = option?.dataset.reactionOption as PostReaction | undefined;
    gesture.hovered = value ?? null;
    setHoveredReaction(value ?? null);
  }

  function finishReactionGesture(postId: string) {
    const gesture = reactionGestureRef.current;
    if (!gesture || gesture.postId !== postId) return;
    if (gesture.timer !== null) window.clearTimeout(gesture.timer);
    reactionGestureRef.current = null;
    if (!gesture.opened) return;
    suppressReactionClickRef.current = true;
    const selected = gesture.hovered ?? "like";
    void handleReaction(postId, selected);
    setOpenReactionPost(null);
    setHoveredReaction(null);
    window.setTimeout(() => { suppressReactionClickRef.current = false; }, 0);
  }

  function cancelReactionGesture() {
    const gesture = reactionGestureRef.current;
    if (gesture?.timer !== null && gesture?.timer !== undefined) window.clearTimeout(gesture.timer);
    reactionGestureRef.current = null;
    setOpenReactionPost(null);
    setHoveredReaction(null);
  }

  async function toggleComments(postId: string) {
    if (openComments === postId) { setOpenComments(null); return; }
    setOpenComments(postId);
    if (comments[postId]) return;
    try {
      const rows = await getPostComments(postId);
      setComments((items) => ({ ...items, [postId]: rows }));
      const likes = await getPostCommentLikes(rows.map((row) => row.id), user?.id);
      setCommentLikes((items) => ({ ...items, ...likes }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Comments could not be loaded.");
    }
  }

  async function handleComment(postId: string, parentCommentId: string | null = null) {
    if (!user) { onSignIn(); return; }
    const draftKey = postId + ":" + (parentCommentId ?? "root");
    const body = commentDrafts[draftKey] ?? "";
    setCommentBusy(true);
    try {
      const created = await addPostComment(postId, user.id, body, parentCommentId);
      setComments((items) => ({ ...items, [postId]: [...(items[postId] ?? []), created] }));
      setCommentDrafts((items) => ({ ...items, [draftKey]: "" }));
      setReplyTarget(null);
      setEngagement((items) => {
        const current = items[postId] ?? { likes: 0, loves: 0, comments: 0, myReaction: null };
        return { ...items, [postId]: { ...current, comments: current.comments + 1 } };
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your comment could not be published.");
    } finally {
      setCommentBusy(false);
    }
  }

  async function handlePublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    setPublishing(true);
    setError("");
    setNotice("");
    try {
      const created = await publishPost(user.id, body, mediaFile);
      setPosts((current) => [created, ...current]);
      setBody("");
      setMediaFile(null);
      const picker = document.getElementById("social-post-media") as HTMLInputElement | null;
      if (picker) picker.value = "";
      setNotice("Your post is now published.");
    } catch (cause) {
      setError(cause instanceof TypeError && /fetch/i.test(cause.message) ? "Strimmer could not reach its publishing server. Your draft is still here — check your connection and tap Publish again." : cause instanceof Error ? cause.message : "Your post could not be published.");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <main className="social-feed-page gb-surface">
      <section className="feed-top" aria-label="Feed">
        <p className="feed-tagline"><span>Connect. Create.</span> <em>Grow Together!</em></p>
        <nav className="feed-tabs" aria-label="Feed sections">
          <Link to="/" className="feed-tab is-on" aria-current="page">Home</Link>
          <Link to="/discover" className="feed-tab">People</Link>
          <span className="feed-tab is-soon" aria-disabled="true" title="Groups coming soon">Groups</span>
          <Link to="/discover" className="feed-tab">Explore</Link>
        </nav>
      </section>

      <section className="social-feed-column" aria-label="Social feed">
        <section className="social-self-profile">
          <div className="social-self-avatar">{profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : (profile?.display_name || user?.email || "S").slice(0, 1).toUpperCase()}</div>
          <div className="social-self-copy"><strong>{profile?.display_name || user?.email?.split("@")[0] || "Welcome to Strimmer"}</strong><span>{profile?.username ? "@" + profile.username : user ? "Complete your public profile" : "Browse the creative community"}</span></div>
          {user ? <Link to="/profile" className="social-self-action icon-action" aria-label="Open your profile" title="Your profile"><UserRound size={17} /><ArrowUpRight size={13} /></Link> : <button type="button" className="social-self-action icon-action" onClick={onSignIn} aria-label="Sign in" title="Sign in"><UserRound size={17} /></button>}
        </section>
        <StatusRail user={user} profile={profile} />
        <section className="social-discovery-panel" aria-label="Search and trending topics">
          <form className="social-discovery-search" onSubmit={(event) => void handleSocialSearch(event)}>
            <Search size={18} />
            <input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search posts, people or #hashtags" maxLength={60} aria-label="Search Strimmer" />
            <button type="submit" className="button button-gold" disabled={!searchTerm.trim() || loading}>Search</button>
          </form>
          {trendingTags.length > 0 && <div className="social-trending-tags"><span><TrendingUp size={14}/> Trending</span>{trendingTags.slice(0,8).map((tag) => <button type="button" key={tag.hashtag} onClick={() => { setSearchTerm("#"+tag.hashtag); void handleSocialSearch(undefined,"#"+tag.hashtag); }}>#{tag.hashtag}</button>)}</div>}
          {feedView === "search" && <div className="social-search-people"><strong>People</strong>{searchProfiles.length === 0 ? <span className="identity-muted">No matching profiles.</span> : searchProfiles.map((person) => <Link key={person.id} to={"/discover?profile="+person.id} className="social-search-person"><span className="social-comment-avatar">{person.avatar_url ? <img src={person.avatar_url} alt="" /> : (person.display_name || "S").slice(0,1).toUpperCase()}</span><span><b>{person.display_name || "Strimmer member"}</b><small>{person.username ? "@"+person.username : "Member"}</small></span></Link>)}</div>}
        </section>
        <form className="social-composer" onSubmit={(event) => void handlePublish(event)}>
          <div className="social-composer-avatar">
            {profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : (profile?.display_name || user?.email || "S").slice(0, 1).toUpperCase()}
          </div>
          <div className="social-composer-main">
            <label htmlFor="social-post-body">{user ? `Share something, ${profile?.display_name || "creator"}…` : "Join the conversation…"}</label>
            <textarea
              id="social-post-body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              maxLength={5000}
              rows={4}
              placeholder="What's on your mind?"
              disabled={!user || publishing}
            />
            <div className="social-composer-media-tools">
              <Link to="/live/create" className="social-composer-tool" aria-label="Go live"><LiveVideoIcon size={20} aria-hidden="true" /><span>Live video</span></Link>
              <label className="social-media-picker social-composer-tool" htmlFor="social-post-media" title="Add photo or video" aria-label="Add photo or video"><ImagePlus size={20} aria-hidden="true" /><span>Photo/video</span></label>
              <input id="social-post-media" type="file" accept="image/*,video/*" disabled={!user || publishing} onChange={(event) => setMediaFile(event.target.files?.[0] ?? null)} />
              {mediaFile && <figure className="social-media-preview">{mediaPreview && (mediaFile.type.startsWith("video/") ? <video src={mediaPreview} muted playsInline controls /> : <img src={mediaPreview} alt="Selected photo, ready to post" />)}<figcaption><span>{mediaFile.type.startsWith("video/") ? "Video preview" : "Photo preview"}</span><small>{(mediaFile.size / (1024 * 1024)).toFixed(1)} MB</small></figcaption><button type="button" className="icon-action" aria-label="Remove selected media" title="Remove selected media" onClick={() => { setMediaFile(null); const picker = document.getElementById("social-post-media") as HTMLInputElement | null; if (picker) picker.value = ""; }}><X size={15} /></button></figure>}
            </div>
            <div className="social-composer-footer">
              <span>{body.length.toLocaleString()} / 5,000</span>
              {user ? (
                <button className="button button-gold" type="submit" disabled={publishing || (!body.trim() && !mediaFile)}>
                  {publishing ? <><RefreshCw size={17} className="spin-icon" /> <span>Publishing</span></> : <><Send size={17} /> <span>Publish</span></>}
                </button>
              ) : (
                <button className="button button-gold" type="button" onClick={onSignIn} aria-label="Sign in to publish" title="Sign in to publish"><UserRound size={17} /> <span>Sign in to post</span></button>
              )}
            </div>
          </div>
        </form>

        {error && <p className="global-error" role="alert">{error}</p>}
        {notice && <p className="social-notice" role="status">{notice}</p>}

        <div className="social-feed-toolbar">
          <div className="social-feed-tabs" role="tablist" aria-label="Feed views">
            <button type="button" role="tab" aria-selected={feedView === "latest"} className={feedView === "latest" ? "social-feed-tab is-active" : "social-feed-tab"} onClick={() => setFeedView("latest")}>Latest</button>
            <button type="button" role="tab" aria-selected={feedView === "following"} className={feedView === "following" ? "social-feed-tab is-active" : "social-feed-tab"} onClick={() => { if (!user) { onSignIn(); return; } setFeedView("following"); }}>Following <span>{followingIds.length}</span></button>
            <button type="button" role="tab" aria-selected={feedView === "saved"} className={feedView === "saved" ? "social-feed-tab is-active" : "social-feed-tab"} onClick={() => { if (!user) { onSignIn(); return; } setFeedView("saved"); }}>Saved <span>{savedIds.length}</span></button>
            <button type="button" role="tab" aria-selected={feedView === "blocked"} className={feedView === "blocked" ? "social-feed-tab is-active" : "social-feed-tab"} onClick={() => { if (!user) { onSignIn(); return; } setFeedView("blocked"); }}>Blocked <span>{blockedUsers.length}</span></button>
          </div>
          <button className="icon-button" type="button" onClick={() => { if (feedView === "blocked" && user) void getBlockedStrimmerUsers(user.id).then(setBlockedUsers); else void refresh(); }} disabled={loading || (feedView === "saved" && !savedLoaded) || (feedView === "blocked" && !blockedLoaded)} aria-label="Refresh feed" title="Refresh"><RefreshCw size={17} className={loading ? "spin-icon" : ""} /></button>
        </div>

        {feedView === "blocked" ? (
          <section className="social-blocked-list" aria-label="Blocked accounts">
            {!blockedLoaded ? <p className="identity-muted">Loading blocked accounts…</p> : blockedUsers.length === 0 ? <div className="social-empty"><h3>No blocked accounts.</h3><p>Accounts you block will appear here. You can unblock them at any time.</p></div> : blockedUsers.map((member) => <article className="social-blocked-user" key={member.id}><span className="social-comment-avatar">{member.avatar_url ? <img src={member.avatar_url} alt="" /> : (member.display_name || "S").slice(0,1).toUpperCase()}</span><span><strong>{member.display_name || "Strimmer member"}</strong><small>{member.username ? "@" + member.username : "Blocked account"}</small></span><button className="button button-outline" type="button" disabled={moderationBusy === member.id} onClick={() => void handleUnblockUser(member.id)}>{moderationBusy === member.id ? "Please wait…" : "Unblock"}</button></article>)}
          </section>
        ) : loading ? <p className="identity-muted">Loading the community feed…</p> : posts.length === 0 ? (
          <div className="social-empty"><h3>{feedView === "saved" ? "No saved posts yet." : feedView === "following" ? "Your Following feed is quiet." : feedView === "search" ? "No matching posts found." : "The feed starts here."}</h3><p>{feedView === "saved" ? "Save posts from Latest and they will appear here." : feedView === "following" ? "Follow creators in Discover to see their public posts here." : feedView === "search" ? "Try another name, keyword or hashtag." : "Be among the first to share something with the Strimmer community."}</p></div>
        ) : (
          <div className="social-post-list">
            {posts.map((post) => {
              const author = post.profiles;
              const postComments = comments[post.id] ?? [];
              const rootComments = postComments.filter((comment) => !comment.parent_comment_id);
              const commentSort = commentSorts[post.id] ?? "top";
              const sortedRootComments = [...rootComments].sort((a, b) => commentSort === "newest"
                ? new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
                : (commentLikes[b.id]?.count ?? 0) - (commentLikes[a.id]?.count ?? 0) || new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
              const activeReplyId = replyTarget?.postId === post.id ? replyTarget?.commentId ?? null : null;
              const renderComment = (comment: FeedComment, depth = 0): ReactNode => (
                <div className="social-comment-thread" key={comment.id} style={{ marginLeft: depth ? Math.min(depth * 18, 54) : 0 }}>
                  <div className="social-comment">
                    <div className="social-comment-avatar">{comment.profiles?.avatar_url ? <img src={comment.profiles.avatar_url} alt="" /> : (comment.profiles?.display_name || "S").slice(0, 1).toUpperCase()}</div>
                    <div className="social-comment-content">
                      <strong>{comment.profiles?.display_name || "Strimmer member"}</strong>
                      <p><SocialRichText text={comment.body} /></p>
                      <div className="social-comment-actions">
                        <button type="button" className="social-comment-reply" onClick={() => setReplyTarget({ postId: post.id, commentId: comment.id, displayName: comment.profiles?.display_name || "this member" })}><Reply size={14} /> Reply</button>
                        <button type="button" className={commentLikes[comment.id]?.liked ? "social-comment-like is-liked" : "social-comment-like"} onClick={() => void handleCommentLike(comment.id)} aria-pressed={Boolean(commentLikes[comment.id]?.liked)} aria-label={commentLikes[comment.id]?.liked ? "Unlike comment" : "Like comment"}><Heart size={14} fill={commentLikes[comment.id]?.liked ? "currentColor" : "none"} /><span>Like</span>{(commentLikes[comment.id]?.count ?? 0) > 0 && <span className="social-comment-like-count">{commentLikes[comment.id]!.count}</span>}</button>
                      </div>
                      {user?.id === comment.author_id && <span className="social-comment-owner-actions"><button type="button" onClick={() => void handleEditComment(comment)} aria-label="Edit comment" title="Edit comment"><Pencil size={13} /></button><button type="button" onClick={() => void handleDeleteComment(comment)} aria-label="Delete comment" title="Delete comment"><Trash2 size={13} /></button></span>}
                    </div>
                  </div>
                  {postComments.filter((child) => child.parent_comment_id === comment.id).map((child) => renderComment(child, depth + 1))}
                </div>
              );
              return (
                <article className="social-post-card" id={"post-" + post.id} key={post.id}>
                  <div className="social-post-author">
                    <Link className="social-post-author-link" to={author?.id ? `/discover?profile=${author.id}` : "/discover"}>
                      <span className="social-post-avatar">
                        {author?.avatar_url ? <img src={author.avatar_url} alt="" /> : (author?.display_name || "S").slice(0, 1).toUpperCase()}
                      </span>
                      <span className="social-post-author-copy">
                        <strong>{author?.display_name || "Strimmer member"}</strong>
                        <span>{author?.username ? `@${author.username}` : "Community member"} · <time dateTime={post.created_at}>{formatPostDate(post.created_at)}</time></span>
                      </span>
                    </Link>
                    {user && author?.id && author.id !== user.id && <Link className="social-post-message-link" to={`/messages?to=${author.id}`} aria-label="Send a message" title="Message this creator"><Send size={16} /></Link>}
                    <details className="social-post-more">
                      <summary aria-label="More post options" title="More options"><MoreHorizontal size={19} /></summary>
                      <div className="social-post-more-menu">
                        {user?.id === post.author_id ? <>
                          <button type="button" onClick={() => void handleEditPost(post.id, post.body)}><Pencil size={14} /> Edit post</button>
                          <button type="button" className="is-danger" onClick={() => void handleDeletePost(post.id)}><Trash2 size={14} /> Delete post</button>
                        </> : user ? <>
                          <button type="button" onClick={() => void handleReportUser(post.author_id, author?.display_name || "this member", post.id)}><Flag size={14} /> Report account</button>
                          <button type="button" className="is-danger" onClick={() => void handleBlockUser(post.author_id, author?.display_name || "this member")}><Ban size={14} /> Block account</button>
                        </> : <button type="button" onClick={onSignIn}><UserRound size={14} /> Sign in for more options</button>}
                      </div>
                    </details>
                  </div>
                  {post.body && <p className="social-post-body"><SocialRichText text={post.body} /></p>}
                  {post.media_url && post.media_type === "image" && <img className="social-post-media" src={post.media_url} alt="Image shared in post" loading="lazy" />}
                  {post.media_url && post.media_type === "video" && <video className="social-post-media" src={post.media_url} controls playsInline preload="metadata" />}
                  {post.creation?.file_url && (() => {
                    const mime = post.creation.mime_type || "";
                    const fileName = post.creation.file_name || post.creation.title;
                    if (mime === "text/html" || fileName.toLowerCase().endsWith(".html") || fileName.toLowerCase().endsWith(".htm")) {
                      return <section className="social-linked-creation"><div className="social-linked-creation-heading"><strong>{post.creation.title}</strong><span>{post.creation.category}</span></div><HtmlStoryFrame src={post.creation.file_url} title={post.creation.title} /></section>;
                    }
                    if (mime === "application/pdf" || fileName.toLowerCase().endsWith(".pdf")) {
                      return <section className="social-linked-creation"><div className="social-linked-creation-heading"><strong>{post.creation.title}</strong><span>{post.creation.category}</span></div><iframe className="social-document-frame" src={post.creation.file_url} title={post.creation.title} loading="lazy" /></section>;
                    }
                    if (mime.startsWith("audio/")) return <section className="social-linked-creation"><strong>{post.creation.title}</strong><audio className="social-audio-player" src={post.creation.file_url} controls preload="metadata" /></section>;
                    if (mime.startsWith("image/")) return <img className="social-post-media" src={post.creation.file_url} alt={post.creation.title} loading="lazy" />;
                    return <a className="social-creation-file-link" href={post.creation.file_url} target="_blank" rel="noreferrer">Open {post.creation.category.toLowerCase()} · {post.creation.title} ↗</a>;
                  })()}
                  <div className="social-post-reaction-summary" aria-label="Post reactions">
                    {(() => {
                      const counts = engagement[post.id]?.reactions ?? {};
                      const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
                      const icons = [{value:"like",emoji:"👍"},{value:"love",emoji:"❤️"},{value:"laugh",emoji:"😂"},{value:"wow",emoji:"😮"},{value:"sad",emoji:"😢"},{value:"angry",emoji:"😡"}] as const;
                      return total > 0 ? <><span className="social-reaction-stack">{icons.filter((item) => (counts[item.value] ?? 0) > 0).sort((a,b) => (counts[b.value] ?? 0) - (counts[a.value] ?? 0)).slice(0,3).map((item) => <span key={item.value}>{item.emoji}</span>)}</span><span>{total.toLocaleString()}</span></> : null;
                    })()}
                    {(engagement[post.id]?.comments ?? 0) > 0 && <span className="social-post-counts">{(engagement[post.id]?.comments ?? 0).toLocaleString()} comments</span>}
                  </div>
                  <div className="social-post-actions social-post-reaction-actions">
                    <div className="social-reaction-control">
                      <button type="button" className={engagement[post.id]?.myReaction ? "social-action is-active" : "social-action"} onPointerDown={(event) => startReactionGesture(post.id, event)} onPointerMove={moveReactionGesture} onPointerUp={() => finishReactionGesture(post.id)} onPointerCancel={cancelReactionGesture} onClick={() => { if (suppressReactionClickRef.current) { suppressReactionClickRef.current = false; return; } void handleReaction(post.id, engagement[post.id]?.myReaction ?? "like"); }} aria-label="Like post. Press and hold, then slide to choose a reaction." aria-pressed={Boolean(engagement[post.id]?.myReaction)}>
                        <span aria-hidden="true">{engagement[post.id]?.myReaction && engagement[post.id]?.myReaction !== "like" ? ({love:"❤️",laugh:"😂",wow:"😮",sad:"😢",angry:"😡"} as const)[engagement[post.id]!.myReaction as "love" | "laugh" | "wow" | "sad" | "angry"] : <ThumbsUp size={18} />}</span>
                        <span>{engagement[post.id]?.myReaction ? ({like:"Like",love:"Love",laugh:"Haha",wow:"Wow",sad:"Sad",angry:"Angry"} as const)[engagement[post.id]!.myReaction!] : "Like"}</span>
                      </button>
                      {openReactionPost === post.id && <div className="social-reaction-picker" role="group" aria-label="Slide to choose your reaction">
                        {([{value:"like",emoji:"👍",label:"Like"},{value:"love",emoji:"❤️",label:"Love"},{value:"laugh",emoji:"😂",label:"Haha"},{value:"wow",emoji:"😮",label:"Wow"},{value:"sad",emoji:"😢",label:"Sad"},{value:"angry",emoji:"😡",label:"Angry"}] as const).map((reaction) => <button key={reaction.value} type="button" data-reaction-option={reaction.value} className={engagement[post.id]?.myReaction === reaction.value || hoveredReaction === reaction.value ? "is-selected" : ""} onClick={() => { void handleReaction(post.id, reaction.value); setOpenReactionPost(null); }} aria-label={reaction.label} title={reaction.label}>{reaction.emoji}</button>)}
                      </div>}
                    </div>
                    <button type="button" className="social-action" onClick={() => void toggleComments(post.id)} aria-label="View comments" title="Comment"><MessageCircle size={17} /><span>{engagement[post.id]?.comments ?? 0}</span></button>
                    <button type="button" className="social-action" onClick={() => void handleShare(post.id, post.body || "A post on Strimmer")} aria-label="Share post" title="Share post"><Share2 size={17} /><span>Share</span></button>
                    <button type="button" className={savedIds.includes(post.id) ? "social-save-action is-saved" : "social-save-action"} onClick={() => void handleSavePost(post.id)} disabled={moderationBusy === post.id} aria-pressed={savedIds.includes(post.id)}><Bookmark size={16} /> {savedIds.includes(post.id) ? "Saved" : "Save post"}</button>
                  </div>
                  {openComments === post.id && (
                    <div className="social-comments">
                      <div className="social-comments-heading"><h3>Comments</h3><div className="social-comment-sort" role="group" aria-label="Sort comments"><button type="button" className={commentSort === "top" ? "is-active" : ""} onClick={() => setCommentSorts((items) => ({ ...items, [post.id]: "top" }))} aria-pressed={commentSort === "top"}>Top</button><button type="button" className={commentSort === "newest" ? "is-active" : ""} onClick={() => setCommentSorts((items) => ({ ...items, [post.id]: "newest" }))} aria-pressed={commentSort === "newest"}>Newest</button></div></div>
                      {sortedRootComments.map((comment) => renderComment(comment))}
                      {postComments.length === 0 && <p className="identity-muted">No comments yet. Start the conversation.</p>}
                      {activeReplyId && replyTarget && <div className="social-reply-context"><span>Replying to <strong>{replyTarget.displayName}</strong></span><button type="button" className="icon-action" onClick={() => setReplyTarget(null)} aria-label="Cancel reply"><X size={14} /></button></div>}
                      <div className="social-comment-compose">
                        <input
                          value={commentDrafts[post.id + ":" + (activeReplyId ?? "root")] ?? ""}
                          maxLength={2000}
                          onChange={(event) => {
                            const draftKey = post.id + ":" + (activeReplyId ?? "root");
                            setCommentDrafts((items) => ({ ...items, [draftKey]: event.target.value }));
                          }}
                          placeholder={activeReplyId ? "Write a reply…" : "Write a comment…"}
                        />
                        <button className="button button-gold" type="button" disabled={commentBusy || !(commentDrafts[post.id + ":" + (activeReplyId ?? "root")] ?? "").trim()} onClick={() => void handleComment(post.id, activeReplyId)}>{commentBusy ? <RefreshCw size={17} className="spin-icon" /> : <Send size={17} />}</button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
