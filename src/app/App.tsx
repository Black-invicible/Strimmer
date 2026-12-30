import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { AuthDialog, useAuth } from "../features/identity";
import { MemberQrCard } from "../features/identity/ui/MemberQrCard";
import { AnalyzerAlarmRuntime } from "../features/ai/ui/AnalyzerAlarmRuntime";









import { IncomingCalls } from "../features/calls/ui/IncomingCalls";

import { TourGuide } from "../features/tour/ui/TourGuide";


import { supabase } from "../core/lib/supabase";
import { getUnreadNotificationCount } from "../features/notifications/data/notification-service";
import { hasNativeDeviceControls, openNativeNetworkSettings, openNativeSystemSettings, setNativeDeviceBrightness, setNativeDeviceVolume } from "../shared/lib/device-controls";
import { NativeNotificationBridge } from "../features/notifications/ui/NativeNotificationBridge";
import { PlatformAnnouncementBanner } from "../features/notifications/ui/PlatformAnnouncementBanner";
import { House, LayoutGrid, Search, Play, BookOpen, ShoppingBag, Gavel, Sparkles, MessageCircle, Bell, Film, Shield, Settings as SettingsIcon, UserRound, Menu, LogOut, LogIn, Globe, Wifi, Bluetooth, Signal, Plane, Flashlight, BatteryCharging, Sun, Volume2, Cast, RotateCcw, Monitor, Smartphone, Gauge, HardDrive, Radio, X, Moon, BellOff, Wallet, Download, Camera, Mic, ScreenShare, ScanLine, Copy, Languages, Eye, EyeOff, Focus, VolumeX, Database, Type, Accessibility, BookOpenText, Video, Upload, FileText, PictureInPicture2, CirclePause, MapPin, Link2, Send, Fingerprint, Check, ArrowRight, ArrowUpRight, Zap, Gem, Minus, Plus, ChevronUp, SquarePlus, Clapperboard, CreditCard, Keyboard, Users, Gamepad2 } from "lucide-react";


const AccountCategoriesPage = lazy(() => import("../features/identity/ui/AccountCategoriesPage").then((module) => ({ default: module.AccountCategoriesPage })));
const ProfilePage = lazy(() => import("../features/identity/ui/ProfilePage").then((module) => ({ default: module.ProfilePage })));
const MyProfilePage = lazy(() => import("../features/identity/ui/MyProfilePage").then((module) => ({ default: module.MyProfilePage })));
const PeopleDirectoryPage = lazy(() => import("../features/identity/ui/PeopleDirectoryPage").then((module) => ({ default: module.PeopleDirectoryPage })));
const InvitePage = lazy(() => import("../features/identity/ui/InvitePage").then((module) => ({ default: module.InvitePage })));
const SocialFeedPage = lazy(() => import("../features/social/ui/SocialFeedPage").then((module) => ({ default: module.SocialFeedPage })));
const StatusCreatePage = lazy(() => import("../features/social/ui/StatusCreatePage").then((module) => ({ default: module.StatusCreatePage })));
const NotificationCenterPage = lazy(() => import("../features/notifications/ui/NotificationCenterPage").then((module) => ({ default: module.NotificationCenterPage })));
const CreatorStudioPage = lazy(() => import("../features/creator-studio/ui/CreatorStudioPage").then((module) => ({ default: module.CreatorStudioPage })));
const WalletPage = lazy(() => import("../features/wallet/ui/WalletPage").then((module) => ({ default: module.WalletPage })));
const MarketplacePage = lazy(() => import("../features/marketplace/ui/MarketplacePage").then((module) => ({ default: module.MarketplacePage })));
const STMStorePage = lazy(() => import("../features/stm-store/ui/STMStorePage").then((module) => ({ default: module.STMStorePage })));
const MessagesPage = lazy(() => import("../features/messaging/ui/MessagesPage").then((module) => ({ default: module.MessagesPage })));
const GroupsPage = lazy(() => import("../features/groups/ui/GroupsPage").then((module) => ({ default: module.GroupsPage })));
const StrimmerBiblePage = lazy(() => import("../features/bible/ui/StrimmerBiblePage").then((module) => ({ default: module.StrimmerBiblePage })));
const GamesPage = lazy(() => import("../features/games/ui/GamesPage").then((module) => ({ default: module.GamesPage })));
const StrimmerAIPage = lazy(() => import("../features/ai/ui/StrimmerAIPage").then((module) => ({ default: module.StrimmerAIPage })));
const WatchPage = lazy(() => import("../features/watch/ui/WatchPage").then((module) => ({ default: module.WatchPage })));
const ShortsPage = lazy(() => import("../features/shorts/ui/ShortsPage").then((module) => ({ default: module.ShortsPage })));
const LiveStudioPage = lazy(() => import("../features/live/ui/LiveStudioPage").then((module) => ({ default: module.LiveStudioPage })));
const LiveDiscoveryPage = lazy(() => import("../features/live/ui/LiveDiscoveryPage").then((module) => ({ default: module.LiveDiscoveryPage })));
const LiveViewerPage = lazy(() => import("../features/live/ui/LiveViewerPage").then((module) => ({ default: module.LiveViewerPage })));
const MoviesPage = lazy(() => import("../features/movies/ui/MoviesPage").then((module) => ({ default: module.MoviesPage })));
const FeaturesHubPage = lazy(() => import("../features/hub/ui/FeaturesHubPage").then((module) => ({ default: module.FeaturesHubPage })));
const PagesPage = lazy(() => import("../features/pages/ui/PagesPage").then((module) => ({ default: module.PagesPage })));
const RulesPage = lazy(() => import("../features/policy/ui/RulesPage").then((module) => ({ default: module.RulesPage })));
const AdminMoviesPage = lazy(() => import("../features/movies/ui/AdminMoviesPage").then((module) => ({ default: module.AdminMoviesPage })));
const MovieDetailPage = lazy(() => import("../features/movies/ui/MovieDetailPage").then((module) => ({ default: module.MovieDetailPage })));
const CallsPage = lazy(() => import("../features/calls/ui/CallsPage").then((module) => ({ default: module.CallsPage })));
const StudyPage = lazy(() => import("../features/study/ui/StudyPage").then((module) => ({ default: module.StudyPage })));
const AdminControlCentrePage = lazy(() => import("../features/admin/ui/AdminControlCentrePage").then((module) => ({ default: module.AdminControlCentrePage })));
const AdminToolRoute = lazy(() => import("../features/admin/ui/AdminToolRoute").then((module) => ({ default: module.AdminToolRoute })));
const FeedbackPage = lazy(() => import("../features/feedback/ui/FeedbackPage").then((module) => ({ default: module.FeedbackPage })));
const BrowserPage = lazy(() => import("../features/browser/ui/BrowserPage"));
const DownloadsPage = lazy(() => import("../features/releases/ui/DownloadsPage").then((module) => ({ default: module.DownloadsPage })));
const WhatsNewPage = lazy(() => import("../features/releases/ui/WhatsNewPage").then((module) => ({ default: module.WhatsNewPage })));
const LocationPage = lazy(() => import("../features/location/ui/LocationPage").then((module) => ({ default: module.LocationPage })));
const PersonalCardsPage = lazy(() => import("../features/personal-cards/ui/PersonalCardsPage").then((module) => ({ default: module.PersonalCardsPage })));

function RouteLoadingFallback() {
  return <main className="route-loading container" role="status" aria-live="polite"><span className="route-loading-spinner" /><p>Loading your Strimmer space…</p></main>;
}

const DARK_THEME_IDS = ["dark-gold", "midnight"];

const navGroups = [
  { title: "Workspace", items: [{ path: "/", label: "Home", icon: House }, { path: "/features", label: "All features", icon: LayoutGrid }, { path: "/discover", label: "Discover Map", icon: Search }, { path: "/members", label: "Members", icon: Users }, { path: "/pages", label: "Pages", icon: FileText }, { path: "/browser", label: "Browser", icon: Globe }, { path: "/downloads", label: "App downloads", icon: Download }, { path: "/location", label: "Location", icon: MapPin }] },
  { title: "Create & explore", items: [{ path: "/shorts", label: "Strimmer Shorts", icon: Film }, { path: "/movies", label: "Strimmer Movies", icon: Clapperboard }, { path: "/watch", label: "Listen & Watch", icon: Play }, { path: "/study", label: "Study", icon: BookOpen }, { path: "/bible", label: "Strimmer Bible", icon: BookOpenText }, { path: "/games", label: "Games", icon: Gamepad2 }, { path: "/stm-store", label: "STM Store", icon: ShoppingBag }, { path: "/marketplace", label: "Marketplace", icon: ShoppingBag }, { path: "/auctions", label: "Auctions", icon: Gavel }, { path: "/creator-studio", label: "Creator Studio", icon: Sparkles }, { path: "/wallet", label: "Wallet", icon: Wallet }, { path: "/personal-cards", label: "Personal Card", icon: CreditCard }, { path: "/live", label: "Go Live", icon: Radio }] },
  { title: "Connect", items: [{ path: "/messages", label: "Messages", icon: MessageCircle }, { path: "/groups", label: "Groups", icon: Users }, { path: "/analyzer", label: "Analyzer", icon: Sparkles }, { path: "/notifications", label: "Notifications", icon: Bell }] },
];

function PlannedFeaturePage({ title, description }: { title: string; description: string }) {
  return <main className="feature-placeholder container"><section className="feature-placeholder-panel"><p className="eyebrow">STRIMMER WORKSPACE</p><h1>{title}</h1><p>{description}</p><div className="feature-status"><span /> This feature space is still being developed and is not live yet.</div><Link className="button button-gold" to="/feed">Visit Community</Link></section></main>;
}

function AuctionEmbeddedView() {
  return <main style={{ minHeight: "100vh", padding: "clamp(24px, 5vw, 64px)", color: "#f5f1e8", background: "radial-gradient(circle at 85% 8%, rgba(218,180,98,.2), transparent 32%), linear-gradient(145deg, #171510, #08090c 72%)", fontFamily: "inherit" }}>
    <div style={{ maxWidth: 980, margin: "0 auto" }}>
      <p style={{ color: "#d9b66d", letterSpacing: ".2em", fontSize: ".76rem", fontWeight: 700 }}>STRIMMER · BLACK ORGANIZATION</p>
      <h1 style={{ fontSize: "clamp(2.2rem, 6vw, 4.5rem)", lineHeight: 1.02, margin: "22px 0 16px" }}>The auction room.</h1>
      <p style={{ maxWidth: 680, color: "rgba(255,255,255,.72)", lineHeight: 1.8, fontSize: "1.05rem" }}>A dedicated space for discovering creative work, following bids and owning pieces that mean something.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14, marginTop: 36 }}>
        {[
          ["✦", "Discover artwork", "Explore original pieces from the creative community."],
          ["⌁", "Follow the bidding", "Keep track of auction activity and competing offers."],
          ["◇", "Complete the sale", "Review payment and sale-agreement details in one journey."]
        ].map(([icon, title, detail]) => <article key={title} style={{ padding: 22, borderRadius: 18, background: "rgba(255,255,255,.045)", border: "1px solid rgba(218,180,98,.16)" }}><span style={{ color: "#d9b66d", fontSize: 24 }}>{icon}</span><h2 style={{ fontSize: "1.02rem", margin: "12px 0 7px" }}>{title}</h2><p style={{ color: "rgba(255,255,255,.62)", fontSize: ".9rem", lineHeight: 1.65, margin: 0 }}>{detail}</p></article>)}
      </div>
      <div style={{ marginTop: 34, padding: 20, borderRadius: 16, border: "1px solid rgba(218,180,98,.2)", background: "rgba(218,180,98,.07)" }}>
        <strong style={{ color: "#e5c77f" }}>Auction workspace connection</strong>
        <p style={{ color: "rgba(255,255,255,.68)", lineHeight: 1.65, margin: "8px 0 0" }}>This embedded view is now running inside Strimmer. The auction listings, bidding and seller tools still need to be connected to this screen before transactions can be made here.</p>
      </div>
    </div>
  </main>;
}

