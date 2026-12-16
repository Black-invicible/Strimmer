import { useState } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { AccountCategoriesPage, AuthDialog, PeopleDirectoryPage, ProfilePage, useAuth } from "../features/identity";
import { SocialFeedPage } from "../features/social/ui/SocialFeedPage";
import { NotificationCenterPage } from "../features/notifications/ui/NotificationCenterPage";
import { CreatorStudioPage } from "../features/creator-studio/ui/CreatorStudioPage";
import { MarketplacePage } from "../features/marketplace/ui/MarketplacePage";
import { MessagesPage } from "../features/messaging/ui/MessagesPage";
import { WatchPage } from "../features/watch/ui/WatchPage";
import { StudyPage } from "../features/study/ui/StudyPage";

const destinations = [
  { path: "/feed", label: "Community", detail: "Share updates, meet creators and join conversations.", icon: "✳" },
  { path: "/discover", label: "Discover", detail: "Find people, creative talent and new voices.", icon: "⌕" },
  { path: "/watch", label: "Watch", detail: "A dedicated home for video and live experiences.", icon: "▶" },
  { path: "/study", label: "Study", detail: "Learning spaces, courses and creator-led classes.", icon: "▤" },
  { path: "/marketplace", label: "Marketplace", detail: "Explore ebooks, stories, art, audio and music.", icon: "◇" },
  { path: "/auctions", label: "Auctions", detail: "Discover original work and collector listings.", icon: "♢" },
  { path: "/messages", label: "Messages", detail: "Private and group conversations.", icon: "✉" },
  { path: "/creator-studio", label: "Creator Studio", detail: "Publish and manage your creative work.", icon: "✦" },
] as const;

function HomePage({ user, onJoin }: { user: User | null; onJoin: () => void }) {
  return <main className="home-page container-fluid">
    <section className="hero">
      <p className="eyebrow">A connected creative world</p>
      <h1>Stories. Art. Sound.<br /><em>One Strimmer.</em></h1>
      <p className="hero-copy">Create, discover, learn, connect and build with people moving culture forward.</p>
      <div className="hero-actions"><Link className="button button-gold" to="/feed">Explore the community</Link>{!user && <button className="button button-outline" type="button" onClick={onJoin}>Create your account</button>}{user && <Link className="button button-outline" to="/creator-studio">Open Creator Studio</Link>}</div>
    </section>
    <section className="world-section" aria-labelledby="world-title">
      <div className="section-heading"><p className="eyebrow">One platform, many spaces</p><h2 id="world-title">Choose your world.</h2></div>
      <div className="row g-3 world-grid">{destinations.map((item, index) => <div className="col-12 col-sm-6 col-xl-3" key={item.path}><Link className="world-card h-100 d-block" to={item.path}><span className="world-number">{String(index + 1).padStart(2, "0")} · {item.icon}</span><h3>{item.label}</h3><p>{item.detail}</p><span className="world-card-link">Explore space ↗</span></Link></div>)}</div>
    </section>
  </main>;
}

function PlannedFeaturePage({ title, description }: { title: string; description: string }) {
  return <main className="feature-placeholder container"><Link className="text-button" to="/">← Back to Strimmer</Link><section className="feature-placeholder-panel"><p className="eyebrow">Strimmer feature space</p><h1>{title}</h1><p>{description}</p><div className="feature-status"><span /> This space has its own route. Its full feature workflow is still being built and is not live yet.</div><Link className="button button-gold" to="/feed">Visit the community</Link></section></main>;
}

function AuthRequired({ onSignIn }: { onSignIn: () => void }) {
  return <main className="feature-placeholder container"><section className="feature-placeholder-panel"><p className="eyebrow">Your Strimmer account</p><h1>Sign in to continue.</h1><p>This area is available to signed-in members.</p><button className="button button-gold" type="button" onClick={onSignIn}>Log in</button></section></main>;
}

