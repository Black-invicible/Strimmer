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
  return (
    <div className="strimmer-shell">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Strimmer home">STRIMMER<span>.</span></a>
        <div className="topbar-actions">
          <span className="status-indicator"><i /> Rebuilding the platform</span>
          <button className="button button-outline" type="button">Log in</button>
          <button className="button button-gold" type="button">Join Strimmer</button>
        </div>
      </header>

      <main>
        <section className="hero">
          <p className="eyebrow">A new foundation. One connected creative world.</p>
          <h1>Stories. Art. Sound.<br /><em>One Strimmer.</em></h1>
          <p className="hero-copy">
            A place to create, discover, learn, connect and build with people
            who move culture forward.
          </p>
          <div className="hero-actions">
            <button className="button button-gold" type="button">Explore Strimmer</button>
            <span className="build-note">The new platform foundation is being built.</span>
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
      </main>
      <footer><span>STRIMMER</span><span>Built by Black Organization</span></footer>
    </div>
  );
}