function AuctionsWorkspacePage() {
  const [showAuction, setShowAuction] = useState(false);
  const [auctionZoom, setAuctionZoom] = useState(1);
  const zoomIn = () => setAuctionZoom(value => Math.min(1.8, Math.round((value + 0.1) * 10) / 10));
  const zoomOut = () => setAuctionZoom(value => Math.max(0.6, Math.round((value - 0.1) * 10) / 10));
  return <main className="feature-placeholder container">
    <section className="feature-placeholder-panel" style={{ maxWidth: 920, margin: "0 auto", padding: "clamp(28px, 6vw, 64px)", borderRadius: 28, background: "radial-gradient(circle at 85% 10%, rgba(218,180,98,.18), transparent 34%), linear-gradient(145deg, #171510, #090a0d 72%)", border: "1px solid rgba(218,180,98,.24)", boxShadow: "0 24px 80px rgba(0,0,0,.28)" }}>
      <p className="eyebrow" style={{ letterSpacing: ".22em", color: "#d9b66d" }}>THE STRIMMER AUCTION HOUSE</p>
      <h1 style={{ fontSize: "clamp(2.2rem, 6vw, 4.4rem)", lineHeight: 1.04, maxWidth: 720, margin: "18px 0" }}>Discover. Bid. Own something extraordinary.</h1>
      <p style={{ maxWidth: 650, fontSize: "1.08rem", lineHeight: 1.8, color: "rgba(255,255,255,.72)" }}>Explore creative works, discover standout pieces and take part in auctions from the Black Organization creative community — without leaving your Strimmer workspace.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 30 }}>
        <button className="button button-gold" type="button" onClick={() => setShowAuction(value => !value)} style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "14px 24px" }}>{showAuction ? "Close Auction" : "Open Auction"} <span aria-hidden="true">{showAuction ? <ChevronUp size={16} aria-hidden="true" /> : <ArrowUpRight size={16} aria-hidden="true" />}</span></button>
        <Link className="button" to="/" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none", padding: "14px 22px", border: "1px solid rgba(255,255,255,.18)", borderRadius: 999 }}>Back to Strimmer</Link>
      </div>
      {!showAuction && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginTop: 42 }}>
        <article style={{ padding: 18, borderRadius: 18, background: "rgba(255,255,255,.045)", border: "1px solid rgba(255,255,255,.08)" }}><span style={{ color: "#d9b66d", fontSize: 22 }}><Sparkles size={22} /></span><h2 style={{ fontSize: "1rem", margin: "10px 0 6px" }}>Original creative work</h2><p style={{ margin: 0, color: "rgba(255,255,255,.62)", lineHeight: 1.6, fontSize: ".9rem" }}>Explore distinctive pieces from creators and artists.</p></article>
        <article style={{ padding: 18, borderRadius: 18, background: "rgba(255,255,255,.045)", border: "1px solid rgba(255,255,255,.08)" }}><span style={{ color: "#d9b66d", fontSize: 22 }}><Zap size={22} /></span><h2 style={{ fontSize: "1rem", margin: "10px 0 6px" }}>Live bidding</h2><p style={{ margin: 0, color: "rgba(255,255,255,.62)", lineHeight: 1.6, fontSize: ".9rem" }}>Follow the competition for pieces you love.</p></article>
        <article style={{ padding: 18, borderRadius: 18, background: "rgba(255,255,255,.045)", border: "1px solid rgba(255,255,255,.08)" }}><span style={{ color: "#d9b66d", fontSize: 22 }}><Gem size={22} /></span><h2 style={{ fontSize: "1rem", margin: "10px 0 6px" }}>A clearer sale journey</h2><p style={{ margin: 0, color: "rgba(255,255,255,.62)", lineHeight: 1.6, fontSize: ".9rem" }}>Auction details, checkout and sale information in one place.</p></article>
      </div>}
    </section>
    {showAuction && <section style={{ margin: "22px auto 0", maxWidth: 1200, borderRadius: 20, overflow: "hidden", border: "1px solid rgba(218,180,98,.24)", background: "#08090c", boxShadow: "0 18px 60px rgba(0,0,0,.28)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, padding: "12px 16px", background: "#15130f", borderBottom: "1px solid rgba(218,180,98,.2)" }}>
        <div><strong style={{ color: "#e5c77f", fontSize: ".94rem" }}>Auction workspace</strong><p style={{ margin: "3px 0 0", color: "rgba(255,255,255,.6)", fontSize: ".78rem" }}>Best experienced on a desktop or laptop. On touch screens, use these zoom controls or your device's pinch gesture.</p></div>
        <div role="group" aria-label="Auction screen zoom controls" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button type="button" aria-label="Zoom out" title="Zoom out" onClick={zoomOut} disabled={auctionZoom <= 0.6} style={{ width: 38, height: 36, borderRadius: 10, border: "1px solid rgba(218,180,98,.35)", color: "#f5e4b7", background: "#242016", fontSize: 21, cursor: "pointer" }}><Minus size={18} /></button>
          <button type="button" aria-label="Reset zoom" title="Reset zoom" onClick={() => setAuctionZoom(1)} style={{ minWidth: 62, height: 36, borderRadius: 10, border: "1px solid rgba(218,180,98,.25)", color: "#f5e4b7", background: "#242016", fontSize: 12, cursor: "pointer" }}>{Math.round(auctionZoom * 100)}%</button>
          <button type="button" aria-label="Zoom in" title="Zoom in" onClick={zoomIn} disabled={auctionZoom >= 1.8} style={{ width: 38, height: 36, borderRadius: 10, border: "1px solid rgba(218,180,98,.35)", color: "#f5e4b7", background: "#242016", fontSize: 21, cursor: "pointer" }}><Plus size={18} /></button>
        </div>
      </div>
      <div style={{ height: "min(78vh, 920px)", minHeight: 560, overflow: "auto", WebkitOverflowScrolling: "touch", touchAction: "pan-x pan-y pinch-zoom", background: "#08090c" }}>
        <div style={{ width: `${auctionZoom * 100}%`, height: `${auctionZoom * 100}%`, minHeight: 560 }}>
          <iframe title="Strimmer Auction workspace" src="https://auction.blackorganization.org/?strimmer_embed=1" style={{ display: "block", width: `${100 / auctionZoom}%`, height: `${100 / auctionZoom}%`, minHeight: 560, border: 0, background: "#08090c" }} allow="payment *; clipboard-read; clipboard-write" />
        </div>
      </div>
      <p style={{ margin: 0, padding: "10px 16px", color: "rgba(255,255,255,.55)", background: "#11100d", fontSize: ".75rem" }}>Tip: tap + or − to resize the auction view. Reset returns it to 100%.</p>
    </section>}
  </main>;
}
function AuthRequired({ onSignIn }: { onSignIn: () => void }) {
  return <main className="feature-placeholder container"><section className="feature-placeholder-panel"><p className="eyebrow">YOUR STRIMMER ACCOUNT</p><h1>Sign in to continue.</h1><p>This area is available to signed-in members.</p><button className="button button-gold" type="button" onClick={onSignIn}>Log in</button></section></main>;
}
function SettingsPage({ user }: { user: User | null }) {
  const [theme, setTheme] = useState(() => {
    try { return window.localStorage.getItem("strimmer-theme") || "white-gold"; }
    catch { return "white-gold"; }
  });
  const [wallpaper, setWallpaper] = useState(() => {
    try { return window.localStorage.getItem("strimmer-chat-wallpaper") || "gold-dust"; }
    catch { return "gold-dust"; }
  });
  useEffect(() => {
    document.documentElement.dataset.strimmerTheme = theme;
    window.dispatchEvent(new CustomEvent("strimmer-theme-change", { detail: theme }));
    try { window.localStorage.setItem("strimmer-theme", theme); } catch { /* storage may be unavailable */ }
  }, [theme]);
  useEffect(() => {
    document.documentElement.dataset.strimmerWallpaper = wallpaper;
    try { window.localStorage.setItem("strimmer-chat-wallpaper", wallpaper); } catch { /* storage may be unavailable */ }
  }, [wallpaper]);
  const themes = [
    { id: "white-gold", name: "White Gold", detail: "Bright white with signature gold", swatch: ["#ffffff", "#a77b20"] },
    { id: "dark-gold", name: "Obsidian Gold", detail: "Deep black and warm gold", swatch: ["#09090d", "#d9b66d"] },
    { id: "pearl", name: "Pearl Luxe", detail: "Pearl white and champagne", swatch: ["#fffdf7", "#b58a42"] },
    { id: "midnight", name: "Midnight Gold", detail: "Night black and luminous gold", swatch: ["#11100d", "#f2ca65"] },
    { id: "sand", name: "Desert Sand", detail: "Warm cream and bronze", swatch: ["#f5efe3", "#946d32"] },
    { id: "silver", name: "Silver Luxe", detail: "Soft silver and gold", swatch: ["#f4f4f2", "#9d792d"] },
    { id: "ocean", name: "Deep Ocean", detail: "Deep navy and aqua", swatch: ["#071722", "#49c8e8"] },
    { id: "violet", name: "Royal Violet", detail: "Plum and lavender", swatch: ["#160d20", "#b69aff"] },
    { id: "emerald", name: "Emerald Night", detail: "Forest and mint", swatch: ["#071811", "#56d69a"] },
    { id: "rose", name: "Rose Quartz", detail: "Soft rose and rose-gold", swatch: ["#fff3f3", "#b97880"] },
    { id: "burgundy", name: "Burgundy Royale", detail: "Wine and antique gold", swatch: ["#241018", "#d6b06b"] },
    { id: "copper", name: "Copper Luxe", detail: "Charcoal and copper", swatch: ["#191411", "#d69a66"] },
    { id: "arctic", name: "Arctic Frost", detail: "Ice white and glacier blue", swatch: ["#f2f8fb", "#6b9db6"] },
    { id: "slate", name: "Slate Modern", detail: "Slate and warm gold", swatch: ["#252a31", "#e0bd71"] },
    { id: "lavender", name: "Lavender Mist", detail: "Pale lavender and violet", swatch: ["#f4f0fb", "#8871b8"] },
    { id: "forest", name: "Forest Luxe", detail: "Deep forest and pale gold", swatch: ["#102019", "#c5b47a"] },
    { id: "sky", name: "Skyline", detail: "Cloud white and sky blue", swatch: ["#f1f7ff", "#668db9"] },
    { id: "sunset", name: "Sunset Glow", detail: "Midnight plum and amber", swatch: ["#21131b", "#e6a35a"] },
    { id: "monochrome", name: "Monochrome", detail: "Clean white and graphite", swatch: ["#ffffff", "#383838"] },
    { id: "royal", name: "Royal Black", detail: "Black and rich royal gold", swatch: ["#070707", "#edc45e"] }
  ];
  const wallpapers = [
    { id:"gold-dust",name:"Gold Dust",detail:"Soft floating gold particles" },
    { id:"clean-paper",name:"Clean Paper",detail:"Minimal white canvas" },
    { id:"gold-grid",name:"Fine Gold Grid",detail:"Subtle geometric grid" },
    { id:"silk",name:"Silk Waves",detail:"Elegant flowing lines" },
    { id:"marble",name:"White Marble",detail:"Soft marble-inspired texture" },
    { id:"stars",name:"Starfield",detail:"Tiny scattered stars" },
    { id:"diamonds",name:"Diamond",detail:"Repeating diamond pattern" },
    { id:"rings",name:"Orbit Rings",detail:"Thin orbital circles" },
    { id:"linen",name:"Linen",detail:"Fine woven texture" },
    { id:"bokeh",name:"Soft Bokeh",detail:"Out-of-focus light spots" },
    { id:"contours",name:"Contour",detail:"Topographic flowing lines" },
    { id:"confetti",name:"Gold Confetti",detail:"Sparse celebration flecks" },
    { id:"hexagon",name:"Hexagon",detail:"Fine hexagonal pattern" },
    { id:"waves",name:"Calm Waves",detail:"Gentle horizontal waves" },
    { id:"noise",name:"Soft Grain",detail:"Subtle paper grain" },
    { id:"sunburst",name:"Sunburst",detail:"Fine radiating lines" },
    { id:"petals",name:"Petals",detail:"Minimal floral outlines" },
    { id:"constellation",name:"Constellation",detail:"Connected tiny stars" },
    { id:"arches",name:"Modern Arches",detail:"Repeating architectural arches" },
    { id:"none",name:"No Wallpaper",detail:"Plain theme background" }
  ];
  const [passkeys, setPasskeys] = useState<Array<{ id: string; friendly_name?: string; created_at: string; last_used_at?: string }>>([]);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [passkeyMessage, setPasskeyMessage] = useState("");
  const [passkeyError, setPasskeyError] = useState("");

  async function refreshPasskeys() {
    const { data, error } = await supabase.auth.passkey.list();
    if (error) throw error;
    setPasskeys(data ?? []);
  }

  useEffect(() => {
    let active = true;
    if (!user) { setPasskeys([]); return () => { active = false; }; }
    void supabase.auth.passkey.list().then(({ data, error }) => {
      if (!active) return;
      if (error) setPasskeyError(error.message);
      else setPasskeys(data ?? []);
    }).catch((cause) => {
      if (active) setPasskeyError(cause instanceof Error ? cause.message : "Could not load your passkeys.");
    });
    return () => { active = false; };
  }, [user?.id]);

  async function registerPasskey() {
    if (!user || passkeys.length >= 10 || passkeyBusy) return;
    setPasskeyBusy(true); setPasskeyError(""); setPasskeyMessage("");
    try {
      const { data, error } = await supabase.auth.registerPasskey();
      if (error) throw error;
      await refreshPasskeys();
      setPasskeyMessage(`Passkey registered${data?.friendly_name ? ` for ${data.friendly_name}` : ""}. You can now use your device's supported biometric or screen-lock method to sign in.`);
    } catch (cause) {
      setPasskeyError(cause instanceof Error ? cause.message : "Passkey registration failed. Check that passkeys are enabled for Strimmer.");
    } finally { setPasskeyBusy(false); }
  }

  async function renamePasskey(passkey: { id: string; friendly_name?: string }) {
    const name = window.prompt("Give this passkey a name (for example, My phone):", passkey.friendly_name || "My device");
    if (!name?.trim()) return;
    setPasskeyBusy(true); setPasskeyError(""); setPasskeyMessage("");
    try {
      const { error } = await supabase.auth.passkey.update({ passkeyId: passkey.id, friendlyName: name.trim().slice(0, 120) });
      if (error) throw error;
      await refreshPasskeys();
      setPasskeyMessage("Passkey name updated.");
    } catch (cause) { setPasskeyError(cause instanceof Error ? cause.message : "Could not rename this passkey."); }
    finally { setPasskeyBusy(false); }
  }

  async function removePasskey(passkey: { id: string; friendly_name?: string }) {
    if (!window.confirm(`Remove ${passkey.friendly_name || "this passkey"} from your Strimmer account? You may need your password or another passkey to sign in again.`)) return;
    setPasskeyBusy(true); setPasskeyError(""); setPasskeyMessage("");
    try {
      const { error } = await supabase.auth.passkey.delete({ passkeyId: passkey.id });
      if (error) throw error;
      await refreshPasskeys();
      setPasskeyMessage("Passkey removed.");
    } catch (cause) { setPasskeyError(cause instanceof Error ? cause.message : "Could not remove this passkey."); }
    finally { setPasskeyBusy(false); }
  }

  const settings = [
    { path: "/profile", icon: UserRound, title: "Personal profile", description: "Update your name, username, bio and profile details." },
    { path: "/account", icon: Shield, title: "Account and creator type", description: "Manage your account category and creator identity." },
    { path: "/notifications", icon: Bell, title: "Notifications", description: "View your activity alerts and notification preferences." },
    { path: "/feedback", icon: MessageCircle, title: "Send feedback", description: "Share an idea, report a bug or tell us what needs improving." },
    { path: "/invite", icon: UserRound, title: "Invite friends", description: "Share your personal Strimmer referral link." },
  ];
  return <main className="settings-page gb-dark">
    <div className="settings-heading"><p className="eyebrow">PREFERENCES & CONTROL</p><h1>Settings</h1><p>Make Strimmer feel like your own space.</p></div>
    <section className="settings-account-card"><div className="settings-account-avatar">{(user?.email?.[0] || "S").toUpperCase()}</div><div><strong>{user?.user_metadata?.display_name || user?.email || "Guest account"}</strong><p>{user ? "Strimmer member account" : "You are browsing as a guest"}</p></div></section>
    <section className="settings-security-panel">
      <div className="settings-security-heading"><div><p className="eyebrow">PASSWORDLESS ACCESS</p><h2>Fingerprint & passkey login</h2><p>Register passkeys after signing in. Your device verifies you with its available fingerprint reader, Face ID, Windows Hello, PIN or security key.</p></div><span className="settings-passkey-count">{passkeys.length}/10</span></div>
      {passkeyError && <p className="auth-feedback error" role="alert">{passkeyError}</p>}
      {passkeyMessage && <p className="auth-feedback success" role="status">{passkeyMessage}</p>}
      <div className="settings-passkey-list">
        {passkeys.map((item) => <div className="settings-passkey-row" key={item.id}><span className="settings-passkey-icon"><Fingerprint size={18} /></span><span className="settings-passkey-copy"><strong>{item.friendly_name || "Registered passkey"}</strong><small>Added {new Date(item.created_at).toLocaleDateString()}{item.last_used_at ? ` · Last used ${new Date(item.last_used_at).toLocaleDateString()}` : ""}</small></span><button type="button" className="text-button" onClick={() => void renamePasskey(item)} disabled={passkeyBusy}>Rename</button><button type="button" className="text-button danger-text" onClick={() => void removePasskey(item)} disabled={passkeyBusy}>Remove</button></div>)}
        {!passkeys.length && <p className="identity-muted">No passkeys registered yet. Register one on this device to enable quicker sign-in.</p>}
      </div>
      <button className="button button-gold" type="button" onClick={() => void registerPasskey()} disabled={!user || passkeyBusy || passkeys.length >= 10}>{passkeyBusy ? "Please wait…" : passkeys.length >= 10 ? "10 passkeys registered" : "＋ Register a passkey"}</button>
      <p className="settings-note">Strimmer allows up to 10 passkeys per account. A passkey is a device credential, not a record of one specific finger; your device manages which enrolled biometric or screen-lock method approves it. Keep your password or another recovery method available.</p>
    </section>
    <section className="settings-qr-grid">
      <MemberQrCard value={window.location.origin} title="Strimmer app QR" description="Scan to open the Strimmer creative universe." fileName="strimmer-app-qr.png" />
      {user && <MemberQrCard value={`${window.location.origin}/discover?profile=${encodeURIComponent(user.id)}`} title="Your member QR" description="Let people scan this code to find your Strimmer profile." fileName="my-strimmer-profile-qr.png" />}
    </section>
    <section className="strimmer-theme-panel" aria-labelledby="strimmer-theme-title">
      <div><p className="eyebrow">PERSONALISE</p><h2 id="strimmer-theme-title">Appearance</h2><p>Choose a look for your Strimmer workspace. Your choice stays on this device.</p></div>
      <div className="strimmer-theme-options" role="group" aria-label="Colour themes">
        {themes.map(item => <button type="button" key={item.id} className={theme === item.id ? "strimmer-theme-choice is-selected" : "strimmer-theme-choice"} onClick={() => setTheme(item.id)} aria-pressed={theme === item.id}>
          <span className="strimmer-theme-swatch"><i style={{ background: item.swatch[0] }} /><i style={{ background: item.swatch[1] }} /></span>
          <span><strong>{item.name}</strong><small>{item.detail}</small></span>
          <span className="strimmer-theme-check" aria-hidden="true">{theme === item.id ? <Check size={15} aria-hidden="true" /> : null}</span>
        </button>)}
      </div>
      <div className="strimmer-wallpaper-heading"><div><h3>Chat wallpapers</h3><p>Choose a background pattern for your conversations. This setting stays on this device.</p></div><span>{wallpapers.length} wallpapers</span></div>
      <div className="strimmer-wallpaper-grid" role="group" aria-label="Chat wallpapers">
        {wallpapers.map(item => <button type="button" key={item.id} className={wallpaper === item.id ? "strimmer-wallpaper-choice is-selected" : "strimmer-wallpaper-choice"} onClick={() => setWallpaper(item.id)} aria-pressed={wallpaper === item.id}>
          <span className={"strimmer-wallpaper-preview wallpaper-" + item.id}><i/><i/><i/></span>
          <strong>{item.name}</strong><small>{item.detail}</small>
          {wallpaper === item.id && <span className="strimmer-wallpaper-selected" aria-label="Selected"><Check size={15} aria-hidden="true" /></span>}
        </button>)}
      </div>
    </section>
    <div className="settings-list">{settings.map(item => <Link to={item.path} className="settings-row" key={item.path}><span className="settings-row-icon"><item.icon size={19} /></span><span className="settings-row-copy"><strong>{item.title}</strong><small>{item.description}</small></span><span className="settings-row-arrow">›</span></Link>)}</div>
    <section className="strimmer-about-panel">
      <h2>About Strimmer</h2>
      <p>Strimmer is a creative platform built by Black Organization.</p>
      <a href="https://blackorganization.org" target="_blank" rel="noreferrer">Visit blackorganization.org <ArrowUpRight size={14} aria-hidden="true" /></a>
      <a href="mailto:blackorganizationctblack@gmail.com?subject=Strimmer%20feedback">Send feedback to the Strimmer team <ArrowUpRight size={14} aria-hidden="true" /></a>
    </section>
    <p className="settings-note">Biometric app unlock and tracked referral rewards need secure platform and server-side support. They are not enabled yet; we will not show a fake security or referral switch.</p>
  </main>;
}

type FloatingChatBubbleData = { conversationId: string; name: string; avatarUrl: string | null };
type FloatingChatMessage = { id: string; sender_id: string; body: string; created_at: string; message_type: string };
function FloatingChatBubbles({ userId }: { userId: string }) {
  const [bubbles, setBubbles] = useState<FloatingChatBubbleData[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, FloatingChatMessage[]>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [sending, setSending] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const navigate = useNavigate();
  const activeBubble = bubbles.find((item) => item.conversationId === expanded) || null;
  const loadFloatingMessages = async (conversationId: string) => {
    setLoading((current) => ({ ...current, [conversationId]: true }));
    const { data, error } = await supabase.from("direct_messages").select("id,sender_id,body,created_at,message_type")
      .eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(30);
    if (error) setErrors((current) => ({ ...current, [conversationId]: error.message }));
    else {
      setMessages((current) => ({ ...current, [conversationId]: (data || []).reverse() as FloatingChatMessage[] }));
      await supabase.from("direct_messages").update({ read_at: new Date().toISOString() })
        .eq("conversation_id", conversationId).neq("sender_id", userId).is("read_at", null);
    }
    setLoading((current) => ({ ...current, [conversationId]: false }));
  };
  useEffect(() => {
    const onFloat = (event: Event) => {
      const detail = (event as CustomEvent<FloatingChatBubbleData>).detail;
      if (!detail?.conversationId) return;
      setBubbles((current) => [detail, ...current.filter((item) => item.conversationId !== detail.conversationId)].slice(0, 4));
      setExpanded(detail.conversationId);
    };
    window.addEventListener("strimmer:float-chat", onFloat);
    return () => window.removeEventListener("strimmer:float-chat", onFloat);
  }, []);
  useEffect(() => {
    if (!expanded) return;
    void loadFloatingMessages(expanded);
    const channel = supabase.channel("strimmer-floating-chat-" + expanded)
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_messages", filter: "conversation_id=eq." + expanded }, () => { void loadFloatingMessages(expanded); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [expanded, userId]);
  async function sendFloatingMessage(event: FormEvent<HTMLFormElement>, conversationId: string) {
    event.preventDefault();
    const body = (drafts[conversationId] || "").trim();
    if (!body || sending[conversationId]) return;
    setSending((current) => ({ ...current, [conversationId]: true }));
    setErrors((current) => ({ ...current, [conversationId]: "" }));
    const clientId = crypto.randomUUID();
    const { error } = await supabase.from("direct_messages").upsert({
      conversation_id: conversationId, sender_id: userId, body, message_type: "text", client_message_id: clientId,
    }, { onConflict: "client_message_id", ignoreDuplicates: true });
    if (error) setErrors((current) => ({ ...current, [conversationId]: error.message }));
    else {
      setDrafts((current) => ({ ...current, [conversationId]: "" }));
      await loadFloatingMessages(conversationId);
    }
    setSending((current) => ({ ...current, [conversationId]: false }));
  }
  return <aside className="strimmer-floating-chat-dock" aria-label="Floating conversations">
    {bubbles.map((bubble) => <div className="strimmer-floating-chat-wrap" key={bubble.conversationId}>
      {expanded === bubble.conversationId && <section className="strimmer-floating-chat-card" role="dialog" aria-label={"Chat with " + bubble.name}>
        <div className="strimmer-floating-chat-card-head">
          <div className="strimmer-floating-chat-person">{bubble.avatarUrl ? <img src={bubble.avatarUrl} alt=""/> : <span>{bubble.name.slice(0,1).toUpperCase()}</span>}<strong>{bubble.name}</strong></div>
          <div className="strimmer-floating-chat-head-actions"><button type="button" onClick={() => navigate("/messages?conversation=" + encodeURIComponent(bubble.conversationId))} aria-label="Open full conversation" title="Open full conversation"><Link2 size={15}/></button><button type="button" onClick={() => setExpanded(null)} aria-label="Minimise chat bubble"><X size={16}/></button></div>
        </div>
        <div className="strimmer-floating-chat-messages" aria-live="polite">
          {loading[bubble.conversationId] && !(messages[bubble.conversationId] || []).length ? <p className="strimmer-floating-chat-empty">Loading messages…</p> :
          (messages[bubble.conversationId] || []).length ? (messages[bubble.conversationId] || []).map((message) => <div key={message.id} className={"strimmer-floating-chat-message " + (message.sender_id === userId ? "is-mine" : "is-theirs")}>
            <p>{message.message_type === "text" ? message.body : message.message_type === "sticker" ? "Sticker" : message.message_type === "voice" ? "Voice message — open full chat to play" : "Attachment — open full chat to view"}</p>
            <time>{new Date(message.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
          </div>) : <p className="strimmer-floating-chat-empty">No messages yet. Say hello.</p>}
        </div>
        {errors[bubble.conversationId] && <p className="strimmer-floating-chat-error" role="alert">{errors[bubble.conversationId]}</p>}
        <form className="strimmer-floating-chat-compose" onSubmit={(event) => void sendFloatingMessage(event, bubble.conversationId)}>
          <input aria-label="Write a message" placeholder="Message…" value={drafts[bubble.conversationId] || ""} onChange={(event) => setDrafts((current) => ({ ...current, [bubble.conversationId]: event.target.value }))} maxLength={5000}/>
          <button type="submit" disabled={!(drafts[bubble.conversationId] || "").trim() || Boolean(sending[bubble.conversationId])} aria-label="Send message"><Send size={17}/></button>
        </form>
      </section>}
      <div className="strimmer-floating-chat-actions">
        <button className="strimmer-floating-chat-avatar" type="button" onClick={() => setExpanded((current) => current === bubble.conversationId ? null : bubble.conversationId)} aria-label={"Toggle floating chat with " + bubble.name} title={bubble.name}>
          {bubble.avatarUrl ? <img src={bubble.avatarUrl} alt=""/> : <span>{bubble.name.slice(0,1).toUpperCase()}</span>}
        </button>
        <button className="strimmer-floating-chat-close" type="button" onClick={() => { setBubbles((current) => current.filter((item) => item.conversationId !== bubble.conversationId)); if (expanded === bubble.conversationId) setExpanded(null); }} aria-label={"Close " + bubble.name + " bubble"}><X size={11}/></button>
      </div>
    </div>)}
  </aside>;
}

function AppRoutes({ user, profile, openAuth }: { user: User | null; profile: ReturnType<typeof useAuth>["profile"]; openAuth: (mode: "login" | "join") => void }) {
  const navigate = useNavigate();
  return <><AnalyzerAlarmRuntime userId={user?.id ?? null}/><Suspense fallback={<RouteLoadingFallback />}><Routes>
    <Route path="/" element={<SocialFeedPage user={user} profile={profile} onSignIn={() => openAuth("login")} />} />
    <Route path="/feed" element={<Navigate to="/" replace />} />
    <Route path="/status/create" element={user ? <StatusCreatePage user={user} profile={profile} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/discover" element={<PeopleDirectoryPage mode="map" onBack={() => navigate("/")} />} />
    <Route path="/members" element={<PeopleDirectoryPage mode="members" onBack={() => navigate("/")} />} />
    <Route path="/browser" element={<BrowserPage />} />
    <Route path="/location" element={user ? <LocationPage user={user} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
     <Route path="/downloads" element={<DownloadsPage />} />
     <Route path="/whats-new" element={<WhatsNewPage />} />
    <Route path="/marketplace" element={<MarketplacePage onBack={() => navigate("/")} />} />
     <Route path="/stm-store" element={<STMStorePage onBack={() => navigate("/")} />} />
    <Route path="/creator-studio" element={user ? <CreatorStudioPage user={user} onBack={() => navigate("/")} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/wallet" element={user ? <WalletPage onBack={() => navigate("/")} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/personal-cards" element={user ? <PersonalCardsPage user={user} onBack={() => navigate("/")} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/notifications" element={user ? <NotificationCenterPage user={user} onBack={() => navigate("/")} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/messages" element={user ? <MessagesPage user={user} onBack={() => navigate("/")} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/groups/:groupId/messages" element={user ? <GroupsPage user={user} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/groups" element={user ? <GroupsPage user={user} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/bible" element={<StrimmerBiblePage />} />
    <Route path="/games" element={<GamesPage />} />
    <Route path="/analyzer" element={user ? <StrimmerAIPage user={user} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/ai" element={<Navigate to="/analyzer" replace />} />
    <Route path="/calls/:callId" element={user ? <CallsPage user={user} onBack={() => navigate("/messages")} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/profile" element={user ? <MyProfilePage /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/profile/edit" element={user ? <ProfilePage onBack={() => navigate("/profile")} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/account" element={user ? <AccountCategoriesPage onBack={() => navigate("/")} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/settings" element={<SettingsPage user={user} />} />
    <Route path="/rules" element={<RulesPage />} />
    <Route path="/pages" element={<PagesPage user={user} />} />
    <Route path="/feedback" element={user ? <FeedbackPage user={user} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/invite" element={user ? <InvitePage user={user} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/admin" element={user ? <AdminControlCentrePage /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/shorts" element={<ShortsPage user={user} onSignIn={() => openAuth("login")} />} />
    <Route path="/live" element={<LiveDiscoveryPage />} />
    <Route path="/features" element={<FeaturesHubPage />} />
    <Route path="/movies" element={<MoviesPage />} />
    <Route path="/movies/:movieId" element={<MovieDetailPage />} />
    <Route path="/admin/movies" element={<AdminMoviesPage />} />
    <Route path="/admin/:tool" element={user ? <AdminToolRoute /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/live/create" element={<LiveStudioPage user={user} onBack={() => navigate("/live")} onSignIn={() => openAuth("login")} />} />
    <Route path="/live/:sessionId" element={<LiveViewerRoute user={user} onBack={() => navigate("/")} onSignIn={() => openAuth("login")} />} />
    <Route path="/watch" element={<WatchPage />} />
    <Route path="/study" element={<StudyPage user={user} onSignIn={() => openAuth("login")} />} />
    <Route path="/auctions" element={<AuctionsWorkspacePage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></Suspense></>;
}
type ControlCentrePreferences = {
  doNotDisturb: boolean; muteSounds: boolean; dataSaver: boolean; privacyMode: boolean;
  focusMode: boolean; autoPlay: boolean; readerMode: boolean; reducedMotion: boolean;
};
function StrimmerControlCentre({ onClose, onNavigate, onOpenKeyboard, onOpenEmojiPicker, brightness, setBrightness, volume, setVolume, deviceControlError, setDeviceControlError, preferences, onTogglePreference, theme, onToggleTheme }: {
  onClose: () => void; onNavigate: (path: string) => void; onOpenKeyboard: () => void; onOpenEmojiPicker: () => void; brightness: number; setBrightness: (value: number) => void;
  volume: number; setVolume: (value: number) => void; deviceControlError: string; setDeviceControlError: (value: string) => void;
  preferences: ControlCentrePreferences; onTogglePreference: (key: keyof ControlCentrePreferences) => void;
  theme: string; onToggleTheme: () => void;
}) {
  const [deviceWidth, setDeviceWidth] = useState(() => typeof window === "undefined" ? 1280 : window.innerWidth);
  const [toolStatus, setToolStatus] = useState("");
  const closeSwipeStartY = useRef<number | null>(null);
  const [recordingKind, setRecordingKind] = useState<"audio" | "screen" | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const qrInputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    const update = () => setDeviceWidth(window.innerWidth);
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  useEffect(() => () => {
    try { mediaRecorderRef.current?.stop(); } catch { /* recorder may already be stopped */ }
    recordingStreamRef.current?.getTracks().forEach(track => track.stop());
  }, []);
  const deviceLabel = deviceWidth < 600 ? "Phone" : deviceWidth < 900 ? "Tablet" : "Desktop";
  const deviceTiles = [
    { id: "wifi", label: "Wi-Fi", icon: Wifi, panel: "internet" },
    { id: "mobile", label: "Mobile data", icon: Signal, panel: "internet" },
    { id: "bluetooth", label: "Bluetooth", icon: Bluetooth, panel: "bluetooth" },
    { id: "airplane", label: "Airplane", icon: Plane, panel: "airplane" },
    { id: "hotspot", label: "Hotspot", icon: Radio, panel: "hotspot" },
    { id: "battery", label: "Battery saver", icon: BatteryCharging, panel: "battery" },
    { id: "display", label: "Display", icon: Sun, panel: "display" },
    { id: "sound", label: "Sound", icon: Volume2, panel: "sound" },
    { id: "location", label: "Location", icon: MapPin, panel: "location" },
  ];
  const quickActions = [
    { label: "All features", icon: LayoutGrid, path: "/features" },
    { label: "Go Live", icon: Radio, path: "/live/create" },
    { label: "Shorts", icon: Film, path: "/shorts" },
    { label: "Status", icon: Camera, path: "/status/create" },
    { label: "Messages", icon: MessageCircle, path: "/messages" },
    { label: "Wallet", icon: Wallet, path: "/wallet" },
    { label: "Marketplace", icon: ShoppingBag, path: "/marketplace" },
    { label: "Notifications", icon: Bell, path: "/notifications" },
    { label: "Creator Studio", icon: Sparkles, path: "/creator-studio" },
    { label: "Uploads", icon: Upload, path: "/creator-studio" },
    { label: "Drafts", icon: FileText, path: "/creator-studio" },
  ];
  const preferenceTiles: { key: keyof ControlCentrePreferences; label: string; icon: typeof Moon }[] = [
    { key: "doNotDisturb", label: "Do not disturb", icon: BellOff },
    { key: "muteSounds", label: "Mute sounds", icon: VolumeX },
    { key: "dataSaver", label: "Low data", icon: Database },
    { key: "privacyMode", label: "Privacy mode", icon: EyeOff },
    { key: "focusMode", label: "Focus mode", icon: Focus },
    { key: "autoPlay", label: "Auto-play", icon: Play },
    { key: "readerMode", label: "Reading mode", icon: BookOpenText },
    { key: "reducedMotion", label: "Reduce motion", icon: Accessibility },
  ];
  const openTile = async (panel: string) => {
    if (panel === "location") { onNavigate("/location"); return; }
    try {
      const opened = await openNativeSystemSettings(panel);
      if (!opened) setDeviceControlError("This device does not expose that system shortcut here. Open your device settings to change it.");
      else setDeviceControlError("");
    } catch (cause) {
      setDeviceControlError(cause instanceof Error ? cause.message : "Could not open device settings.");
    }
  };
  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = filename; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };
  const captureScreenshot = async () => {
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) { setToolStatus("Screen capture is not supported by this browser or installed app."); return; }
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const video = document.createElement("video");
      video.srcObject = stream; video.muted = true; await video.play();
      await new Promise(resolve => window.setTimeout(resolve, 250));
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 1280; canvas.height = video.videoHeight || 720;
      canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
      stream.getTracks().forEach(track => track.stop()); video.srcObject = null;
      if (!blob) throw new Error("Could not create the screenshot.");
      downloadBlob(blob, "strimmer-screenshot-" + Date.now() + ".png");
      setToolStatus("Screenshot saved to your downloads.");
    } catch (cause) { setToolStatus(cause instanceof Error ? cause.message : "Screenshot was cancelled or unavailable."); }
  };
  const toggleRecording = async (kind: "audio" | "screen") => {
    if (recordingKind) {
      mediaRecorderRef.current?.stop();
      setRecordingKind(null);
      return;
    }
    try {
      const stream = kind === "audio"
        ? await navigator.mediaDevices.getUserMedia({ audio: true })
        : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || (kind === "audio" ? "audio/webm" : "video/webm") });
        if (blob.size) downloadBlob(blob, "strimmer-" + kind + "-" + Date.now() + ".webm");
        stream.getTracks().forEach(track => track.stop());
        recordingStreamRef.current = null; mediaRecorderRef.current = null;
        setToolStatus(kind === "audio" ? "Voice recording saved." : "Screen recording saved.");
      };
      stream.getVideoTracks().forEach(track => track.addEventListener("ended", () => {
        if (mediaRecorderRef.current === recorder && recorder.state !== "inactive") recorder.stop();
        setRecordingKind(null);
      }));
      mediaRecorderRef.current = recorder; recordingStreamRef.current = stream; recorder.start(500); setRecordingKind(kind);
      setToolStatus(kind === "audio" ? "Recording voice. Tap the microphone again to finish." : "Recording your selected screen. Tap again to finish.");
    } catch (cause) { setToolStatus(cause instanceof Error ? cause.message : "Recording permission was not granted."); }
  };
  const scanQrImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file) return;
    try {
      const Detector = (window as any).BarcodeDetector;
      if (!Detector) { setToolStatus("QR scanning is not supported by this browser. Try a browser with Barcode Detection support."); return; }
      const detector = new Detector({ formats: ["qr_code"] });
      const bitmap = await createImageBitmap(file);
      const codes = await detector.detect(bitmap); bitmap.close();
      if (!codes.length) { setToolStatus("No QR code was found in that image."); return; }
      const value = String(codes[0].rawValue || "");
      setToolStatus("QR code found: " + value.slice(0, 160));
      if (/^https?:\/\//i.test(value) && window.confirm("Open this QR link?\n" + value)) window.open(value, "_blank", "noopener,noreferrer");
    } catch (cause) { setToolStatus(cause instanceof Error ? cause.message : "Could not scan that image."); }
  };
  const copyCurrentLink = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setToolStatus("Current Strimmer link copied."); }
    catch { setToolStatus("Clipboard access is unavailable. Copy the address from your browser."); }
  };
  const openPictureInPicture = async () => {
    const video = Array.from(document.querySelectorAll("video")).find(item => item.readyState >= 2 && !item.paused);
    try {
      if (!video || !(video as any).requestPictureInPicture) { setToolStatus("Play a video first. Picture-in-picture is not supported here."); return; }
      await (video as any).requestPictureInPicture(); setToolStatus("Picture-in-picture opened.");
    } catch (cause) { setToolStatus(cause instanceof Error ? cause.message : "Could not open picture-in-picture."); }
  };
  const translateSelection = () => {
    const selected = window.getSelection()?.toString().trim();
    if (!selected) { setToolStatus("Select some text first, then use Translate."); return; }
    window.open("https://translate.google.com/?sl=auto&tl=en&text=" + encodeURIComponent(selected) + "&op=translate", "_blank", "noopener,noreferrer");
  };
  const actionButton = (label: string, icon: typeof Camera, onClick: () => void, active = false) => {
    const Icon = icon;
    return <button key={label} type="button" onClick={onClick} aria-label={label} title={label} style={{ minHeight: 76, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 16, border: "1px solid rgba(218,180,98,.2)", background: active ? "rgba(218,180,98,.23)" : "rgba(255,255,255,.045)", color: "#f4e7c8", cursor: "pointer" }}><Icon size={22} color="#e4c477"/><span style={{ fontSize: 10, fontWeight: 700 }}>{label}</span></button>;
  };
  const sectionTitle = (label: string) => <h3 style={{ margin: "20px 0 10px", fontSize: 11, letterSpacing: ".15em", textTransform: "uppercase", color: "#d9b66d" }}>{label}</h3>;
  return <div role="presentation" onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }} style={{ position: "fixed", inset: 0, zIndex: 3000, background: "rgba(0,0,0,.66)", backdropFilter: "blur(14px)", display: "flex", justifyContent: "center", alignItems: "flex-start", padding: "max(10px, env(safe-area-inset-top)) 10px 12px", overflowY: "auto" }}>
    <section role="dialog" aria-modal="true" aria-label="Strimmer Control Centre" onTouchStart={event => { closeSwipeStartY.current = event.touches[0]?.clientY ?? null; }} onTouchEnd={event => { const startY = closeSwipeStartY.current; const endY = event.changedTouches[0]?.clientY ?? 0; closeSwipeStartY.current = null; if (startY !== null && startY <= 110 && startY - endY > 75 && event.currentTarget.scrollTop <= 2) onClose(); }} style={{ width: "min(100%, 760px)", maxHeight: "calc(100dvh - 24px)", overflowY: "auto", overscrollBehavior: "contain", touchAction: "pan-y", borderRadius: 28, padding: "clamp(16px, 3vw, 26px)", color: "#f7f2e8", background: "linear-gradient(155deg, #242117, #090b0f 72%)", border: "1px solid rgba(218,180,98,.38)", boxShadow: "0 28px 100px rgba(0,0,0,.58)" }}>
      <div style={{ width: 42, height: 5, borderRadius: 99, background: "rgba(228,196,119,.58)", margin: "0 auto 14px" }} aria-hidden="true" />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 14 }}>
        <div><p style={{ margin: 0, color: "#d9b66d", fontSize: 10, letterSpacing: ".2em", fontWeight: 800 }}>STRIMMER</p><h2 style={{ margin: "5px 0 0", fontSize: "clamp(1.25rem, 4vw, 1.7rem)" }}>Control Centre</h2><small style={{ color: "rgba(255,255,255,.48)" }}>{deviceLabel} · {theme === "white-gold" ? "White Gold" : "Obsidian Gold"}</small></div>
        <button type="button" onClick={onClose} aria-label="Close Control Centre" style={{ width: 42, height: 42, borderRadius: 15, color: "#f7e6bd", background: "rgba(255,255,255,.07)", border: "1px solid rgba(218,180,98,.24)", cursor: "pointer" }}><X size={20}/></button>
      </div>
      {sectionTitle("Device")}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 9 }}>
        {deviceTiles.map(tile => { const Icon = tile.icon; return <button key={tile.id} type="button" onClick={() => void openTile(tile.panel)} aria-label={tile.label} style={{ minWidth: 0, minHeight: 82, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, padding: "10px 5px", borderRadius: 17, border: "1px solid rgba(218,180,98,.2)", background: "linear-gradient(145deg, rgba(218,180,98,.13), rgba(255,255,255,.035))", color: "#f6e8c7", cursor: "pointer" }}><Icon size={23} strokeWidth={2.15} color="#e4c477"/><span style={{ fontSize: 10, fontWeight: 700, textAlign: "center" }}>{tile.label}</span></button>; })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 10, marginTop: 12 }}>
        <div style={{ padding: 13, borderRadius: 16, background: "rgba(255,255,255,.045)", border: "1px solid rgba(218,180,98,.18)" }}><div style={{ display: "flex", justifyContent: "space-between", color: "#f4e7c8" }}><span><Sun size={15} color="#e4c477" style={{ verticalAlign: "middle" }}/> Brightness</span><strong>{brightness}%</strong></div><input aria-label="Screen brightness" type="range" min="10" max="100" value={brightness} onChange={event => setBrightness(Number(event.target.value))} style={{ width: "100%", accentColor: "#d9b66d", marginTop: 11 }}/></div>
        <div style={{ padding: 13, borderRadius: 16, background: "rgba(255,255,255,.045)", border: "1px solid rgba(218,180,98,.18)" }}><div style={{ display: "flex", justifyContent: "space-between", color: "#f4e7c8" }}><span><Volume2 size={15} color="#e4c477" style={{ verticalAlign: "middle" }}/> Media volume</span><strong>{volume}%</strong></div><input aria-label="Media volume" type="range" min="0" max="100" value={volume} onChange={event => setVolume(Number(event.target.value))} style={{ width: "100%", accentColor: "#d9b66d", marginTop: 11 }}/></div>
      </div>
      {sectionTitle("Strimmer")}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
        {actionButton(DARK_THEME_IDS.includes(theme) ? "Light theme" : "Dark theme", DARK_THEME_IDS.includes(theme) ? Sun : Moon, onToggleTheme)}
        {preferenceTiles.map(item => { const Icon = item.icon; return actionButton(item.label, Icon, () => onTogglePreference(item.key), preferences[item.key]); })}
      </div>
      {sectionTitle("Social & creator")}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
        {quickActions.map(item => { const Icon = item.icon; return actionButton(item.label, Icon, () => { onClose(); onNavigate(item.path); }); })}
      </div>
      {sectionTitle("Creator tools")}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
        {actionButton("Screenshot", Camera, () => void captureScreenshot())}{actionButton("Strimmer Keyboard", Type, onOpenKeyboard)}{actionButton("Emoji Picker", Sparkles, onOpenEmojiPicker)}
        {actionButton("Voice message", Mic, () => { onClose(); onNavigate("/messages?voice=1"); })}
        {actionButton(recordingKind === "screen" ? "Stop screen" : "Screen record", ScreenShare, () => void toggleRecording("screen"), recordingKind === "screen")}
        {actionButton("QR scan", ScanLine, () => qrInputRef.current?.click())}
        {actionButton("Copy link", Copy, () => void copyCurrentLink())}
        {actionButton("Mini player", PictureInPicture2, () => void openPictureInPicture())}
        {actionButton("Translate", Languages, translateSelection)}
        {actionButton("Reading view", BookOpenText, () => onTogglePreference("readerMode"), preferences.readerMode)}
      </div>
      <input ref={qrInputRef} type="file" accept="image/*" hidden onChange={event => void scanQrImage(event)}/>
      {sectionTitle("Accessibility")}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
        {actionButton("Text size", Type, () => { const current = Number(document.documentElement.dataset.strimmerTextScale || "1"); const next = current >= 1.25 ? 1 : current + .1; document.documentElement.dataset.strimmerTextScale = String(next); try { localStorage.setItem("strimmer-text-scale", String(next)); } catch { /* storage may be unavailable */ } setToolStatus("Text size: " + Math.round(next * 100) + "%"); })}
        {actionButton("Reduce motion", Accessibility, () => onTogglePreference("reducedMotion"), preferences.reducedMotion)}
        {actionButton("Focus mode", Focus, () => onTogglePreference("focusMode"), preferences.focusMode)}
      </div>
      {(deviceControlError || toolStatus) && <p role="status" aria-live="polite" style={{ margin: "12px 0 0", color: "#f0d89f", fontSize: 11, lineHeight: 1.5 }}>{toolStatus || deviceControlError}</p>}
      <p style={{ margin: "14px 2px 0", color: "rgba(255,255,255,.42)", fontSize: 10, textAlign: "center" }}>Swipe down from the top edge to open · Tap outside to close</p>
    </section>
  </div>;
}

function LiveViewerRoute({ user, onBack, onSignIn }: { user: User | null; onBack: () => void; onSignIn: () => void }) {
  const { sessionId = "" } = useParams();
  return <LiveViewerPage sessionId={sessionId} user={user} onBack={onBack} onSignIn={onSignIn} />;
}

function StrimmerPresenceHeartbeat({ userId }: { userId: string | null }) {
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const publish = async () => {
      if (!active || document.visibilityState === "hidden") return;
      await (supabase as any).from("strimmer_presence").upsert(
        { user_id: userId, last_seen_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { onConflict: "user_id" }
      );
    };
    void publish();
    const timer = window.setInterval(() => { void publish(); }, 30000);
    const onVisible = () => { if (document.visibilityState === "visible") void publish(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [userId]);
  return null;
}


let strimmerTypingTarget: HTMLElement | null = null;
const strimmerOriginalInputModes = new WeakMap<HTMLElement, string | null>();
function suppressStrimmerNativeKeyboard(element: HTMLElement | null) {
  if (!element) return;
  if (!strimmerOriginalInputModes.has(element)) strimmerOriginalInputModes.set(element, element.getAttribute("inputmode"));
  element.setAttribute("inputmode", "none");
}
function restoreStrimmerNativeKeyboard(element: HTMLElement | null) {
  if (!element || !strimmerOriginalInputModes.has(element)) return;
  const previous = strimmerOriginalInputModes.get(element);
  if (previous === null) element.removeAttribute("inputmode");
  else if (previous !== undefined) element.setAttribute("inputmode", previous);
  strimmerOriginalInputModes.delete(element);
}
const STRIMMER_EMOJIS = ["😀","😃","😄","😁","😆","🥹","😂","🤣","😊","😍","🥰","😘","😎","🤩","🥳","😭","😢","😡","🤔","🙏","👏","👍","👎","❤️","🧡","💛","💚","💙","💜","🖤","🤍","💯","🔥","✨","⭐","🌟","🎉","🎊","🎵","🎶","💎","👑","🚀","🌍","☀️","🌙","🍀","🌹","🫶","🤝","💪","🙌","💃","🕺","🎯","📌","💡","✅","❌","⚡","☕","🍕","🐈","🐕","🦋","🌈"];
const STRIMMER_EMOJI_SEARCH: Record<string,string> = {"😀":"smile happy","😃":"smile happy","😄":"laugh smile","😁":"grin","😆":"laugh","🥹":"tears touched","😂":"laugh cry","🤣":"rolling laugh","😊":"blush smile","😍":"love eyes","🥰":"love hearts","😘":"kiss","😎":"cool","🤩":"star struck","🥳":"party birthday","😭":"cry sad","😢":"sad tear","😡":"angry","🤔":"think","🙏":"pray thanks","👏":"clap","👍":"like good","👎":"dislike bad","❤️":"heart love","💯":"hundred perfect","🔥":"fire hot","✨":"sparkle magic","⭐":"star","🎉":"celebrate party","🎊":"confetti","🎵":"music note","🎶":"music","💎":"diamond gem","👑":"crown king queen","🚀":"rocket launch","🌍":"world earth","☀️":"sun","🌙":"moon night","🌹":"rose flower","🫶":"hands heart love","🤝":"handshake","💪":"strong muscle","🙌":"hands praise","💃":"dance","🕺":"dance","🎯":"target","📌":"pin","💡":"idea light","✅":"check yes","❌":"no cross","⚡":"lightning energy","☕":"coffee","🍕":"pizza","🐈":"cat","🐕":"dog","🦋":"butterfly","🌈":"rainbow"};
function StrimmerKeyboard({ mode, onClose, onEmojiPicker }: { mode: "keyboard" | "emoji"; onClose: () => void; onEmojiPicker: () => void }) {
  const [layout, setLayout] = useState<"letters" | "symbols">("letters");
  const [shift, setShift] = useState(false);
  const [emojiSearch, setEmojiSearch] = useState("");
  const [keyboardTab, setKeyboardTab] = useState<"keys" | "emoji" | "stickers" | "gif" | "tools">(() => mode === "emoji" ? "emoji" : "keys");
  const [keyboardScale, setKeyboardScale] = useState(1);
  const [oneHanded, setOneHanded] = useState(false);
  const [keyboardFloating, setKeyboardFloating] = useState(true);
  const [keyboardTheme, setKeyboardTheme] = useState<"gold" | "pearl" | "obsidian">("gold");
  const [keyboardLanguage, setKeyboardLanguage] = useState(0);
  const [keyboardClipboard, setKeyboardClipboard] = useState<string[]>([]);
  const [communityKeyboardAssets, setCommunityKeyboardAssets] = useState<Array<{id:string;title:string;asset_type:string;mime_type:string;storage_path:string;preview_url:string}>>([]);
  const [keyboardNotice, setKeyboardNotice] = useState("");
  const [keyboardSettingsOpen, setKeyboardSettingsOpen] = useState(false);
  const [panelPosition, setPanelPosition] = useState<{ x: number; y: number }>(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("strimmer-keyboard-panel-position") || "null");
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) return saved;
    } catch {}
    const width = Math.min(760, Math.max(280, window.innerWidth - 20));
    return { x: Math.max(10, (window.innerWidth - width) / 2), y: Math.max(64, (window.innerHeight - 340) / 2) };
  });
  const panelDrag = useRef<{ pointerX: number; pointerY: number; startX: number; startY: number; moved: boolean } | null>(null);
  useEffect(() => {
    const activeTarget = strimmerTypingTarget;
    suppressStrimmerNativeKeyboard(activeTarget);
    const suppressOnFocus = (event: FocusEvent) => {
      const element = event.target;
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || (element instanceof HTMLElement && element.isContentEditable)) {
        strimmerTypingTarget = element;
        suppressStrimmerNativeKeyboard(element);
      }
    };
    document.addEventListener("focusin", suppressOnFocus, true);
    if (activeTarget?.isConnected) {
      activeTarget.blur();
      activeTarget.focus({ preventScroll: true });
    }
    return () => {
      document.removeEventListener("focusin", suppressOnFocus, true);
      restoreStrimmerNativeKeyboard(activeTarget);
      if (strimmerTypingTarget !== activeTarget) restoreStrimmerNativeKeyboard(strimmerTypingTarget);
    };
  }, []);
  useEffect(() => {
    let active = true;
    const db = supabase as any;
    void db.from("strimmer_community_assets").select("id,asset_type,title,storage_path,mime_type").in("asset_type", ["sticker", "emoji"]).eq("is_published", true).order("created_at", { ascending: false }).limit(120).then(async ({data,error}: any) => {
      if (!active || error) return;
      const rows = await Promise.all((data ?? []).map(async (asset: any) => {
        const {data:signed} = await db.storage.from("strimmer-community-assets").createSignedUrl(asset.storage_path, 3600);
        return signed?.signedUrl ? {id:asset.id,title:asset.title,asset_type:asset.asset_type,mime_type:asset.mime_type || "",storage_path:asset.storage_path,preview_url:signed.signedUrl} : null;
      }));
      if (active) setCommunityKeyboardAssets(rows.filter(Boolean) as Array<{id:string;title:string;asset_type:string;mime_type:string;storage_path:string;preview_url:string}>);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const clampPanel = () => setPanelPosition(current => {
      const panel = document.querySelector(".strimmer-keyboard-panel") as HTMLElement | null;
      const width = panel?.offsetWidth ?? Math.min(760, window.innerWidth - 20);
      const height = panel?.offsetHeight ?? 340;
      return { x: Math.min(Math.max(8, current.x), Math.max(8, window.innerWidth - width - 8)), y: Math.min(Math.max(8, current.y), Math.max(8, window.innerHeight - height - 8)) };
    });
    window.addEventListener("resize", clampPanel);
    return () => window.removeEventListener("resize", clampPanel);
  }, []);
  const target = () => {
    const el = strimmerTypingTarget;
    if (!el || !el.isConnected) return;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return el;
    return el;
  };
  const insert = (value: string) => {
    const el = target();
    if (!el) return;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      const input = el;
      const start = input.selectionStart ?? input.value.length, end = input.selectionEnd ?? input.value.length;
      const nextValue = input.value.slice(0, start) + value + input.value.slice(end);
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
      if (setter) setter.call(input, nextValue); else input.value = nextValue;
      const caret = start + value.length;
      input.setSelectionRange(caret, caret);
      input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: value }));
      input.focus({ preventScroll: true });
    } else {
      el.focus();
      document.execCommand("insertText", false, value);
    }
  };
  const addClipboard = (value: string) => setKeyboardClipboard(current => [value, ...current.filter(item => item !== value)].slice(0, 12));
  const editTarget = (action: "undo" | "select" | "copy" | "cut" | "paste") => {
    const el = target();
    if (!el) { setKeyboardNotice("Tap a text field first."); return; }
    el.focus({ preventScroll: true });
    if (action === "undo") { document.execCommand("undo"); setKeyboardNotice("Undo applied."); return; }
    if (action === "select") { if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.select(); else document.execCommand("selectAll"); return; }
    if (action === "copy" || action === "cut") {
      const selected = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? el.value.length) : window.getSelection()?.toString() ?? "";
      if (selected) { addClipboard(selected); void navigator.clipboard?.writeText(selected).catch(() => undefined); if (action === "cut") document.execCommand("delete"); setKeyboardNotice(action === "cut" ? "Selection cut." : "Copied to Strimmer clipboard."); }
      else setKeyboardNotice("Select some text first.");
      return;
    }
    const value = keyboardClipboard[0];
    if (value) insert(value); else setKeyboardNotice("Your Strimmer clipboard is empty.");
  };
  const key = (value: string) => {
    if (value === "⌫") {
      const el = target();
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        const start = el.selectionStart ?? el.value.length, end = el.selectionEnd ?? el.value.length;
        const from = start === end ? Math.max(0, start - 1) : start;
        const nextValue = el.value.slice(0, from) + el.value.slice(end);
        const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")?.set;
        if (setter) setter.call(el, nextValue); else el.value = nextValue;
        el.setSelectionRange(from, from);
        el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward" }));
        el.focus({ preventScroll: true });
      } else if (el) document.execCommand("delete");
      return;
    }
    if (value === "⇧") { setShift(v => !v); return; }
    if (value === "?123") { setLayout("symbols"); return; }
    if (value === "ABC") { setLayout("letters"); return; }
    if (value === "↵") { const el = target(); if (el instanceof HTMLInputElement && el.form) el.form.requestSubmit(); else insert("\n"); return; }
    insert(value === "space" ? " " : shift ? value.toUpperCase() : value);
    if (shift && value.length === 1) setShift(false);
  };
  const rows = layout === "letters" ? (keyboardLanguage === 1 ? ["azertyuiop","qsdfghjkl","⇧wxcvbnm⌫"] : ["qwertyuiop","asdfghjkl","⇧zxcvbnm⌫"]) : ["1234567890","@#$%&-*+()","=/:;!?⌫"];
  const keyStyle: React.CSSProperties = { minWidth: 0, height: 48, border: "1px solid rgba(218,180,98,.3)", borderRadius: 9, background: "linear-gradient(180deg,#fff,#eee9df)", color: "#17140e", fontSize: 18, fontWeight: 700, boxShadow: "0 2px 0 rgba(0,0,0,.2)", touchAction: "manipulation" };
  const activeAssets = communityKeyboardAssets.filter(asset => keyboardTab === "stickers" ? (asset.asset_type === "sticker" || asset.asset_type === "emoji") && asset.mime_type !== "image/gif" : asset.mime_type === "image/gif");
  const panelBackground = keyboardTheme === "pearl" ? "linear-gradient(160deg,#fffdf7,#e9e0ce)" : keyboardTheme === "obsidian" ? "linear-gradient(160deg,#08090d,#17130b)" : "linear-gradient(160deg,#262116,#090a0d)";
  const panelText = keyboardTheme === "pearl" ? "#332818" : "#f8edcf";
  return <section className={"strimmer-keyboard-panel" + (oneHanded ? " is-one-handed" : "")} role="dialog" aria-label="Strimmer Keyboard" style={{ position: "fixed", zIndex: 4100, left: keyboardFloating ? panelPosition.x : 0, top: keyboardFloating ? panelPosition.y : "auto", bottom: keyboardFloating ? "auto" : 0, width: oneHanded ? "min(78vw, 560px)" : "min(760px, calc(100vw - 20px))", transform: oneHanded ? "translateX(0)" : undefined, maxHeight: "calc(100dvh - 16px)", overflowY: "auto", boxSizing: "border-box", padding: "10px max(10px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left))", background: panelBackground, border: "1px solid #c9a65a", borderRadius: keyboardFloating ? 18 : "18px 18px 0 0", boxShadow: "0 14px 50px rgba(0,0,0,.42)", color: panelText, zoom: keyboardScale }}>
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      <div
        onPointerDown={event => {
          if ((event.target as HTMLElement).closest("button")) return;
          const rect = event.currentTarget.parentElement?.parentElement?.getBoundingClientRect();
          if (!rect) return;
          panelDrag.current = { pointerX: event.clientX, pointerY: event.clientY, startX: rect.left, startY: rect.top, moved: false };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          const drag = panelDrag.current;
          if (!drag) return;
          const dx = event.clientX - drag.pointerX, dy = event.clientY - drag.pointerY;
          if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
          if (!drag.moved) return;
          const panel = event.currentTarget.parentElement?.parentElement;
          const width = panel?.getBoundingClientRect().width ?? 760;
          const height = panel?.getBoundingClientRect().height ?? 340;
          setPanelPosition({ x: Math.min(Math.max(8, drag.startX + dx), Math.max(8, window.innerWidth - width - 8)), y: Math.min(Math.max(8, drag.startY + dy), Math.max(8, window.innerHeight - height - 8)) });
        }}
        onPointerUp={event => {
          if (panelDrag.current?.moved) {
            try { window.localStorage.setItem("strimmer-keyboard-panel-position", JSON.stringify(panelPosition)); } catch {}
          }
          panelDrag.current = null;
          if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
        }}
        onPointerCancel={() => { panelDrag.current = null; }}
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 9, cursor: "move", touchAction: "none", userSelect: "none", minHeight: 34 }}
        title="Drag to move the keyboard anywhere"
      >
        <strong style={{ color: "#e3c477", letterSpacing: ".12em", fontSize: 12 }}>⠿ DRAG · STRIMMER {mode === "emoji" ? "EMOJI" : "KEYBOARD"}</strong>
        <div style={{ display: "flex", gap: 7 }}>
          {mode === "keyboard" && <button type="button" onPointerDown={e=>e.preventDefault()} onClick={()=>{ onClose(); window.setTimeout(()=>target()?.focus(), 0); }} style={{ ...keyStyle, height: 34, padding: "0 12px", fontSize: 12 }}>Use phone keyboard</button>}
          <button type="button" aria-label="Close Strimmer keyboard" onClick={onClose} style={{ ...keyStyle, width: 36, height: 34, fontSize: 16 }}>×</button>
        </div>
      </div>
      <nav aria-label="Keyboard sections" style={{display:"flex",gap:6,overflowX:"auto",marginBottom:9}}>
        {(["keys","emoji","stickers","gif","tools"] as const).map(tab=><button key={tab} type="button" onPointerDown={e=>e.preventDefault()} onClick={()=>setKeyboardTab(tab)} style={{...keyStyle,height:34,padding:"0 11px",fontSize:11,whiteSpace:"nowrap",background:keyboardTab===tab?"#d7b96e":"rgba(255,255,255,.1)",color:keyboardTab===tab?"#17140e":panelText,borderColor:"#b8944e"}}>{({keys:"Keyboard",emoji:"Emoji",stickers:"Sticker",gif:"GIF",tools:"Tools"} as const)[tab]}</button>)}
      </nav>
      {keyboardTab === "emoji" ? <>
        <input value={emojiSearch} onChange={e=>setEmojiSearch(e.target.value)} placeholder="Search emojis…" aria-label="Search emojis" style={{ width: "100%", boxSizing: "border-box", marginBottom: 9, padding: 10, borderRadius: 10, border: "1px solid #b8944e", background: "#fff", color: "#15120d" }}/>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(8,minmax(0,1fr))", gap: 5, maxHeight: "34vh", overflowY: "auto" }}>
          {STRIMMER_EMOJIS.filter(e=>!emojiSearch || e.includes(emojiSearch) || (STRIMMER_EMOJI_SEARCH[e] || "").includes(emojiSearch.toLowerCase())).map((emoji,i)=><button type="button" key={emoji+i} onPointerDown={e=>e.preventDefault()} onClick={()=>insert(emoji)} style={{ ...keyStyle, height: 42, fontSize: 23, background: "rgba(255,255,255,.08)", color: panelText, borderColor: "rgba(218,180,98,.2)", boxShadow: "none" }}>{emoji}</button>)}
          {communityKeyboardAssets.filter(asset=>asset.asset_type==="emoji").map(asset=><button type="button" key={asset.id} title={asset.title} onPointerDown={e=>e.preventDefault()} onClick={()=>insert(asset.title)} style={{...keyStyle,height:42,padding:4,background:"rgba(255,255,255,.08)",color:panelText}}><img src={asset.preview_url} alt={asset.title} style={{width:"100%",height:"100%",objectFit:"contain"}}/></button>)}
        </div>
      </> : keyboardTab === "stickers" || keyboardTab === "gif" ? <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8,maxHeight:"42vh",overflowY:"auto"}}>
        {activeAssets.map(asset=><button key={asset.id} type="button" onPointerDown={e=>e.preventDefault()} onClick={()=>{
          if (asset.asset_type === "sticker" && asset.mime_type !== "image/gif") {
            window.dispatchEvent(new CustomEvent("strimmer:send-community-asset", { detail: { id: asset.id, title: asset.title, assetType: asset.asset_type, mimeType: asset.mime_type, storagePath: asset.storage_path } }));
            setKeyboardNotice(asset.title + " sent to the open chat.");
          } else if (asset.mime_type === "image/gif") {
            window.dispatchEvent(new CustomEvent("strimmer:send-community-asset", { detail: { id: asset.id, title: asset.title, assetType: asset.asset_type, mimeType: asset.mime_type, url: asset.preview_url } }));
            setKeyboardNotice(asset.title + " GIF sent to the open chat.");
          } else { insert(asset.title); setKeyboardNotice(asset.title + " inserted."); }
        }} style={{display:"grid",gap:5,padding:6,border:"1px solid rgba(218,180,98,.35)",borderRadius:10,background:"rgba(255,255,255,.08)",color:panelText}}>
          <img src={asset.preview_url} alt={asset.title} style={{width:"100%",height:76,objectFit:"contain",borderRadius:7}}/><small style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{asset.title}{keyboardTab === "stickers" ? " · Send" : ""}</small>
        </button>)}
        {!activeAssets.length && <p style={{gridColumn:"1/-1",textAlign:"center",padding:18,color:panelText}}>{keyboardTab==="gif"?"No published GIFs yet. Admin-published GIFs will appear here.":"No published stickers yet. Admin-published stickers will appear here."}</p>}
      </div> : keyboardTab === "tools" ? <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:7}}>
        {[
          ["Undo",()=>editTarget("undo")],["Select all",()=>editTarget("select")],["Copy",()=>editTarget("copy")],["Cut",()=>editTarget("cut")],["Paste",()=>editTarget("paste")],
          ["One handed",()=>setOneHanded(v=>!v)],["Resize −",()=>setKeyboardScale(v=>Math.max(.75,Number((v-.1).toFixed(2))))],["Resize +",()=>setKeyboardScale(v=>Math.min(1.25,Number((v+.1).toFixed(2))))],
          ["Floating",()=>setKeyboardFloating(true)],["Dock bottom",()=>setKeyboardFloating(false)],["Next language",()=>setKeyboardLanguage(v=>(v+1)%3)],["Settings",()=>setKeyboardSettingsOpen(v=>!v)],
          ["Share text",()=>{const el=target();const textValue=el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : ""; if(navigator.share) void navigator.share({text:textValue||"Using Strimmer Keyboard"}).catch(()=>undefined); else setKeyboardNotice("Sharing is not supported on this device.");}]
        ].map(([label,action])=><button key={label as string} type="button" onPointerDown={e=>e.preventDefault()} onClick={action as ()=>void} style={{...keyStyle,height:42,fontSize:11,background:"rgba(255,255,255,.1)",color:panelText}}>{label as string}</button>)}
      </div> : <div style={{ display: "grid", gap: 6 }}>
        {rows.map((row,i)=><div key={row} style={{ display: "grid", gridTemplateColumns: i===2 ? "1.35fr repeat(7,minmax(0,1fr)) 1.35fr" : "repeat("+row.length+",minmax(0,1fr))", gap: 5 }}>
          {Array.from(row).map((char,j)=><button type="button" key={char+j} onPointerDown={e=>e.preventDefault()} onClick={()=>key(char)} style={{ ...keyStyle, background: char==="⇧" || char==="⌫" ? "#d7b96e" : "#fff" }}>{shift && /^[a-z]$/.test(char) ? char.toUpperCase() : char}</button>)}
        </div>)}
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 4fr 1fr 1.2fr", gap: 5 }}>
          <button type="button" onPointerDown={e=>e.preventDefault()} onClick={()=>setLayout(layout==="letters"?"symbols":"letters")} style={{ ...keyStyle, height: 44, fontSize: 12 }}>{layout==="letters"?"?123":"ABC"}</button>
          <button type="button" onPointerDown={e=>e.preventDefault()} onClick={()=>setKeyboardTab("emoji")} style={{ ...keyStyle, height: 44, fontSize: 17 }}>😊</button>
          <button type="button" onPointerDown={e=>e.preventDefault()} onClick={()=>key("space")} style={{ ...keyStyle, height: 44, fontSize: 12 }}>space</button>
          <button type="button" onPointerDown={e=>e.preventDefault()} onClick={()=>key(",")} style={{ ...keyStyle, height: 44 }}>,</button>
          <button type="button" onPointerDown={e=>e.preventDefault()} onClick={()=>key("↵")} style={{ ...keyStyle, height: 44, fontSize: 15 }}>↵</button>
        </div>
      </div>}
      {keyboardSettingsOpen && <div style={{display:"grid",gap:8,marginTop:8,padding:9,border:"1px solid rgba(218,180,98,.25)",borderRadius:10}}>
        <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><label style={{fontSize:11}}>Theme <select value={keyboardTheme} onChange={e=>setKeyboardTheme(e.target.value as "gold"|"pearl"|"obsidian")}><option value="gold">Gold</option><option value="pearl">Pearl</option><option value="obsidian">Obsidian</option></select></label><span style={{fontSize:11}}>Language: {["English (QWERTY)","French (AZERTY)","Yoruba (QWERTY)"][keyboardLanguage]}</span><button type="button" onClick={()=>setKeyboardClipboard([])} style={{...keyStyle,height:30,fontSize:10}}>Clear clipboard</button></div>
        <strong style={{fontSize:11}}>Clipboard history</strong>
        {keyboardClipboard.length ? keyboardClipboard.map((item,index)=><button key={index} type="button" onPointerDown={e=>e.preventDefault()} onClick={()=>insert(item)} style={{...keyStyle,height:"auto",minHeight:32,padding:7,textAlign:"left",fontSize:11,whiteSpace:"normal",overflowWrap:"anywhere"}}>{item}</button>) : <small style={{opacity:.7}}>Copied text and sticker/GIF links will appear here.</small>}
      </div>}
      {keyboardNotice && <p role="status" style={{margin:"8px 0 0",fontSize:11,color:panelText}}>{keyboardNotice}</p>}
      <p style={{ margin: "8px 0 0", textAlign: "center", color: "rgba(255,255,255,.45)", fontSize: 10 }}>Strimmer Keyboard · White and gold edition · Clipboard {keyboardClipboard.length}/12</p>
    </div>
  </section>;
}