function AppRoutes({ user, profile, openAuth }: { user: User | null; profile: ReturnType<typeof useAuth>["profile"]; openAuth: (mode: "login" | "join") => void }) {
  const navigate = useNavigate();
  return <Routes>
    <Route path="/" element={<HomePage user={user} onJoin={() => openAuth("join")} />} />
    <Route path="/feed" element={<SocialFeedPage user={user} profile={profile} onSignIn={() => openAuth("login")} />} />
    <Route path="/discover" element={<PeopleDirectoryPage onBack={() => navigate("/")} />} />
    <Route path="/marketplace" element={<MarketplacePage onBack={() => navigate("/")} />} />
    <Route path="/creator-studio" element={user ? <CreatorStudioPage user={user} onBack={() => navigate("/")} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/notifications" element={user ? <NotificationCenterPage user={user} onBack={() => navigate("/")} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/messages" element={user ? <MessagesPage user={user} onBack={() => navigate("/")} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/profile" element={user ? <ProfilePage onBack={() => navigate("/")} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/account" element={user ? <AccountCategoriesPage onBack={() => navigate("/")} /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
    <Route path="/watch" element={<WatchPage />} />
    <Route path="/study" element={<StudyPage user={user} onSignIn={() => openAuth("login")} />} />
    <Route path="/auctions" element={<PlannedFeaturePage title="Auctions" description="A dedicated space for original art listings, bids and collector activity." />} />
    
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

export function App() {
  const { user, profile, loading, signOutCurrentUser } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "join">("login");
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountError, setAccountError] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  function openAuth(mode: "login" | "join") { setAuthMode(mode); setAuthOpen(true); }
  async function handleAccountAction() {
    if (!user) { openAuth("login"); return; }
    setAccountBusy(true); setAccountError("");
    try { await signOutCurrentUser(); navigate("/"); }
    catch (cause) { setAccountError(cause instanceof Error ? cause.message : "Could not sign out."); }
    finally { setAccountBusy(false); }
  }
  return <div className="strimmer-shell">
    <header className="topbar navbar navbar-expand-xl">
      <Link className="wordmark navbar-brand" to="/" aria-label="Strimmer home">STRIMMER<span>.</span></Link>
      <nav className="topbar-actions" aria-label="Main navigation">
        <NavLink className={({ isActive }) => isActive ? "button button-outline nav-current" : "button button-outline"} to="/feed">Community</NavLink>
        <NavLink className={({ isActive }) => isActive ? "button button-outline nav-current" : "button button-outline"} to="/discover">Discover</NavLink>
        <NavLink className={({ isActive }) => isActive ? "button button-outline nav-current" : "button button-outline"} to="/watch">Watch</NavLink>
        <NavLink className={({ isActive }) => isActive ? "button button-outline nav-current" : "button button-outline"} to="/study">Study</NavLink>
        <NavLink className={({ isActive }) => isActive ? "button button-outline nav-current" : "button button-outline"} to="/marketplace">Marketplace</NavLink>
        {user && <NavLink className={({ isActive }) => isActive ? "button button-outline nav-current" : "button button-outline"} to="/notifications">Alerts</NavLink>}
        {user && <NavLink className={({ isActive }) => isActive ? "button button-outline nav-current" : "button button-outline"} to="/creator-studio">Studio</NavLink>}
        {user && <NavLink className={({ isActive }) => isActive ? "button button-outline nav-current" : "button button-outline"} to="/profile">Profile</NavLink>}
        {user && <NavLink className={({ isActive }) => isActive ? "button button-outline nav-current" : "button button-outline"} to="/account">Account</NavLink>}
        {user && <span className="account-greeting">{profile?.display_name || user.email}</span>}
        <button className="button button-outline" type="button" onClick={() => void handleAccountAction()} disabled={loading || accountBusy}>{accountBusy ? "Please wait…" : user ? "Sign out" : "Log in"}</button>
        {!user && <button className="button button-gold" type="button" onClick={() => openAuth("join")}>Join Strimmer</button>}
      </nav>
    </header>
    {accountError && <p className="global-error" role="alert">{accountError}</p>}
    <AppRoutes user={user} profile={profile} openAuth={openAuth} />
    <footer><span>STRIMMER</span><span>{loading ? "Restoring your account…" : "Built by Black Organization"}</span><span className="footer-route">{location.pathname}</span></footer>
    <AuthDialog open={authOpen} initialMode={authMode} onClose={() => setAuthOpen(false)} />
  </div>;
}