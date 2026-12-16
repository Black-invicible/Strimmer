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

const featureLinks = [
  { path: "/feed", label: "Community", icon: "✳" },
  { path: "/discover", label: "Discover", icon: "⌕" },
  { path: "/watch", label: "Listen & Watch", icon: "▶" },
  { path: "/study", label: "Study", icon: "▤" },
  { path: "/marketplace", label: "Marketplace", icon: "◇" },
  { path: "/auctions", label: "Auctions", icon: "♢" },
  { path: "/messages", label: "Messages", icon: "✉" },
  { path: "/notifications", label: "Notifications", icon: "◉", signedIn: true },
  { path: "/creator-studio", label: "Creator Studio", icon: "✦", signedIn: true },
] as const;

function HomePage({ user, onJoin }: { user: User | null; onJoin: () => void }) {
  return <main className="home-page container-fluid app-home">
    <section className="hero">
      <p className="eyebrow">{user ? "Your creative dashboard" : "A connected creative world"}</p>
      <h1>{user ? <>Welcome back.<br /><em>Keep creating.</em></> : <>Stories. Art. Sound.<br /><em>One Strimmer.</em></>}</h1>
      <p className="hero-copy">Create, discover, learn, connect and build with people moving culture forward.</p>
      <div className="hero-actions"><Link className="button button-gold" to="/feed">Open community</Link>{!user && <button className="button button-outline" type="button" onClick={onJoin}>Create your account</button>}{user && <Link className="button button-outline" to="/creator-studio">Open Creator Studio</Link>}</div>
    </section>
    <section className="world-section" aria-labelledby="world-title">
      <div className="section-heading"><p className="eyebrow">Your Strimmer spaces</p><h2 id="world-title">Jump back in.</h2></div>
      <div className="world-grid">{featureLinks.filter(item => !("signedIn" in item) || user).map((item, index) => <Link className="world-card" to={item.path} key={item.path}><span className="world-number">{String(index + 1).padStart(2, "0")} · {item.icon}</span><h3>{item.label}</h3><p>Open your {item.label.toLowerCase()} space.</p><span className="world-card-link">Open space ↗</span></Link>)}</div>
    </section>
  </main>;
}

function SettingsPage() {
  const settings = [
    { title: "Personal profile", description: "Update your name, username, bio and profile details.", path: "/profile", icon: "◎" },
    { title: "Account and creator type", description: "Manage your account category and creator identity.", path: "/account", icon: "◇" },
    { title: "Notifications", description: "View your activity alerts and notification preferences.", path: "/notifications", icon: "◉" },
  ];
  return <main className="settings-page">
    <div className="settings-heading"><p className="eyebrow">Preferences & account</p><h1>Settings</h1><p>Manage your Strimmer account and the way you use the platform.</p></div>
    <div className="settings-list">{settings.map(item => <Link className="settings-card" to={item.path} key={item.path}><span className="settings-icon">{item.icon}</span><span className="settings-copy"><strong>{item.title}</strong><small>{item.description}</small></span><span className="settings-arrow">→</span></Link>)}</div>
  </main>;
}

