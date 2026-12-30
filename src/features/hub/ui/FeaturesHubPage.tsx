import { useEffect, useMemo, useState, type ComponentType } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen, Briefcase, Camera, Clapperboard, Crown, FileText, Film, Gavel, GraduationCap, HandHeart, Users, Sparkles, Gamepad2,
  Headset, IdCard, Info, ListChecks, Moon, Search, Settings, ShoppingBag, Sun,
} from "lucide-react";
import "../../../shared/ui/gold-black.css";
import "./hub.css";

type Icon = ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
type Tile = { id: string; label: string; icon: Icon; path?: string };

/** Tiles without a path are not built yet and show as "Soon". */
const TILES: Tile[] = [
  { id: "groups", label: "Groups", icon: Users, path: "/groups" },
  { id: "analyzer", label: "Analyzer", icon: Sparkles, path: "/analyzer" },
  { id: "bible", label: "Strimmer Bible", icon: BookOpen, path: "/bible" },
  { id: "games", label: "Games", icon: Gamepad2, path: "/games" },
  { id: "bid", label: "Bid Live", icon: Gavel, path: "/auctions" },
  { id: "study", label: "Study", icon: BookOpen, path: "/study" },
  { id: "business", label: "Business", icon: Briefcase, path: "/creator-studio" },
  { id: "religion", label: "Religion", icon: HandHeart },
  { id: "shorts", label: "Shorts", icon: Film, path: "/shorts" },
  { id: "live-studio", label: "Live Studio", icon: Camera, path: "/live/create" },
  { id: "dramas", label: "Dramas", icon: Clapperboard, path: "/movies" },
  { id: "moviebox", label: "Moviebox", icon: Clapperboard, path: "/movies" },
  { id: "personal-card", label: "Personal Card", icon: IdCard, path: "/personal-cards" },
  { id: "live-class", label: "Live Class", icon: GraduationCap },
  { id: "rules", label: "Rules", icon: ListChecks, path: "/rules" },
  { id: "about", label: "About", icon: Info, path: "/whats-new" },
  { id: "help", label: "Help Centre", icon: Headset, path: "/feedback" },
  { id: "settings", label: "Settings", icon: Settings, path: "/settings" },
  { id: "pages", label: "Pages", icon: FileText, path: "/pages" },
  { id: "marketplace", label: "Marketplace", icon: ShoppingBag, path: "/marketplace" },
];

/** Same event the rest of the app listens to, so every surface switches together. */
const THEME_EVENT = "strimmer-theme-change";
const DARK_IDS = ["dark-gold", "midnight"];

function readTheme(): string {
  return document.documentElement.dataset.strimmerTheme || "white-gold";
}

export function FeaturesHubPage() {
  const [query, setQuery] = useState("");
  const [themeId, setThemeId] = useState(readTheme);
  const isDark = DARK_IDS.includes(themeId);

  useEffect(() => {
    const sync = (event: Event) => setThemeId((event as CustomEvent<string>).detail);
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  const onToggleTheme = () => {
    const next = isDark ? "white-gold" : "dark-gold";
    document.documentElement.dataset.strimmerTheme = next;
    try { window.localStorage.setItem("strimmer-theme", next); } catch { /* storage may be unavailable */ }
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: next }));
  };
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? TILES.filter((tile) => tile.label.toLowerCase().includes(needle)) : TILES;
  }, [query]);

  return <main className="fh-page gb-surface">
    <header className="fh-top">
      <div className="fh-brand"><span className="fh-brand-mark">S</span><span>Strimmer</span></div>
      <button type="button" className="fh-icon" onClick={onToggleTheme} aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"} title={isDark ? "Light mode" : "Dark mode"}>
        {isDark ? <Sun size={20} aria-hidden={true} /> : <Moon size={20} aria-hidden={true} />}
      </button>
    </header>

    <section className="fh-title">
      <h1>All features</h1>
      <p><Crown size={16} aria-hidden={true} /> {TILES.length} tools</p>
    </section>

    <label className="fh-search">
      <Search size={18} aria-hidden={true} />
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" aria-label="Search features" />
    </label>

    {visible.length === 0 && <p className="fh-empty" role="status">No features match “{query}”.</p>}

    <nav className="fh-grid" aria-label="Features">
      {visible.map(({ id, label, icon: Icon, path }) => path
        ? <Link key={id} to={path} className="fh-tile" aria-label={label}>
            <span className="fh-tile-icon"><Icon size={30} aria-hidden={true} /></span>
            <span className="fh-tile-label">{label}</span>
          </Link>
        : <button key={id} type="button" className="fh-tile is-soon" disabled aria-label={label + ", coming soon"}>
            <span className="fh-tile-icon"><Icon size={30} aria-hidden={true} /></span>
            <span className="fh-tile-label">{label}</span>
            <span className="fh-soon">Soon</span>
          </button>)}
    </nav>
  </main>;
}
