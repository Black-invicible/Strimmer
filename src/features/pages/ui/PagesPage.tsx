import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, BadgeCheck, Bell, Briefcase, Building2, Check, Plus, Search, Sparkles, Trash2, Users } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { createPage, createPagePost, deletePagePost, listFeedPosts, listPages, setPageFollow, type PagePost, type StrimmerPage } from "../data/pages-service";
import "../../../shared/ui/gold-black.css";
import "./pages.css";

const CATEGORIES = ["Business", "Religion", "Study", "Creators", "Music", "Entertainment"];
type Tab = "feed" | "discover" | "categories" | "mine";

/** Strimmer Pages: business, faith, study and creator pages, followed by members. Always dark gold. */
export function PagesPage({ user, onBack }: { user: User | null; onBack?: () => void }) {
  const [pages, setPages] = useState<StrimmerPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("feed");
  const [feed, setFeed] = useState<PagePost[]>([]);
  const [postPageId, setPostPageId] = useState("");
  const [postBody, setPostBody] = useState("");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [form, setForm] = useState({ name: "", category: CATEGORIES[0], description: "" });

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const rows = await listPages(user?.id ?? null);
      setPages(rows);
      try { setFeed(await listFeedPosts(rows, user?.id ?? null)); } catch { setFeed([]); }
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Pages could not be loaded."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); }, [user?.id]);

  const needle = query.trim().toLowerCase();
  const matching = useMemo(() => pages.filter((page) => !needle || page.name.toLowerCase().includes(needle) || page.category.toLowerCase().includes(needle)), [pages, needle]);
  const mine = pages.filter((page) => user && page.owner_id === user.id);
  const grouped = useMemo(() => CATEGORIES.map((category) => ({ category, items: matching.filter((page) => page.category === category) })).filter((group) => group.items.length), [matching]);

  async function toggleFollow(page: StrimmerPage) {
    if (!user) { setError("Sign in to follow pages."); return; }
    setBusyId(page.id);
    setError("");
    try {
      await setPageFollow(page.id, user.id, !page.following);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update following.");
    } finally {
      setBusyId("");
    }
  }

  const owned = pages.filter((page) => user && page.owner_id === user.id);

  async function publishPost(event: FormEvent) {
    event.preventDefault();
    if (!user) { setError("Sign in to post."); return; }
    const target = postPageId || owned[0]?.id;
    if (!target || !postBody.trim()) return;
    setError("");
    try {
      await createPagePost(target, user.id, postBody.trim());
      setPostBody("");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The post could not be published.");
    }
  }

  async function removePost(postId: string) {
    setError("");
    try { await deletePagePost(postId); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "The post could not be deleted."); }
  }

  async function submitPage(event: FormEvent) {
    event.preventDefault();
    if (!user) { setError("Sign in to create a page."); return; }
    setError("");
    try {
      await createPage(user.id, { name: form.name.trim(), category: form.category, description: form.description.trim() });
      setForm({ name: "", category: CATEGORIES[0], description: "" });
      setCreating(false);
      setTab("mine");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The page could not be created.");
    }
  }

  const PageCard = ({ page }: { page: StrimmerPage }) => (
    <article className="pg-card">
      <div className="pg-card-cover" style={page.cover_url ? { backgroundImage: `url("${page.cover_url}")` } : undefined} />
      <div className="pg-card-face">{page.avatar_url ? <img src={page.avatar_url} alt="" /> : page.name.slice(0, 1).toUpperCase()}</div>
      <strong>{page.name}</strong>
      <small>{page.category} · {page.followers.toLocaleString()} followers</small>
      {user && page.owner_id !== user.id && (
        <button type="button" className={page.following ? "pg-follow is-on" : "pg-follow"} onClick={() => void toggleFollow(page)} disabled={busyId === page.id} aria-pressed={page.following}>
          {page.following ? <><Check size={14} aria-hidden="true" /> Following</> : <><Plus size={14} aria-hidden="true" /> Follow</>}
        </button>
      )}
    </article>
  );

  return <main className="pg-page gb-dark">
    <header className="pg-top">
      {onBack ? <button type="button" className="pg-round" onClick={onBack} aria-label="Back"><ArrowLeft size={20} aria-hidden="true" /></button>
        : <Link to="/" className="pg-round" aria-label="Back"><ArrowLeft size={20} aria-hidden="true" /></Link>}
      <h1>Pages</h1>
      <Link to="/notifications" className="pg-round" aria-label="Notifications"><Bell size={20} aria-hidden="true" /></Link>
    </header>

    <button type="button" className="pg-create gb-shine" onClick={() => setCreating((value) => !value)} aria-expanded={creating}>
      <Plus size={22} aria-hidden="true" /> Create page <Sparkles size={20} aria-hidden="true" />
    </button>

    {creating && <form className="pg-form" onSubmit={(event) => void submitPage(event)}>
      <label>Page name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} minLength={2} maxLength={80} required /></label>
      <label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
      <label>About<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength={500} rows={3} /></label>
      <button type="submit" className="pg-submit gb-shine">Create</button>
    </form>}

    <label className="pg-search"><Search size={18} aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search pages" aria-label="Search pages" /></label>

    <nav className="pg-tabs" aria-label="Pages sections">
      <button type="button" className={tab === "feed" ? "is-on" : ""} onClick={() => setTab("feed")}>Feed</button>
      <button type="button" className={tab === "discover" ? "is-on" : ""} onClick={() => setTab("discover")}>Discover</button>
      <button type="button" className={tab === "categories" ? "is-on" : ""} onClick={() => setTab("categories")}>Categories</button>
      <button type="button" className={tab === "mine" ? "is-on" : ""} onClick={() => setTab("mine")}>Your pages</button>
    </nav>

    {error && <p className="pg-notice" role="alert">{error}</p>}
    {loading && <p className="pg-notice" role="status">Loading pages…</p>}

    {!loading && tab === "feed" && <section className="pg-feed" aria-label="Pages feed">
      {owned.length > 0 && <form className="pg-composer" onSubmit={(event) => void publishPost(event)}>
        <select value={postPageId || owned[0].id} onChange={(event) => setPostPageId(event.target.value)} aria-label="Post as page">{owned.map((page) => <option key={page.id} value={page.id}>{page.name}</option>)}</select>
        <textarea value={postBody} onChange={(event) => setPostBody(event.target.value)} maxLength={1000} rows={3} placeholder="Share an update with your followers" aria-label="Post text" />
        <button type="submit" className="pg-submit gb-shine" disabled={!postBody.trim()}>Post</button>
      </form>}
      {feed.length === 0
        ? <div className="pg-empty"><Sparkles size={36} aria-hidden="true" /><strong>No posts yet</strong><span>Follow pages to see their updates here.</span></div>
        : feed.map((post) => <article key={post.id} className="pg-post">
            <header><span className="pg-post-face">{post.page_avatar ? <img src={post.page_avatar} alt="" /> : post.page_name.slice(0, 1).toUpperCase()}</span><div><strong>{post.page_name} <BadgeCheck size={14} aria-hidden="true" /></strong><small>{new Date(post.created_at).toLocaleString("en-NG")}</small></div>{user && post.author_id === user.id && <button type="button" className="pg-post-delete" onClick={() => void removePost(post.id)} aria-label="Delete post"><Trash2 size={16} aria-hidden="true" /></button>}</header>
            <p>{post.body}</p>
          </article>)}
    </section>}

    {!loading && tab === "discover" && (matching.length === 0
      ? <div className="pg-empty"><Building2 size={36} aria-hidden="true" /><strong>No pages yet</strong><span>Be the first to create one.</span></div>
      : <div className="pg-grid">{matching.map((page) => <PageCard key={page.id} page={page} />)}</div>)}

    {!loading && tab === "categories" && (grouped.length === 0
      ? <div className="pg-empty"><Briefcase size={36} aria-hidden="true" /><strong>No pages in categories yet</strong></div>
      : grouped.map((group) => <section key={group.category} className="pg-group"><h2><Users size={18} aria-hidden="true" /> {group.category}</h2><div className="pg-grid">{group.items.map((page) => <PageCard key={page.id} page={page} />)}</div></section>))}

    {!loading && tab === "mine" && (mine.length === 0
      ? <div className="pg-empty"><BadgeCheck size={36} aria-hidden="true" /><strong>You have no pages</strong><span>Create one to share your business, study or creator work.</span></div>
      : <div className="pg-grid">{mine.map((page) => <PageCard key={page.id} page={page} />)}</div>)}
  </main>;
}
