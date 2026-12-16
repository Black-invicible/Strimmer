import { useState } from "react";
import { AccountCategoriesPage, AuthDialog, PeopleDirectoryPage, ProfilePage, useAuth } from "../features/identity";
import { SocialFeedPage } from "../features/social/ui/SocialFeedPage";
import { NotificationCenterPage } from "../features/notifications/ui/NotificationCenterPage";
import { CreatorStudioPage } from "../features/creator-studio/ui/CreatorStudioPage";
import { MarketplacePage } from "../features/marketplace/ui/MarketplacePage";

const destinations = [
  { label: "Home", detail: "Your community and creative feed" },
  { label: "Discover", detail: "People, creators and communities" },
  { label: "Watch", detail: "Shorts, films and live video" },
  { label: "Study", detail: "Courses, classes and learning" },
  { label: "Marketplace", detail: "Stories, ebooks, art and audio" },
  { label: "Auctions", detail: "Original art and collector auctions" },
  { label: "Messages", detail: "Private and group conversations" },
  { label: "Creator Studio", detail: "Publish and manage your work" },
] as const;

export function App() {
  const { user, profile, loading, signOutCurrentUser } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "join">("login");
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountError, setAccountError] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [feedOpen, setFeedOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [creatorStudioOpen, setCreatorStudioOpen] = useState(false);
  const [marketplaceOpen, setMarketplaceOpen] = useState(() => new URLSearchParams(window.location.search).get("reference")?.startsWith("STRIMMER_MARKET_") ?? false);

  function openAuth(mode: "login" | "join") {
    setAuthMode(mode);
    setAuthOpen(true);
  }

  async function handleAccountAction() {
    if (!user) {
      openAuth("login");
      return;
    }
    setAccountBusy(true);
    setAccountError("");
    try {
      await signOutCurrentUser();
    } catch (cause) {
      setAccountError(cause instanceof Error ? cause.message : "Could not sign out.");
    } finally {
      setAccountBusy(false);
    }
  }

  return (
    <div className="strimmer-shell">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Strimmer home">STRIMMER<span>.</span></a>
        <div className="topbar-actions">
          <span className="status-indicator"><i /> {loading ? "Restoring account" : "New platform foundation"}</span>
          <button className="button button-outline" type="button" onClick={() => { setProfileOpen(false); setCategoriesOpen(false); setPeopleOpen(false); setFeedOpen(true); setNotificationsOpen(false); setCreatorStudioOpen(false); setMarketplaceOpen(false); }}>Community</button>
          <button className="button button-outline" type="button" onClick={() => { setProfileOpen(false); setCategoriesOpen(false); setPeopleOpen(false); setFeedOpen(false); setNotificationsOpen(false); setCreatorStudioOpen(false); setMarketplaceOpen(true); }}>Marketplace</button>
          <button className="button button-outline" type="button" onClick={() => { setProfileOpen(false); setCategoriesOpen(false); setFeedOpen(false); setNotificationsOpen(false); setCreatorStudioOpen(false); setMarketplaceOpen(false); setPeopleOpen(true); }}>Discover people</button>
          {user && <button className="button button-outline" type="button" onClick={() => { setPeopleOpen(false); setCategoriesOpen(false); setProfileOpen(false); setFeedOpen(false); setNotificationsOpen(true); setCreatorStudioOpen(false); setMarketplaceOpen(false); }}>Notifications</button>}
          {user && <button className="button button-outline" type="button" onClick={() => { setPeopleOpen(false); setCategoriesOpen(false); setProfileOpen(false); setFeedOpen(false); setNotificationsOpen(false); setCreatorStudioOpen(true); setMarketplaceOpen(false); }}>Creator Studio</button>}
          {user && <button className="button button-outline" type="button" onClick={() => { setPeopleOpen(false); setCategoriesOpen(false); setProfileOpen(true); setFeedOpen(false); setNotificationsOpen(false); setCreatorStudioOpen(false); setMarketplaceOpen(false); }}>My profile</button>}
          {user && <button className="button button-outline" type="button" onClick={() => { setProfileOpen(false); setPeopleOpen(false); setCategoriesOpen(true); setFeedOpen(false); setNotificationsOpen(false); setCreatorStudioOpen(false); setMarketplaceOpen(false); }}>Account identities</button>}
          {user && <span className="account-greeting">{profile?.display_name || user.email}</span>}
          <button className="button button-outline" type="button" onClick={() => void handleAccountAction()} disabled={loading || accountBusy}>
            {accountBusy ? "Please wait…" : user ? "Sign out" : "Log in"}
          </button>
          {!user && <button className="button button-gold" type="button" onClick={() => openAuth("join")}>Join Strimmer</button>}
        </div>
      </header>

      {accountError && <p className="global-error" role="alert">{accountError}</p>}

      {marketplaceOpen ? <MarketplacePage onBack={() => setMarketplaceOpen(false)} /> : creatorStudioOpen && user ? <CreatorStudioPage user={user} onBack={() => setCreatorStudioOpen(false)} /> : notificationsOpen && user ? <NotificationCenterPage user={user} onBack={() => setNotificationsOpen(false)} /> : feedOpen ? <SocialFeedPage user={user} profile={profile} onSignIn={() => openAuth("login")} /> : profileOpen && user ? <ProfilePage onBack={() => setProfileOpen(false)} /> : categoriesOpen && user ? <AccountCategoriesPage onBack={() => setCategoriesOpen(false)} /> : peopleOpen ? <PeopleDirectoryPage onBack={() => setPeopleOpen(false)} /> : <main>
        <section className="hero">
          <p className="eyebrow">A new foundation. One connected creative world.</p>
          <h1>Stories. Art. Sound.<br /><em>One Strimmer.</em></h1>
          <p className="hero-copy">
            A place to create, discover, learn, connect and build with people
            who move culture forward.
          </p>
          <div className="hero-actions">
            <button className="button button-gold" type="button" onClick={() => user ? document.getElementById("world-title")?.scrollIntoView({ behavior: "smooth" }) : openAuth("join")}>
              {user ? "Explore Strimmer" : "Get started"}
            </button>
            <span className="build-note">{user ? "Your existing Strimmer identity is connected." : "Sign in with your existing Strimmer account."}</span>
          </div>
        </section>

        <section className="world-section" aria-labelledby="world-title">
          <div className="section-heading">
            <p className="eyebrow">One platform, many worlds</p>
            <h2 id="world-title">Everything connects.</h2>
          </div>
          <div className="world-grid">
            {destinations.map((destination, index) => (
              <article className="world-card" key={destination.label}>
                <span className="world-number">{String(index + 1).padStart(2, "0")}</span>
                <h3>{destination.label}</h3>
                <p>{destination.detail}</p>
              </article>
            ))}
          </div>
        </section>
      </main>}
      <footer><span>STRIMMER</span><span>Built by Black Organization</span></footer>
      <AuthDialog open={authOpen} initialMode={authMode} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