function PlannedFeaturePage({ title, description }: { title: string; description: string }) {
  return <main className="feature-placeholder container"><section className="feature-placeholder-panel"><p className="eyebrow">Strimmer feature space</p><h1>{title}</h1><p>{description}</p><div className="feature-status"><span /> This feature space is being built and is not live yet.</div><Link className="button button-gold" to="/feed">Visit the community</Link></section></main>;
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
    <Route path="/settings" element={user ? <SettingsPage /> : <AuthRequired onSignIn={() => openAuth("login")} />} />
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  function openAuth(mode: "login" | "join") { setAuthMode(mode); setAuthOpen(true); }
  async function handleAccountAction() {
    if (!user) { openAuth("login"); return; }
    setAccountBusy(true); setAccountError("");
    try { await signOutCurrentUser(); navigate("/"); setSidebarOpen(false); }
    catch (cause) { setAccountError(cause instanceof Error ? cause.message : "Could not sign out."); }
    finally { setAccountBusy(false); }
  }
  const closeSidebar = () => setSidebarOpen(false);
  return <div className="strimmer-shell app-shell">
    <header className="app-topbar">
      <button className="mobile-menu-toggle" type="button" aria-label="Open navigation menu" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(true)}>☰</button>
      <Link className="wordmark" to="/" aria-label="Strimmer home">STRIMMER<span>.</span></Link>
      <div className="app-topbar-right"><span className="app-topbar-caption">{profile?.display_name || (user ? user.email : "Your creative universe")}</span><button className="button button-outline app-account-button" type="button" onClick={() => void handleAccountAction()} disabled={loading || accountBusy}>{accountBusy ? "Please wait…" : user ? "Sign out" : "Log in"}</button>{!user && <button className="button button-gold app-account-button" type="button" onClick={() => openAuth("join")}>Join</button>}</div>
    </header>
    <div className="app-frame">
      {sidebarOpen && <button className="sidebar-scrim" type="button" aria-label="Close navigation menu" onClick={closeSidebar} />}
      <aside className={sidebarOpen ? "app-sidebar is-open" : "app-sidebar"}>
        <div className="sidebar-brand-row"><Link className="wordmark" to="/" onClick={closeSidebar}>STRIMMER<span>.</span></Link><button className="sidebar-close" type="button" aria-label="Close menu" onClick={closeSidebar}>×</button></div>
        <div className="sidebar-section-label">WORKSPACE</div>
        <NavLink end to="/" onClick={closeSidebar} className={({isActive}) => "sidebar-link" + (isActive ? " is-active" : "")}><span className="sidebar-link-icon">⌂</span><span>Overview</span></NavLink>
        {featureLinks.filter(item => !("signedIn" in item) || user).map(item => <NavLink key={item.path} to={item.path} onClick={closeSidebar} className={({isActive}) => "sidebar-link" + (isActive ? " is-active" : "")}><span className="sidebar-link-icon">{item.icon}</span><span>{item.label}</span></NavLink>)}
        <div className="sidebar-section-label sidebar-account-label">YOUR ACCOUNT</div>
        {user ? <>
          <NavLink to="/profile" onClick={closeSidebar} className={({isActive}) => "sidebar-link" + (isActive ? " is-active" : "")}><span className="sidebar-link-icon">◎</span><span>My profile</span></NavLink>
          <NavLink to="/account" onClick={closeSidebar} className={({isActive}) => "sidebar-link" + (isActive ? " is-active" : "")}><span className="sidebar-link-icon">◇</span><span>Account type</span></NavLink>
          <NavLink to="/settings" onClick={closeSidebar} className={({isActive}) => "sidebar-link" + (isActive ? " is-active" : "")}><span className="sidebar-link-icon">⚙</span><span>Settings</span></NavLink>
        </> : <button className="sidebar-link sidebar-action" type="button" onClick={() => {closeSidebar(); openAuth("join");}}><span className="sidebar-link-icon">＋</span><span>Create account</span></button>}
        <div className="sidebar-bottom"><div className="sidebar-user-mark">{user ? (profile?.display_name || user.email || "S").slice(0,1).toUpperCase() : "S"}</div><div className="sidebar-user-copy"><strong>{profile?.display_name || (user ? "Strimmer member" : "Guest mode")}</strong><small>{user ? "Member account" : "Join the community"}</small></div></div>
      </aside>
      <div className="app-main-column">
        {accountError && <p className="global-error" role="alert">{accountError}</p>}
        <div className="app-page-content"><AppRoutes user={user} profile={profile} openAuth={openAuth} /></div>
        <footer className="app-footer"><span>STRIMMER</span><span>{loading ? "Restoring your account…" : "Built by Black Organization"}</span><span className="footer-route">{location.pathname}</span></footer>
      </div>
    </div>
    <AuthDialog open={authOpen} initialMode={authMode} onClose={() => setAuthOpen(false)} />
  </div>;
}