function StrimmerWorkspaceApp() {
  const { user, profile, loading, signOutCurrentUser } = useAuth();
  const navigate = useNavigate();
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "join">("login");
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountError, setAccountError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [unreadMessageCount, setUnreadMessageCount] = useState(0);
  const [showReleaseNotice, setShowReleaseNotice] = useState(false);
  const [controlCentreOpen, setControlCentreOpen] = useState(false);
  const [strimmerInputMode, setStrimmerInputMode] = useState<"keyboard" | "emoji" | null>(null);
  const [keyboardShortcutPosition, setKeyboardShortcutPosition] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("strimmer-keyboard-shortcut-position") || "null");
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) return saved;
    } catch {}
    return { x: Math.max(8, window.innerWidth - 124), y: Math.max(8, window.innerHeight - 174) };
  });
  const keyboardShortcutDrag = useRef<{ pointerX: number; pointerY: number; startX: number; startY: number; moved: boolean } | null>(null);
  const analyticsSessionId = useRef("");
  const analyticsLastRoute = useRef("");
  useEffect(() => {
    const rememberTypingTarget = (event: FocusEvent) => {
      const el = event.target;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable)) strimmerTypingTarget = el;
    };
    const captureActiveTarget = () => {
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable)) strimmerTypingTarget = el;
    };
    const openKeyboard = () => { captureActiveTarget(); suppressStrimmerNativeKeyboard(strimmerTypingTarget); setStrimmerInputMode("keyboard"); };
    const openEmoji = () => { captureActiveTarget(); suppressStrimmerNativeKeyboard(strimmerTypingTarget); setStrimmerInputMode("emoji"); };
    document.addEventListener("focusin", rememberTypingTarget);
    window.addEventListener("strimmer:open-keyboard", openKeyboard);
    window.addEventListener("strimmer:open-emoji", openEmoji);
    return () => { document.removeEventListener("focusin", rememberTypingTarget); window.removeEventListener("strimmer:open-keyboard", openKeyboard); window.removeEventListener("strimmer:open-emoji", openEmoji); };
  }, []);
  const [brightness, setBrightness] = useState(() => {
    try { return Math.min(100, Math.max(10, Number(window.localStorage.getItem("strimmer-screen-brightness")) || 78)); }
    catch { return 78; }
  });
  const [volume, setVolume] = useState(() => {
    try { const saved = window.localStorage.getItem("strimmer-media-volume"); return saved === null ? 62 : Math.min(100, Math.max(0, Number(saved))); }
    catch { return 62; }
  });
  const [deviceControlError, setDeviceControlError] = useState("");
  const [controlPreferences, setControlPreferences] = useState<ControlCentrePreferences>(() => {
    const defaults: ControlCentrePreferences = { doNotDisturb: false, muteSounds: false, dataSaver: false, privacyMode: false, focusMode: false, autoPlay: true, readerMode: false, reducedMotion: false };
    try { const saved = JSON.parse(window.localStorage.getItem("strimmer-control-preferences") || "{}"); return { ...defaults, ...saved }; }
    catch { return defaults; }
  });
  const [controlTheme, setControlTheme] = useState(() => {
    try { return window.localStorage.getItem("strimmer-theme") || "white-gold"; } catch { return "white-gold"; }
  });
  const toggleControlPreference = (key: keyof ControlCentrePreferences) => setControlPreferences(current => ({ ...current, [key]: !current[key] }));
  const toggleControlTheme = () => setControlTheme(current => {
    const next = current === "white-gold" ? "dark-gold" : "white-gold";
    try { window.localStorage.setItem("strimmer-theme", next); } catch { /* storage may be unavailable */ }
    document.documentElement.dataset.strimmerTheme = next;
    return next;
  });
  const toggleDarkLight = () => {
    const next = DARK_THEME_IDS.includes(controlTheme) ? "white-gold" : "dark-gold";
    try { window.localStorage.setItem("strimmer-theme", next); } catch { /* storage may be unavailable */ }
    document.documentElement.dataset.strimmerTheme = next;
    window.dispatchEvent(new CustomEvent("strimmer-theme-change", { detail: next }));
    setControlTheme(next);
  };
  useEffect(() => {
    const sync = (event: Event) => setControlTheme((event as CustomEvent<string>).detail);
    window.addEventListener("strimmer-theme-change", sync);
    return () => window.removeEventListener("strimmer-theme-change", sync);
  }, []);
  useEffect(() => {
    try { window.localStorage.setItem("strimmer-control-preferences", JSON.stringify(controlPreferences)); } catch { /* storage may be unavailable */ }
    const root = document.documentElement;
    root.dataset.strimmerDoNotDisturb = String(controlPreferences.doNotDisturb);
    root.dataset.strimmerMuteSounds = String(controlPreferences.muteSounds);
    root.dataset.strimmerDataSaver = String(controlPreferences.dataSaver);
    root.dataset.strimmerPrivacyMode = String(controlPreferences.privacyMode);
    root.dataset.strimmerFocusMode = String(controlPreferences.focusMode);
    root.dataset.strimmerAutoPlay = String(controlPreferences.autoPlay);
    root.dataset.strimmerReaderMode = String(controlPreferences.readerMode);
    root.dataset.strimmerReducedMotion = String(controlPreferences.reducedMotion);
  }, [controlPreferences]);
  useEffect(() => {
    document.documentElement.dataset.strimmerTheme = controlTheme;
    try { window.localStorage.setItem("strimmer-theme", controlTheme); } catch { /* storage may be unavailable */ }
  }, [controlTheme]);
  useEffect(() => {
    const remembered = new WeakMap<HTMLMediaElement, boolean>();
    const apply = (element: HTMLMediaElement) => {
      if (controlPreferences.muteSounds) {
        if (!remembered.has(element)) remembered.set(element, element.muted);
        element.muted = true;
      } else if (remembered.has(element)) {
        element.muted = remembered.get(element) ?? false;
        remembered.delete(element);
      }
    };
    document.querySelectorAll("audio, video").forEach(element => apply(element as HTMLMediaElement));
    const observer = new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
      if (node instanceof HTMLMediaElement) apply(node);
      else if (node instanceof HTMLElement) node.querySelectorAll("audio, video").forEach(element => apply(element as HTMLMediaElement));
    })));
    observer.observe(document.body, { childList: true, subtree: true });
    return () => { observer.disconnect(); document.querySelectorAll("audio, video").forEach(element => apply(element as HTMLMediaElement)); };
  }, [controlPreferences.muteSounds]);
  useEffect(() => {
    const limitMedia = controlPreferences.dataSaver || !controlPreferences.autoPlay;
    const apply = (element: HTMLMediaElement) => {
      if (limitMedia) {
        if (element.dataset.strimmerOriginalAutoplay === undefined) element.dataset.strimmerOriginalAutoplay = element.autoplay ? "true" : "false";
        element.autoplay = false; element.preload = "metadata"; element.pause();
      } else if (element.dataset.strimmerOriginalAutoplay !== undefined) {
        element.autoplay = element.dataset.strimmerOriginalAutoplay === "true";
        delete element.dataset.strimmerOriginalAutoplay;
      }
    };
    document.querySelectorAll("video, audio").forEach(element => apply(element as HTMLMediaElement));
    const observer = new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
      if (node instanceof HTMLMediaElement) apply(node);
      else if (node instanceof HTMLElement) node.querySelectorAll("audio, video").forEach(element => apply(element as HTMLMediaElement));
    })));
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [controlPreferences.dataSaver, controlPreferences.autoPlay]);
  useEffect(() => {
    const root = document.documentElement;
    const styleId = "strimmer-control-centre-preferences";
    let style = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!style) { style = document.createElement("style"); style.id = styleId; document.head.appendChild(style); }
    style.textContent = `
      html[data-strimmerReducedMotion="true"] *, html[data-strimmerReducedMotion="true"] *::before, html[data-strimmerReducedMotion="true"] *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; scroll-behavior: auto !important; transition-duration: .01ms !important; }
      html[data-strimmerPrivacyMode="true"] .strimmer-floating-chat-message, html[data-strimmerPrivacyMode="true"] .app-topbar-profile, html[data-strimmerPrivacyMode="true"] .app-sidebar-user .app-user-copy { filter: blur(7px); }
      html[data-strimmerPrivacyMode="true"] .strimmer-floating-chat-message:hover, html[data-strimmerPrivacyMode="true"] .app-topbar-profile:hover, html[data-strimmerPrivacyMode="true"] .app-sidebar-user:hover .app-user-copy { filter: none; }
      html[data-strimmerFocusMode="true"] .app-unread-badge, html[data-strimmerFocusMode="true"] .app-unread-dot, html[data-strimmerDoNotDisturb="true"] .app-unread-badge, html[data-strimmerDoNotDisturb="true"] .app-unread-dot { display: none !important; }
      html[data-strimmerReaderMode="true"] .app-content { max-width: 900px; margin-inline: auto; line-height: 1.8; }
      html[data-strimmerTextScale] .app-content { font-size: calc(1em * var(--strimmer-text-scale, 1)); }
      html[data-strimmerDataSaver="true"] video[autoplay], html[data-strimmerDataSaver="true"] img[data-high-bandwidth="true"] { content-visibility: auto; }
    `;
    const scale = window.localStorage.getItem("strimmer-text-scale") || "1";
    root.style.setProperty("--strimmer-text-scale", scale);
    return () => { /* Keep the preferences stylesheet active across app routes. */ };
  }, []);
  useEffect(() => {
    if (!user) return;
    let active = true;
    let watchId: number | null = null;
    let trackedShareId: string | null = null;
    let expiryTimer: number | null = null;
    let lastWriteAt = 0;
    const stopTracking = () => {
      if (watchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
      watchId = null;
      trackedShareId = null;
      if (expiryTimer !== null) window.clearTimeout(expiryTimer);
      expiryTimer = null;
    };
    const trackShare = async (shareId?: string) => {
      const query = (supabase as any).from("strimmer_live_location_shares").select("id,expires_at,stopped_at")
        .eq("owner_id", user.id).is("stopped_at", null).gt("expires_at", new Date().toISOString());
      const { data, error } = shareId ? await query.eq("id", shareId).maybeSingle() : await query.order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!active) return;
      if (error || !data) { if (!shareId || trackedShareId === shareId) stopTracking(); return; }
      if (trackedShareId === data.id) return;
      stopTracking();
      if (!navigator.geolocation) return;
      trackedShareId = data.id;
      const remaining = new Date(data.expires_at).getTime() - Date.now();
      expiryTimer = window.setTimeout(stopTracking, Math.max(0, remaining));
      const currentShareId = data.id;
      watchId = navigator.geolocation.watchPosition(async position => {
        if (!active || trackedShareId !== currentShareId) return;
        const now = Date.now();
        if (now - lastWriteAt < 8000) return;
        lastWriteAt = now;
        const { error: updateError } = await (supabase as any).from("strimmer_live_location_shares").update({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy_m: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
          updated_at: new Date().toISOString()
        }).eq("id", currentShareId).eq("owner_id", user.id).is("stopped_at", null);
        if (updateError) console.warn("Strimmer live location update failed:", updateError.message);
      }, geoError => {
        if (active && trackedShareId === currentShareId) console.warn("Strimmer live location watch failed:", geoError.message);
      }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    };
    void trackShare();
    const channel = supabase.channel("strimmer-global-live-location-" + user.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "strimmer_live_location_shares", filter: "owner_id=eq." + user.id }, (payload: any) => {
        if (payload.new?.id) void trackShare(payload.new.id);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "strimmer_live_location_shares", filter: "owner_id=eq." + user.id }, (payload: any) => {
        if (payload.new?.stopped_at || new Date(payload.new?.expires_at || 0).getTime() <= Date.now()) stopTracking();
        else if (payload.new?.id && payload.new.id !== trackedShareId) void trackShare(payload.new.id);
      })
      .subscribe();
    return () => { active = false; stopTracking(); void supabase.removeChannel(channel); };
  }, [user?.id]);
  useEffect(() => {
    try { window.localStorage.setItem("strimmer-screen-brightness", String(brightness)); } catch { /* storage may be unavailable */ }
    if (hasNativeDeviceControls()) {
      void setNativeDeviceBrightness(brightness).then(() => setDeviceControlError("")).catch((cause) => {
        setDeviceControlError(cause instanceof Error ? cause.message : "Could not change device brightness.");
      });
      return;
    }
    const shade = document.createElement("div");
    shade.setAttribute("aria-hidden", "true");
    Object.assign(shade.style, { position: "fixed", inset: "0", zIndex: "2999", pointerEvents: "none", background: "#000", opacity: String(1 - brightness / 100), transition: "opacity 100ms linear" });
    document.body.appendChild(shade);
    return () => shade.remove();
  }, [brightness]);
  useEffect(() => {
    try { window.localStorage.setItem("strimmer-media-volume", String(volume)); } catch { /* storage may be unavailable */ }
    if (hasNativeDeviceControls()) {
      void setNativeDeviceVolume(volume).then(() => setDeviceControlError("")).catch((cause) => {
        setDeviceControlError(cause instanceof Error ? cause.message : "Could not change device volume.");
      });
      return;
    }
    const applyVolume = (root: ParentNode) => {
      root.querySelectorAll("audio, video").forEach((element) => {
        try { (element as HTMLMediaElement).volume = volume / 100; } catch { /* media may be controlled by the browser */ }
      });
    };
    applyVolume(document);
    const observer = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node instanceof HTMLElement) {
          if (node.matches("audio, video")) {
            try { (node as HTMLMediaElement).volume = volume / 100; } catch { /* media may be controlled by the browser */ }
          }
          applyVolume(node);
        }
      }));
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [volume]);
  const touchStartY = useRef(0);
  useEffect(() => {
    try { if (window.localStorage.getItem("strimmer-v2-0-0-new-year-notice-dismissed") !== "yes") setShowReleaseNotice(true); }
    catch { setShowReleaseNotice(true); }
  }, []);
  function dismissReleaseNotice() {
    try { window.localStorage.setItem("strimmer-v2-0-0-new-year-notice-dismissed", "yes"); } catch { /* storage may be unavailable */ }
    setShowReleaseNotice(false);
  }
  useEffect(() => {
    let active = true;
    if (!user) {
      setUnreadNotificationCount(0);
      return () => { active = false; };
    }
    const refreshUnreadCount = async () => {
      try {
        const count = await getUnreadNotificationCount(user.id);
        if (active) setUnreadNotificationCount(count);
      } catch {
        // Retain the last known count during temporary network failures.
      }
    };
    void refreshUnreadCount();
    const channel = supabase.channel("strimmer-global-notification-count-" + user.id)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "strimmer_notifications",
        filter: "recipient_id=eq." + user.id,
      }, () => { void refreshUnreadCount(); })
      .subscribe();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshUnreadCount();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshUnreadCount();
    }, 60000);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    if (!user) {
      setUnreadMessageCount(0);
      return () => { active = false; };
    }
    const refreshUnreadMessages = async () => {
      const { count, error } = await supabase.from("direct_messages")
        .select("id", { count: "exact", head: true })
        .neq("sender_id", user.id).is("read_at", null);
      if (active && !error) setUnreadMessageCount(count ?? 0);
    };
    void refreshUnreadMessages();
    const channel = supabase.channel("strimmer-global-unread-messages-" + user.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_messages" }, () => {
        void refreshUnreadMessages();
      })
      .subscribe();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshUnreadMessages();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshUnreadMessages();
    }, 45000);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    if (!user) { setIsAdmin(false); return () => { active = false; }; }
    void supabase.from("strimmer_admin_users").select("user_id").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => { if (active) setIsAdmin(Boolean(data)); });
    return () => { active = false; };
  }, [user?.id]);
  const location = useLocation();
  useEffect(() => {
    const routeKey = location.pathname + location.search;
    if (analyticsLastRoute.current === routeKey) return;
    const firstPageView = !analyticsLastRoute.current;
    analyticsLastRoute.current = routeKey;
    try {
      if (!analyticsSessionId.current) {
        analyticsSessionId.current = window.sessionStorage.getItem("strimmer-analytics-session") || (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "session-" + Math.random().toString(36).slice(2));
        window.sessionStorage.setItem("strimmer-analytics-session", analyticsSessionId.current);
      }
    } catch {
      if (!analyticsSessionId.current) analyticsSessionId.current = "session-" + Math.random().toString(36).slice(2);
    }
    const params = new URLSearchParams(location.search);
    let attribution: Record<string, string> = {};
    try {
      attribution = JSON.parse(window.sessionStorage.getItem("strimmer-analytics-attribution") || "{}");
      if (firstPageView) {
        let referrerHost = "";
        try {
          if (document.referrer) {
            const referrer = new URL(document.referrer);
            if (referrer.hostname !== window.location.hostname) referrerHost = referrer.hostname.slice(0, 120);
          }
        } catch { /* Ignore malformed referrer values. */ }
        attribution = {
          referrer_host: referrerHost,
          utm_source: (params.get("utm_source") || "").slice(0, 80),
          utm_medium: (params.get("utm_medium") || "").slice(0, 80),
          utm_campaign: (params.get("utm_campaign") || "").slice(0, 120),
          utm_content: (params.get("utm_content") || "").slice(0, 120)
        };
        window.sessionStorage.setItem("strimmer-analytics-attribution", JSON.stringify(attribution));
      }
    } catch { /* Session storage can be disabled by browser privacy settings. */ }
    const agent = navigator.userAgent || "";
    const deviceType = /tablet|ipad/i.test(agent) ? "Tablet" : /mobile|android|iphone/i.test(agent) ? "Mobile" : "Desktop";
    const metadata = {
      session_id: analyticsSessionId.current,
      referrer_host: String(attribution.referrer_host || ""),
      utm_source: String(attribution.utm_source || ""),
      utm_medium: String(attribution.utm_medium || ""),
      utm_campaign: String(attribution.utm_campaign || ""),
      utm_content: String(attribution.utm_content || ""),
      device_type: deviceType
    };
    void supabase.from("strimmer_analytics_events").insert({
      user_id: user?.id || null,
      event_name: "page_view",
      page_path: location.pathname.slice(0, 300),
      metadata
    }).then(({ error }) => {
      if (error) console.debug("Strimmer page analytics skipped:", error.message);
    });
  }, [location.pathname, location.search, user?.id]);
  function openAuth(mode: "login" | "join") { setAuthMode(mode); setAuthOpen(true); }
  async function handleAccountAction() {
    if (!user) { openAuth("login"); return; }
    setAccountBusy(true); setAccountError("");
    try { await signOutCurrentUser(); navigate("/"); setSidebarOpen(false); }
    catch (cause) { setAccountError(cause instanceof Error ? cause.message : "Could not sign out."); }
    finally { setAccountBusy(false); }
  }
  const visibleNavGroups = isAdmin ? [...navGroups, { title: "Administration", items: [{ path: "/admin", label: "Admin Control Centre", icon: Shield }] }] : navGroups;
  const allNavItems = [...visibleNavGroups.flatMap(group => group.items), { path: "/settings", label: "Settings", icon: SettingsIcon }];
  const currentTitle = allNavItems.find(item => item.path === location.pathname)?.label || "Strimmer";
  return <div className="strimmer-app-shell" onTouchStart={event => { touchStartY.current = event.touches[0]?.clientY ?? 0; }} onTouchEnd={event => { const endY = event.changedTouches[0]?.clientY ?? 0; if (!controlCentreOpen && touchStartY.current <= 120 && endY - touchStartY.current > 70) setControlCentreOpen(true); touchStartY.current = 0; }}><NativeNotificationBridge userId={user?.id ?? null} /><StrimmerPresenceHeartbeat userId={user?.id ?? null} />
    {sidebarOpen && <button className="app-sidebar-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
    <aside className={sidebarOpen ? "app-sidebar is-open" : "app-sidebar"}>
      <Link className="app-brand" to="/" onClick={() => setSidebarOpen(false)}>STRIMMER<span>.</span><small>CREATIVE UNIVERSE</small></Link>
      <div className="app-sidebar-scroll">{visibleNavGroups.map(group => <div className="app-nav-group" key={group.title}><p>{group.title}</p>{group.items.filter(item => !(item.path === "/creator-studio" || item.path === "/notifications") || user).map(item => <NavLink end={item.path === "/"} key={item.path} to={item.path} onClick={() => setSidebarOpen(false)} className={({isActive}) => isActive ? "app-nav-link is-active" : "app-nav-link"}><span className="app-nav-icon"><item.icon size={18} strokeWidth={1.8} /></span><span className="app-nav-label">{item.label}</span>{item.path === "/notifications" && unreadNotificationCount > 0 && <span className="app-unread-badge" aria-label={unreadNotificationCount + " unread notifications"}>{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</span>}{item.path === "/messages" && unreadMessageCount > 0 && <span className="app-unread-badge" aria-label={unreadMessageCount + " unread messages"}>{unreadMessageCount > 99 ? "99+" : unreadMessageCount}</span>}</NavLink>)}</div>)}</div>
      <div className="app-sidebar-bottom">{user ? <><NavLink to="/profile" onClick={() => setSidebarOpen(false)} className={({isActive}) => isActive ? "app-nav-link is-active" : "app-nav-link"}><span className="app-nav-icon"><UserRound size={18} /></span><span>My profile</span></NavLink><NavLink to="/account" onClick={() => setSidebarOpen(false)} className={({isActive}) => isActive ? "app-nav-link is-active" : "app-nav-link"}><span className="app-nav-icon"><Shield size={18} /></span><span>Account</span></NavLink></> : null}
        <NavLink to="/settings" onClick={() => setSidebarOpen(false)} className={({isActive}) => isActive ? "app-nav-link is-active" : "app-nav-link"}><span className="app-nav-icon"><SettingsIcon size={18} /></span><span>Settings</span></NavLink>
        <div className="app-sidebar-user"><div className="app-user-avatar">{(profile?.display_name?.[0] || user?.email?.[0] || "S").toUpperCase()}</div><div className="app-user-copy"><strong>{profile?.display_name || (user ? user.email : "Guest")}</strong><small>{user ? (isAdmin ? "Strimmer administrator" : "Strimmer account") : "Explore as guest"}</small></div><button title={user ? "Sign out" : "Log in"} onClick={() => void handleAccountAction()} disabled={loading || accountBusy}>{user ? <LogOut size={17} /> : <LogIn size={17} />}</button></div>
      </div>
    </aside>
    <section className="app-main-column"><header className="app-topbar"><div className="app-topbar-left"><button className="app-menu-toggle" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={18} /><small>MENU</small></button><span className="app-breadcrumb">Workspace <i>/</i> <strong>{currentTitle}</strong></span></div><div className="app-topbar-actions"><button type="button" aria-label="Open Strimmer Control Centre" title="Control Centre" className="app-topbar-icon" onClick={() => setControlCentreOpen(true)}><Wifi size={18} /></button><Link to="/notifications" aria-label={unreadNotificationCount > 0 ? "Notifications, " + unreadNotificationCount + " unread" : "Notifications"} className="app-topbar-icon app-notification-topbar" title={unreadNotificationCount > 0 ? unreadNotificationCount + " unread notifications" : "Notifications"}><Bell size={18} />{unreadNotificationCount > 0 && <span className="app-unread-badge app-unread-badge-floating" aria-hidden="true">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</span>}</Link><TourGuide userId={user?.id ?? null} />{user ? <Link to="/profile" className="app-topbar-profile">{profile?.display_name || "My account"}</Link> : <button className="button button-gold" onClick={() => openAuth("join")}>Join Strimmer</button>}</div></header>
      {accountError && <p className="global-error" role="alert">{accountError}</p>}<PlatformAnnouncementBanner /><div className="app-content"><AppRoutes user={user} profile={profile} openAuth={openAuth} /></div><footer className="app-footer"><span>STRIMMER</span><span>{loading ? "Restoring your account…" : "Built by Black Organization"}</span></footer>
    <nav className="app-mobile-dock" aria-label="Main">
      <NavLink to="/" end className={({isActive}) => isActive ? "app-dock-link is-active" : "app-dock-link"}><House size={22} /><small>Home</small></NavLink>
      <NavLink to="/discover" className={({isActive}) => isActive ? "app-dock-link is-active" : "app-dock-link"}><Search size={22} /><small>Discover</small></NavLink>
      <NavLink to="/stm-store" className={({isActive}) => isActive ? "app-dock-link is-active" : "app-dock-link"}><ShoppingBag size={22} /><small>Store</small></NavLink>
      <NavLink to="/messages" className={({isActive}) => isActive ? "app-dock-link is-active" : "app-dock-link"}><span className="app-dock-message-icon"><MessageCircle size={22} />{unreadMessageCount > 0 && <i className="app-unread-dot" aria-label={unreadMessageCount + " unread messages"} />}</span><small>Messages</small></NavLink>
      <NavLink to={user ? "/profile" : "/settings"} className={({isActive}) => isActive ? "app-dock-link is-active" : "app-dock-link"}>{user && profile?.avatar_url ? <img className="app-dock-avatar" src={profile.avatar_url} alt="" /> : <UserRound size={22} />}<small>{user ? "Profile" : "Account"}</small></NavLink>
    </nav>
    </section>
    {controlCentreOpen && <StrimmerControlCentre onClose={() => setControlCentreOpen(false)} onNavigate={(path) => navigate(path)} onOpenKeyboard={() => { setControlCentreOpen(false); window.dispatchEvent(new Event("strimmer:open-keyboard")); }} onOpenEmojiPicker={() => { setControlCentreOpen(false); window.dispatchEvent(new Event("strimmer:open-emoji")); }} brightness={brightness} setBrightness={setBrightness} volume={volume} setVolume={setVolume} deviceControlError={deviceControlError} setDeviceControlError={setDeviceControlError} preferences={controlPreferences} onTogglePreference={toggleControlPreference} theme={controlTheme} onToggleTheme={toggleDarkLight} />}
    {!strimmerInputMode && !showReleaseNotice && <button
      type="button"
      className="strimmer-keyboard-shortcut"
      aria-label="Open Strimmer Keyboard — drag to move"
      title="Hold and drag to move · Tap to open"
      style={{ left: keyboardShortcutPosition.x, top: keyboardShortcutPosition.y }}
      onPointerDown={(event) => {
        event.preventDefault();
        const rect = event.currentTarget.getBoundingClientRect();
        keyboardShortcutDrag.current = { pointerX: event.clientX, pointerY: event.clientY, startX: rect.left, startY: rect.top, moved: false };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const drag = keyboardShortcutDrag.current;
        if (!drag || !(event.buttons & 1 || event.pointerType === "touch")) return;
        const dx = event.clientX - drag.pointerX, dy = event.clientY - drag.pointerY;
        if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
        if (!drag.moved) return;
        const width = event.currentTarget.offsetWidth, height = event.currentTarget.offsetHeight;
        setKeyboardShortcutPosition({
          x: Math.min(Math.max(8, drag.startX + dx), Math.max(8, window.innerWidth - width - 8)),
          y: Math.min(Math.max(8, drag.startY + dy), Math.max(8, window.innerHeight - height - 8))
        });
      }}
      onPointerUp={(event) => {
        const drag = keyboardShortcutDrag.current;
        if (!drag) return;
        if (drag.moved) {
          try { window.localStorage.setItem("strimmer-keyboard-shortcut-position", JSON.stringify(keyboardShortcutPosition)); } catch {}
        } else {
          window.dispatchEvent(new Event("strimmer:open-keyboard"));
        }
        keyboardShortcutDrag.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={() => { keyboardShortcutDrag.current = null; }}
      onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") window.dispatchEvent(new Event("strimmer:open-keyboard")); }}
    ><Keyboard size={21} strokeWidth={2.4} /><span>Keyboard</span><span className="strimmer-keyboard-grip" aria-hidden="true">⠿</span></button>}
    {strimmerInputMode && <StrimmerKeyboard mode={strimmerInputMode} onClose={() => setStrimmerInputMode(null)} onEmojiPicker={() => setStrimmerInputMode("emoji")} />}
    <style>{`
      .strimmer-keyboard-shortcut {
        position: fixed;
        z-index: 2400;
        touch-action: none;
        user-select: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 48px;
        padding: 0 16px;
        border: 1px solid rgba(190, 148, 55, .72);
        border-radius: 999px;
        color: #8c6416;
        background: #fff;
        box-shadow: 0 8px 28px rgba(0,0,0,.16), 0 0 0 3px rgba(190,148,55,.10);
        font: inherit;
        font-size: 13px;
        font-weight: 800;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
      }
      .strimmer-keyboard-shortcut:active { transform: scale(.97); cursor: grabbing; }
      .strimmer-keyboard-grip { margin-left: 2px; opacity: .55; font-size: 16px; line-height: 1; }
      .strimmer-keyboard-shortcut { position: fixed; }
      html[data-strimmerTheme="dark-gold"] .strimmer-keyboard-shortcut,
      html[data-strimmerTheme="midnight"] .strimmer-keyboard-shortcut,
      html[data-strimmerTheme="royal"] .strimmer-keyboard-shortcut {
        color: #f1d28b;
        background: #111;
        border-color: rgba(218,180,98,.72);
      }
    `}</style>
    <AuthDialog open={authOpen} initialMode={authMode} onClose={() => setAuthOpen(false)} />
    <IncomingCalls user={user} />
    {user && <FloatingChatBubbles userId={user.id} />}
    {showReleaseNotice && <div className="release-notice-backdrop" role="presentation"><section className="release-notice release-notice-v2" role="dialog" aria-modal="true" aria-labelledby="release-notice-title"><span className="release-notice-mark release-v2-mark"><Sparkles size={26} /><i aria-hidden="true" /></span><p className="eyebrow">STRIMMER · VERSION 2.0.0</p><h2 id="release-notice-title">Happy 🎊 New Year 2027!</h2><p className="release-intro">A new year. A stronger Strimmer. Thank you for growing with us, creating with us and making this community what it is.</p><div className="release-feature-grid release-feature-grid-v2"><article><span><MessageCircle size={18} /></span><strong>Better messaging</strong><small>Message replies, voice notes, media sharing, reactions, read receipts and floating chat bubbles.</small></article><article><span><MapPin size={18} /></span><strong>Location experience</strong><small>A more immersive map view, clearer nearby members and improved mobile layout.</small></article><article><span><Bell size={18} /></span><strong>Notifications</strong><small>Expanded activity alerts for messages, posts, statuses, likes, comments and reactions.</small></article><article><span><Film size={18} /></span><strong>Shorts & creator tools</strong><small>Short-form video creation, creator features and a richer Listen & Watch experience.</small></article><article><span><Sparkles size={18} /></span><strong>App experience upgrades</strong><small>Refined navigation, interface improvements, status indicators and ongoing performance fixes.</small></article></div><div className="release-next release-break-notice"><span className="release-next-dot" /><span><strong>We’re taking a short break.</strong><small>The Strimmer team is stepping away for a little rest. We’ll resume Strimmer upgrades on <b>January 2, 2027</b>. Until then, thank you for your patience and for being part of our journey. Keep creating, connecting and enjoying Strimmer. 🎊</small></span></div><div className="release-actions"><button className="button button-gold" type="button" onClick={dismissReleaseNotice}>Continue to Strimmer <ArrowRight size={16} aria-hidden="true" /></button></div><small className="release-note-foot">From the Strimmer team · Black Organization</small></section></div>}
  </div>;
}

export function App() {
  const isEmbeddedAuction = window.location.hostname === "auction.blackorganization.org"
    && new URLSearchParams(window.location.search).get("strimmer_embed") === "1";
  return isEmbeddedAuction ? <AuctionEmbeddedView /> : <StrimmerWorkspaceApp />;
}

