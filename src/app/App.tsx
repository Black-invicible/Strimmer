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

const navGroups = [
  { title: "Workspace", items: [{ path: "/", label: "Home", icon: "⌂" }, { path: "/feed", label: "Community", icon: "◉" }, { path: "/discover", label: "Discover", icon: "⌕" }] },
  { title: "Create & explore", items: [{ path: "/watch", label: "Listen & Watch", icon: "▷" }, { path: "/study", label: "Study", icon: "▤" }, { path: "/marketplace", label: "Marketplace", icon: "◇" }, { path: "/auctions", label: "Auctions", icon: "♢" }, { path: "/creator-studio", label: "Creator Studio", icon: "✦" }] },
  { title: "Connect", items: [{ path: "/messages", label: "Messages", icon: "✉" }, { path: "/notifications", label: "Notifications", icon: "♧" }] },
];

function HomePage({ user, onJoin }: { user: User | null; onJoin: () => void }) {
  const displayName = user?.user_metadata?.display_name || user?.email?.split("@")[0] || "creator";
  const shortcuts = [
    { path: "/feed", label: "Community", detail: "Connect and share with the Strimmer community.", icon: "◉" },
    { path: "/watch", label: "Listen & Watch", detail: "Explore audio and creative releases.", icon: "▷" },
    { path: "/study", label: "Study", detail: "Learn through stories, books and courses.", icon: "▤" },
    { path: "/marketplace", label: "Marketplace", detail: "Discover and purchase creative work.", icon: "◇" },
    { path: "/creator-studio", label: "Creator Studio", detail: "Upload, publish and manage your work.", icon: "✦" },
    { path: "/discover", label: "Discover people", detail: "Find creators and new voices.", icon: "⌕" },
  ];
  return <main className="app-dashboard">
    <section className="dashboard-welcome"><div><p className="eyebrow">YOUR CREATIVE WORLD</p><h1>Good to see you, {displayName}.</h1><p>What would you like to create or explore today?</p></div>{user ? <Link className="button button-gold" to="/creator-studio">＋ Create something</Link> : <button className="button button-gold" onClick={onJoin}>Join Strimmer</button>}</section>
    <section className="dashboard-feature"><div><span className="dashboard-feature-label">STRIMMER WORKSPACE</span><h2>One home for every kind of creativity.</h2><p>Publish your stories, share your art, discover sound, learn new skills and build your audience.</p><Link to="/creator-studio" className="dashboard-feature-link">Open Creator Studio <span>↗</span></Link></div><div className="dashboard-feature-mark">S<span>.</span></div></section>
    <div className="dashboard-section-heading"><div><p className="eyebrow">YOUR WORKSPACE</p><h2>Explore Strimmer</h2></div><span>All spaces</span></div>
    <section className="dashboard-app-grid">{shortcuts.map(item => <Link className="dashboard-app-card" to={item.path} key={item.path}><span className="dashboard-app-icon">{item.icon}</span><span className="dashboard-app-arrow">↗</span><h3>{item.label}</h3><p>{item.detail}</p></Link>)}</section>
  </main>;
}
function PlannedFeaturePage({ title, description }: { title: string; description: string }) {
  return <main className="feature-placeholder container"><section className="feature-placeholder-panel"><p className="eyebrow">STRIMMER WORKSPACE</p><h1>{title}</h1><p>{description}</p><div className="feature-status"><span /> This feature space is still being developed and is not live yet.</div><Link className="button button-gold" to="/feed">Visit Community</Link></section></main>;
}
function AuthRequired({ onSignIn }: { onSignIn: () => void }) {
  return <main className="feature-placeholder container"><section className="feature-placeholder-panel"><p className="eyebrow">YOUR STRIMMER ACCOUNT</p><h1>Sign in to continue.</h1><p>This area is available to signed-in members.</p><button className="button button-gold" type="button" onClick={onSignIn}>Log in</button></section></main>;
}
function SettingsPage({ user }: { user: User | null }) {
  const settings = [
    { path: "/profile", icon: "◎", title: "Personal profile", description: "Update your name, username, bio and profile details." },
    { path: "/account", icon: "◇", title: "Account and creator type", description: "Manage your account category and creator identity." },
    { path: "/notifications", icon: "♧", title: "Notifications", description: "View your activity alerts and notification preferences." },
  ];
  return <main className="settings-page"><div className="settings-heading"><p className="eyebrow">PREFERENCES & CONTROL</p><h1>Settings</h1><p>Manage your Strimmer account and workspace.</p></div>
    <section className="settings-account-card"><div className="settings-account-avatar">{(user?.email?.[0] || "S").toUpperCase()}</div><div><strong>{user?.user_metadata?.display_name || user?.email || "Guest account"}</strong><p>{user ? "Strimmer member account" : "You are browsing as a guest"}</p></div></section>
    <div className="settings-list">{settings.map(item => <Link to={item.path} className="settings-row" key={item.path}><span className="settings-row-icon">{item.icon}</span><span className="settings-row-copy"><strong>{item.title}</strong><small>{item.description}</small></span><span className="settings-row-arrow">›</span></Link>)}</div>
    <p className="settings-note">Additional privacy, security, appearance and app preferences can be added here as those controls become available.</p>
  </main>;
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
    <Route path="/settings" element={<SettingsPage user={user} />} />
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
  const allNavItems = [...navGroups.flatMap(group => group.items), { path: "/settings", label: "Settings", icon: "⚙" }];
  const currentTitle = allNavItems.find(item => item.path === location.pathname)?.label || "Strimmer";
  return <div className="strimmer-app-shell">
    {sidebarOpen && <button className="app-sidebar-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
    <aside className={sidebarOpen ? "app-sidebar is-open" : "app-sidebar"}>
      <Link className="app-brand" to="/" onClick={() => setSidebarOpen(false)}>STRIMMER<span>.</span><small>CREATIVE UNIVERSE</small></Link>
      <div className="app-sidebar-scroll">{navGroups.map(group => <div className="app-nav-group" key={group.title}><p>{group.title}</p>{group.items.filter(item => !(item.path === "/creator-studio" || item.path === "/notifications") || user).map(item => <NavLink end={item.path === "/"} key={item.path} to={item.path} onClick={() => setSidebarOpen(false)} className={({isActive}) => isActive ? "app-nav-link is-active" : "app-nav-link"}><span className="app-nav-icon">{item.icon}</span><span>{item.label}</span></NavLink>)}</div>)}</div>
      <div className="app-sidebar-bottom">{user ? <><NavLink to="/profile" onClick={() => setSidebarOpen(false)} className={({isActive}) => isActive ? "app-nav-link is-active" : "app-nav-link"}><span className="app-nav-icon">◎</span><span>My profile</span></NavLink><NavLink to="/account" onClick={() => setSidebarOpen(false)} className={({isActive}) => isActive ? "app-nav-link is-active" : "app-nav-link"}><span className="app-nav-icon">◇</span><span>Account</span></NavLink></> : null}
        <NavLink to="/settings" onClick={() => setSidebarOpen(false)} className={({isActive}) => isActive ? "app-nav-link is-active" : "app-nav-link"}><span className="app-nav-icon">⚙</span><span>Settings</span></NavLink>
        <div className="app-sidebar-user"><div className="app-user-avatar">{(profile?.display_name?.[0] || user?.email?.[0] || "S").toUpperCase()}</div><div className="app-user-copy"><strong>{profile?.display_name || (user ? user.email : "Guest")}</strong><small>{user ? "Strimmer account" : "Explore as guest"}</small></div><button title={user ? "Sign out" : "Log in"} onClick={() => void handleAccountAction()} disabled={loading || accountBusy}>{user ? "↗" : "→"}</button></div>
      </div>
    </aside>
    <section className="app-main-column"><header className="app-topbar"><div className="app-topbar-left"><button className="app-menu-toggle" onClick={() => setSidebarOpen(true)} aria-label="Open navigation">☰</button><span className="app-breadcrumb">Workspace <i>/</i> <strong>{currentTitle}</strong></span></div><div className="app-topbar-actions"><Link to="/notifications" aria-label="Notifications" className="app-topbar-icon">♧</Link>{user ? <Link to="/profile" className="app-topbar-profile">{profile?.display_name || "My account"}</Link> : <button className="button button-gold" onClick={() => openAuth("join")}>Join Strimmer</button>}</div></header>
      {accountError && <p className="global-error" role="alert">{accountError}</p>}<div className="app-content"><AppRoutes user={user} profile={profile} openAuth={openAuth} /></div><footer className="app-footer"><span>STRIMMER</span><span>{loading ? "Restoring your account…" : "Built by Black Organization"}</span></footer>
    </section>
    <AuthDialog open={authOpen} initialMode={authMode} onClose={() => setAuthOpen(false)} />
  </div>;
}
