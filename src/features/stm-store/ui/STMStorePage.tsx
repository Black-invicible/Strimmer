import { useEffect, useMemo, useState, type ComponentType } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { LucideProps } from "lucide-react";
import { ArrowLeft, Baby, Bell, Bookmark, BookOpen, Cross, Compass, Feather, Flame, Coins, Ghost, Gavel, Heart, Landmark, Laugh, Lightbulb, Library, Play, Rocket, Scale, Search, SlidersHorizontal, Drama, Sparkles, ShoppingBag, Sun, Swords, UserRound, Users, Wand2, Zap, Check } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import { getPublishedMarketplaceCreations, initializeMarketplaceCheckout } from "../../marketplace/data/marketplace-service";
import type { MarketplaceCreation } from "../../marketplace/domain/marketplace";
import "../../../shared/ui/gold-black.css";
import "./stm-store.css";
import "./stm-hub.css";

const categories: { name: string; icon: ComponentType<LucideProps> }[] = [
  { name: "Trending", icon: Flame }, { name: "Romance", icon: Heart }, { name: "Drama", icon: Drama },
  { name: "Comedy", icon: Laugh }, { name: "Thriller", icon: Zap }, { name: "Action", icon: Swords },
  { name: "Adventure", icon: Compass }, { name: "Fantasy", icon: Wand2 }, { name: "Horror", icon: Ghost },
  { name: "Mystery", icon: Search }, { name: "Crime", icon: Gavel }, { name: "Science Fiction", icon: Rocket },
  { name: "Historical", icon: Landmark }, { name: "Inspirational", icon: Sun }, { name: "Christian", icon: Cross },
  { name: "Poetry", icon: Feather }, { name: "Biography", icon: UserRound }, { name: "Children", icon: Baby },
  { name: "Young Adult", icon: Users }, { name: "Non-fiction", icon: Lightbulb }, { name: "Video Stories", icon: Play },
  { name: "Law & Fiction", icon: Scale },
];
type StoreStory = MarketplaceCreation & { coverUrl: string | null };
const storyIsVideo = (story: StoreStory) => story.mime_type?.toLowerCase().startsWith("video/") || /video/i.test(story.category);

