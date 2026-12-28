import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Bell, Bookmark, ChevronRight, Eye, Flame, Heart, Laugh, Search, SlidersHorizontal, Drama, Coins, Play, ShoppingBag, Sparkles } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import { getPublishedMarketplaceCreations, initializeMarketplaceCheckout } from "../../marketplace/data/marketplace-service";
import type { MarketplaceCreation } from "../../marketplace/domain/marketplace";
import "./stm-store.css";

const categories = [
  { name: "Trending", icon: Flame }, { name: "Romance", icon: Heart },
  { name: "Drama", icon: Drama }, { name: "Comedy", icon: Laugh },
  { name: "Thriller", icon: Eye }, { name: "Action", icon: Flame },
  { name: "Adventure", icon: Sparkles }, { name: "Fantasy", icon: Sparkles },
  { name: "Horror", icon: Eye }, { name: "Mystery", icon: Eye },
  { name: "Crime", icon: Eye }, { name: "Science Fiction", icon: Sparkles },
  { name: "Historical", icon: Drama }, { name: "Inspirational", icon: Heart },
  { name: "Christian", icon: Heart }, { name: "Poetry", icon: Sparkles },
  { name: "Biography", icon: Drama }, { name: "Children", icon: Heart },
  { name: "Young Adult", icon: Heart }, { name: "Non-fiction", icon: Sparkles },
  { name: "Video Stories", icon: Play }, { name: "Law & Fiction", icon: Drama },
];
type StoreStory = MarketplaceCreation & { coverUrl: string | null };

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

  const visible = useMemo(() => stories.filter((story) => {
    const q = search.trim().toLowerCase();
    const isVideo = story.mime_type?.toLowerCase().startsWith("video/") || /video/i.test(story.category);
    const genre = (story as StoreStory & { genre?: string }).genre || (story.title.toLowerCase() === "law" ? "Law & Fiction" : "");
    const categoryMatches = category === "Trending" || (category === "Video Stories" ? isVideo : (story.category + " " + genre).toLowerCase().includes(category.toLowerCase()));
    const formatMatches = format === "all" || (format === "video" ? isVideo : !isVideo);
    const textMatches = !q || [story.title, story.description, story.category, story.creator.display_name, story.creator.username ?? ""].some((v) => v.toLowerCase().includes(q));
    return categoryMatches && formatMatches && textMatches;
  }), [stories, search, category, format]);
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

  return <main className="stm-store-page">
    <header className="stm-store-header">
      <button className="stm-store-back" onClick={onBack} aria-label="Back"><ArrowLeft size={19}/></button>
      <div className="stm-store-brand"><div className="stm-store-monogram">ST</div><div><strong>STM <span>STORE</span></strong><small>Strimmer Stories Hub</small></div></div>
      <div className="stm-store-header-actions"><Link to="/wallet" className="stm-store-balance"><Coins size={17}/> {balance === null ? "STRM" : balance.toLocaleString("en-NG",{maximumFractionDigits:2})}</Link><Link to="/notifications" className="stm-store-notice" aria-label="Notifications"><Bell size={19}/></Link></div>
    </header>
    <div className="stm-store-search-row"><label className="stm-store-search"><Search size={19}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find a story…"/></label><button className="stm-store-filter" type="button" onClick={()=>setCategory("Trending")} aria-label="Reset filters"><SlidersHorizontal size={20}/></button></div>
    <div className="stm-store-format-tabs" role="group" aria-label="Story format"><button className={format==="all"?"active":""} onClick={()=>setFormat("all")}>All stories</button><button className={format==="written"?"active":""} onClick={()=>setFormat("written")}>Written stories</button><button className={format==="video"?"active":""} onClick={()=>setFormat("video")}>Video stories</button></div>
    {error && <p className="stm-store-error" role="alert">{error}</p>}
    {featured && <section className="stm-store-featured" style={featured.coverUrl ? { backgroundImage: `linear-gradient(90deg,rgba(0,0,0,.94) 0%,rgba(0,0,0,.74) 48%,rgba(0,0,0,.12) 100%),url("${featured.coverUrl}")` } : undefined}>
      <div className="stm-store-featured-copy"><span className="stm-store-kicker"><Sparkles size={13}/> {featured.mime_type?.toLowerCase().startsWith("video/") || /video/i.test(featured.category) ? "FEATURED VIDEO STORY" : "FEATURED STORY"}</span><h1>{featured.title}</h1><p>{featured.description || "A new story waiting to be discovered."}</p><small>by {(featured as StoreStory & { author_name?: string }).author_name || featured.creator.display_name || featured.creator.username || "Strimmer creator"}</small><div className="stm-store-featured-actions"><button onClick={()=>void buy(featured)} disabled={busyId===featured.id}><Play size={17} fill="currentColor"/> {busyId===featured.id?"Please wait…":featured.chapter_sale_enabled?"Read chapters":"Buy with Paystack"}</button><button className="stm-store-save" onClick={()=>setSaved(v=>v.includes(featured.id)?v.filter(x=>x!==featured.id):[...v,featured.id])} aria-label="Save story"><Bookmark size={19} fill={saved.includes(featured.id)?"currentColor":"none"}/></button></div></div>
      <span className="stm-store-feature-index">01 / {String(visible.length).padStart(2,"0")}</span>
    </section>}
    <section className="stm-store-section"><div className="stm-store-section-heading"><h2>Categories</h2><button onClick={()=>setCategory("Trending")}>See All <ChevronRight size={16}/></button></div>
      <div className="stm-store-categories">{categories.map(({name,icon:Icon})=><button key={name} className={category===name?"active":""} onClick={()=>setCategory(name)}><Icon size={17}/>{name}</button>)}</div>
    </section>
    <section className="stm-store-section"><div className="stm-store-section-heading"><h2><span>♛</span> {category==="Trending"?"Trending Stories":category+" Stories"}</h2><span className="stm-store-count">{visible.length} stories</span></div>
      {loading ? <div className="stm-store-empty">Loading stories…</div> : visible.length ? <div className="stm-store-grid">{visible.map((story)=><article className="stm-store-card" key={story.id}>
        <button className="stm-store-cover" onClick={()=>void buy(story)} style={story.coverUrl?{backgroundImage:`linear-gradient(0deg,rgba(0,0,0,.4),transparent 70%),url("${story.coverUrl}")`}:{}} aria-label={`Open ${story.title}`}><span>{story.mime_type?.toLowerCase().startsWith("video/") || /video/i.test(story.category) ? "▶ VIDEO STORY" : story.category}</span></button>
        <div className="stm-store-card-info"><h3>{story.title}</h3><p>by {(story as StoreStory & { author_name?: string }).author_name || story.creator.display_name || story.creator.username || "Strimmer creator"}</p><div className="stm-store-card-bottom"><strong><Coins size={15}/>{price(Number(story.price))}</strong><button className="stm-store-love" type="button" onClick={()=>void love(story)} disabled={loveBusyId===story.id} aria-label={likedIds.includes(story.id)?"Remove love":"Love story"}><Heart size={16} fill={likedIds.includes(story.id)?"currentColor":"none"}/> {Number((story as any).love_count||0)}</button><button onClick={()=>void buy(story)} disabled={busyId===story.id}>{busyId===story.id?"…":story.chapter_sale_enabled?"Chapters":"Buy"}</button></div></div>
      </article>)}</div> : <div className="stm-store-empty">{error ? "Stories could not be displayed." : "No published stories yet. New stories from creators will appear here."}</div>}
    </section>
    <footer className="stm-store-footer"><ShoppingBag size={16}/> STM STORE · Stories worth staying up for</footer>
  </main>;
}