export function STMStorePage({ onBack }: { onBack: () => void }) {
  const navigate = useNavigate();
  const [stories, setStories] = useState<StoreStory[]>([]);
  const [category, setCategory] = useState("Trending");
  const [format, setFormat] = useState<"all" | "written" | "video">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [balance, setBalance] = useState<number | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [loveBusyId, setLoveBusyId] = useState("");
  const [sort, setSort] = useState<"trending" | "new" | "price">("trending");
  const [priceFilter, setPriceFilter] = useState<"all" | "free" | "paid">("all");
  const [view, setView] = useState<"discover" | "saved">("discover");
  const [showAllCats, setShowAllCats] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    try { return JSON.parse(window.localStorage.getItem("stm-store-saved") || "[]"); } catch { return []; }
  });
  useEffect(() => {
    try { window.localStorage.setItem("stm-store-saved", JSON.stringify(bookmarks)); } catch { /* storage may be unavailable */ }
  }, [bookmarks]);
  const toggleBookmark = (id: string) => setBookmarks(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);

  useEffect(() => {
    let active = true;
    void (async () => {
      setLoading(true); setError("");
      try {
        const rows = await getPublishedMarketplaceCreations();
        const storyGenres = categories.map((item) => item.name).filter((name) => name !== "Trending" && name !== "Video Stories").join("|");
        const storyRows = rows.filter((row) => /story|ebook|novel|video/i.test(row.category) || new RegExp(storyGenres, "i").test(row.category) || row.mime_type?.toLowerCase().startsWith("video/") || row.title.toLowerCase() === "law" || row.title.toLowerCase() === "cynthia");
        const withCovers = await Promise.all(storyRows.map(async (row) => {
          if (!row.cover_image_path) return { ...row, coverUrl: null };
          if (row.cover_image_path.startsWith("https://") || row.cover_image_path.startsWith("http://")) return { ...row, coverUrl: row.cover_image_path };
          const { data } = await supabase.storage.from("strimmer-creations").createSignedUrl(row.cover_image_path, 3600);
          return { ...row, coverUrl: data?.signedUrl ?? null };
        }));
        if (active) setStories(withCovers);
        const { data: auth } = await supabase.auth.getUser();
        if (active && auth.user && storyRows.length) {
          const { data: likes } = await (supabase as any).from("strimmer_creation_likes").select("creation_id").eq("user_id", auth.user.id).in("creation_id", storyRows.map(row => row.id));
          if (active) setLikedIds((likes || []).map((item: { creation_id: string }) => item.creation_id));
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "STM Store could not load stories.");
      } finally { if (active) setLoading(false); }
    })();
    void supabase.functions.invoke("strimmer-wallet", { body: { action: "mine" } })
      .then(({ data }) => { if (active && data?.summary) setBalance(Number(data.summary.available_strm) || 0); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = stories.filter((story) => {
      const isVideoStory = storyIsVideo(story);
      const genre = (story as StoreStory & { genre?: string }).genre || (story.title.toLowerCase() === "law" ? "Law & Fiction" : "");
      const categoryMatches = category === "Trending" || (category === "Video Stories" ? isVideoStory : (story.category + " " + genre).toLowerCase().includes(category.toLowerCase()));
      const formatMatches = format === "all" || (format === "video" ? isVideoStory : !isVideoStory);
      const priceMatches = priceFilter === "all" || (priceFilter === "free" ? Number(story.price) <= 0 : Number(story.price) > 0);
      const textMatches = !q || [story.title, story.description, story.category, story.creator.display_name, story.creator.username ?? ""].some((v) => v.toLowerCase().includes(q));
      return categoryMatches && formatMatches && priceMatches && textMatches;
    });
    const loves = (story: StoreStory) => Number((story as any).love_count || 0);
    const newest = (story: StoreStory) => String((story as any).created_at || "");
    return [...filtered].sort((a, b) => {
      if (sort === "price") return Number(a.price) - Number(b.price);
      if (sort === "new") return newest(b).localeCompare(newest(a));
      return loves(b) - loves(a);
    });
  }, [stories, search, category, format, priceFilter, sort]);
  const featured = visible[0];
  const love = async (story: StoreStory) => {
    setLoveBusyId(story.id); setError("");
    try {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth.user;
      if (!user) throw new Error("Sign in to love a story.");
      const { data: prior, error: readError } = await (supabase as any).from("strimmer_creation_likes").select("id").eq("creation_id", story.id).eq("user_id", user.id).maybeSingle();
      if (readError) throw readError;
      if (prior) {
        const { error: deleteError } = await (supabase as any).from("strimmer_creation_likes").delete().eq("id", prior.id);
        if (deleteError) throw deleteError;
        setLikedIds(ids => ids.filter(id => id !== story.id));
        setStories(items => items.map(item => item.id === story.id ? { ...item, love_count: Math.max(0, Number((item as any).love_count || 0) - 1) } : item));
      } else {
        const { error: insertError } = await (supabase as any).from("strimmer_creation_likes").insert({ creation_id: story.id, user_id: user.id });
        if (insertError) throw insertError;
        setLikedIds(ids => [...ids, story.id]);
        setStories(items => items.map(item => item.id === story.id ? { ...item, love_count: Number((item as any).love_count || 0) + 1 } : item));
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save your love."); }
    finally { setLoveBusyId(""); }
  };

  const buy = async (story: StoreStory) => {
    setError("");
    if (story.chapter_sale_enabled) {
      navigate(`/marketplace?item=${encodeURIComponent(story.id)}`);
      return;
    }
    setBusyId(story.id);
    try {
      const result = await initializeMarketplaceCheckout(story.id);
      if (result.alreadyPaid) { setError("You already own this story. Open Marketplace → My purchases to access it."); return; }
      if (result.checkoutUrl) window.location.assign(result.checkoutUrl);
      else throw new Error("Secure checkout could not be prepared.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Purchase could not be started."); }
    finally { setBusyId(""); }
  };
  const price = (value: number) => value <= 0 ? "FREE" : new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);

  const author = (story: StoreStory) => (story as StoreStory & { author_name?: string }).author_name || story.creator.display_name || story.creator.username || "Strimmer creator";
  const balanceText = balance === null ? "—" : balance.toLocaleString("en-NG", { maximumFractionDigits: 2 });
  const shownCategories = showAllCats ? categories : categories.slice(0, 7);
  const savedStories = stories.filter((story) => bookmarks.includes(story.id));
  const list = view === "saved" ? savedStories : visible;
  const sorts: { id: typeof sort; label: string }[] = [{ id: "trending", label: "Trending" }, { id: "new", label: "New" }, { id: "price", label: "Price" }];
  const prices: { id: typeof priceFilter; label: string }[] = [{ id: "all", label: "All" }, { id: "free", label: "Free" }, { id: "paid", label: "Paid" }];

  return <main className="stm-hub gb-surface">
    <header className="stm-hub-top">
      <button type="button" className="stm-hub-round" onClick={onBack} aria-label="Back"><ArrowLeft size={18} aria-hidden="true" /></button>
      <div className="stm-hub-title"><strong>STM Store</strong><small>Story hub</small></div>
      <div className="stm-hub-actions">
        <Link to="/wallet" className="stm-hub-chip" aria-label={"Balance " + balanceText + " STRM"}><Coins size={14} aria-hidden="true" />{balanceText}</Link>
        <Link to="/notifications" className="stm-hub-round" aria-label="Notifications"><Bell size={18} aria-hidden="true" /></Link>
      </div>
    </header>

    <div className="stm-hub-search">
      <label className="stm-hub-field"><Search size={17} aria-hidden="true" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a story" aria-label="Find a story" /></label>
      <button type="button" className={"stm-hub-round" + (showTools ? " is-on" : "")} onClick={() => setShowTools((value) => !value)} aria-expanded={showTools} aria-label="Sort and filter"><SlidersHorizontal size={18} aria-hidden="true" /></button>
    </div>

    {showTools && <section className="stm-hub-tools" aria-label="Sort and filter">
      <div className="stm-hub-toolrow" role="group" aria-label="Sort by">
        {sorts.map((item) => <button key={item.id} type="button" className={sort === item.id ? "stm-hub-pill is-on" : "stm-hub-pill"} aria-pressed={sort === item.id} onClick={() => setSort(item.id)}>{item.label}</button>)}
      </div>
      <div className="stm-hub-toolrow" role="group" aria-label="Price">
        {prices.map((item) => <button key={item.id} type="button" className={priceFilter === item.id ? "stm-hub-pill is-on" : "stm-hub-pill"} aria-pressed={priceFilter === item.id} onClick={() => setPriceFilter(item.id)}>{item.label}{priceFilter === item.id && <Check size={12} aria-hidden="true" />}</button>)}
      </div>
    </section>}

    <nav className="stm-hub-tabs" aria-label="Hub sections">
      <button type="button" aria-pressed={view === "discover" && format === "all"} className={view === "discover" && format === "all" ? "is-on" : ""} onClick={() => { setView("discover"); setFormat("all"); }}><Compass size={18} aria-hidden="true" /><span>Discover</span></button>
      <button type="button" aria-pressed={view === "discover" && format === "written"} className={view === "discover" && format === "written" ? "is-on" : ""} onClick={() => { setView("discover"); setFormat("written"); }}><BookOpen size={18} aria-hidden="true" /><span>Read</span></button>
      <button type="button" aria-pressed={view === "discover" && format === "video"} className={view === "discover" && format === "video" ? "is-on" : ""} onClick={() => { setView("discover"); setFormat("video"); }}><Play size={18} aria-hidden="true" /><span>Watch</span></button>
      <button type="button" aria-pressed={view === "saved"} className={view === "saved" ? "is-on" : ""} onClick={() => setView("saved")}><Bookmark size={18} aria-hidden="true" /><span>Saved</span>{bookmarks.length > 0 && <i>{bookmarks.length}</i>}</button>
      <Link to="/marketplace" className="stm-hub-tab-link"><Library size={18} aria-hidden="true" /><span>Library</span></Link>
    </nav>

    {error && <p className="stm-hub-notice" role="alert">{error}</p>}

    {view === "discover" && featured && <section className="stm-hub-hero" style={featured.coverUrl ? { backgroundImage: `linear-gradient(180deg, rgba(0,0,0,.15) 0%, rgba(0,0,0,.85) 100%), url("${featured.coverUrl}")` } : undefined}>
      <span className="stm-hub-kicker"><Sparkles size={13} aria-hidden="true" />{storyIsVideo(featured) ? "Featured video" : "Featured story"}</span>
      <h2>{featured.title}</h2>
      <p>by {author(featured)}</p>
      <div className="stm-hub-hero-actions">
        <button type="button" className="stm-hub-primary" onClick={() => void buy(featured)} disabled={busyId === featured.id}>{Number(featured.price) <= 0 ? "Read free" : "Buy " + price(Number(featured.price))}</button>
        <button type="button" className="stm-hub-secondary" onClick={() => toggleBookmark(featured.id)} aria-pressed={bookmarks.includes(featured.id)}><Bookmark size={15} aria-hidden="true" />{bookmarks.includes(featured.id) ? "Saved" : "Save"}</button>
      </div>
    </section>}

    {view === "discover" && <section className="stm-hub-section" aria-label="Categories">
      <div className="stm-hub-sechead"><h2>Categories</h2><button type="button" className="stm-hub-link" onClick={() => setShowAllCats((value) => !value)}>{showAllCats ? "Less" : "All"}</button></div>
      <div className="stm-hub-cats">
        {shownCategories.map(({ name, icon: Icon }) => <button key={name} type="button" className={"stm-hub-cat" + (category === name ? " is-on" : "")} onClick={() => setCategory(name)} aria-pressed={category === name} title={name}>
          <span className="stm-hub-cat-icon"><Icon size={18} aria-hidden="true" /></span><span className="stm-hub-cat-label">{name}</span>
        </button>)}
      </div>
    </section>}

    <section className="stm-hub-section" aria-label={view === "saved" ? "Saved stories" : "Stories"}>
      <div className="stm-hub-sechead"><h2>{view === "saved" ? "Saved" : category === "Trending" ? "Trending" : category}</h2><span className="stm-hub-count">{list.length}</span></div>
      {loading ? <div className="stm-hub-grid" aria-hidden="true">{[0, 1, 2, 3].map((item) => <div key={item} className="stm-hub-skel" />)}</div>
        : list.length === 0 ? <div className="stm-hub-empty">{view === "saved" ? "Tap the bookmark on a story to keep it here." : error ? "Stories could not be displayed." : "No stories match. Try another category or filter."}</div>
        : <div className="stm-hub-grid">
          {list.map((story) => {
            const liked = likedIds.includes(story.id);
            const saved = bookmarks.includes(story.id);
            const video = storyIsVideo(story);
            return <article className="stm-hub-card" key={story.id}>
              <button type="button" className="stm-hub-cover" onClick={() => void buy(story)} style={story.coverUrl ? { backgroundImage: `url("${story.coverUrl}")` } : undefined} aria-label={"Open " + story.title}>
                <span className="stm-hub-badge">{video ? <Play size={11} aria-hidden="true" /> : <BookOpen size={11} aria-hidden="true" />}{video ? "Video" : "Read"}</span>
                <span className="stm-hub-price">{price(Number(story.price))}</span>
              </button>
              <div className="stm-hub-card-body">
                <h3>{story.title}</h3>
                <p>{author(story)}</p>
                <div className="stm-hub-card-actions">
                  <button type="button" className={"stm-hub-mini" + (liked ? " is-on" : "")} onClick={() => void love(story)} disabled={loveBusyId === story.id} aria-pressed={liked} aria-label={liked ? "Unlike" : "Like"}><Heart size={14} fill={liked ? "currentColor" : "none"} aria-hidden="true" />{Number((story as any).love_count || 0)}</button>
                  <button type="button" className={"stm-hub-mini" + (saved ? " is-on" : "")} onClick={() => toggleBookmark(story.id)} aria-pressed={saved} aria-label={saved ? "Remove from saved" : "Save story"}><Bookmark size={14} fill={saved ? "currentColor" : "none"} aria-hidden="true" /></button>
                </div>
              </div>
            </article>;
          })}
        </div>}
    </section>

    <footer className="stm-hub-footer"><ShoppingBag size={14} aria-hidden="true" /> STM Store · Stories worth staying up for</footer>
  </main>;
}
