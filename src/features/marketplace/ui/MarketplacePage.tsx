import { useCallback, useEffect, useMemo, useState } from "react";
import { getFreeCreationDownloadUrl, getPublishedMarketplaceCreations } from "../data/marketplace-service";
import { filterMarketplaceCreations, formatNaira, MARKETPLACE_CATEGORIES, type MarketplaceCategory, type MarketplaceCreation } from "../domain/marketplace";

interface MarketplacePageProps { onBack: () => void; }

function CreationCard({ item, onOpen }: { item: MarketplaceCreation; onOpen: () => void }) {
  return (
    <article className="marketplace-card">
      <button className="marketplace-card-open" type="button" onClick={onOpen}>
        <span className="marketplace-card-category">{item.category}</span>
        <h3>{item.title}</h3>
        <p>{item.description || "Explore this creation from the Strimmer community."}</p>
        <span className="marketplace-card-creator">By {item.creator.display_name || item.creator.username || "Strimmer creator"}</span>
      </button>
      <div className="marketplace-card-footer">
        <strong>{Number(item.price) === 0 ? "FREE" : formatNaira(Number(item.price))}</strong>
        <button className="text-button" type="button" onClick={onOpen}>View details →</button>
      </div>
    </article>
  );
}

export function MarketplacePage({ onBack }: MarketplacePageProps) {
  const [items, setItems] = useState<MarketplaceCreation[]>([]);
  const [category, setCategory] = useState<MarketplaceCategory>("All");
  const [priceFilter, setPriceFilter] = useState<"all" | "free" | "paid">("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<MarketplaceCreation | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try { setItems(await getPublishedMarketplaceCreations()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Marketplace could not be loaded."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const visible = useMemo(() => filterMarketplaceCreations(items, category, search, priceFilter), [items, category, search, priceFilter]);

  async function downloadFree(item: MarketplaceCreation) {
    if (!item.file_path || Number(item.price) !== 0) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const url = await getFreeCreationDownloadUrl(item.file_path);
      window.open(url, "_blank", "noopener,noreferrer");
      setNotice("Your free download link is ready.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The download could not be prepared."); }
    finally { setBusy(false); }
  }

  return (
    <main className="marketplace-page">
      <button className="text-button" type="button" onClick={onBack}>← Back</button>
      <header className="marketplace-heading">
        <p className="eyebrow">The creative marketplace</p>
        <h1>Discover work worth experiencing.</h1>
        <p>Explore stories, ebooks, art, music and audio published by Strimmer creators.</p>
      </header>

      <section className="marketplace-controls" aria-label="Marketplace filters">
        <input aria-label="Search creations" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search creations or creators…" />
        <div className="marketplace-category-list">{MARKETPLACE_CATEGORIES.map((value) => <button key={value} type="button" className={category === value ? "marketplace-filter is-active" : "marketplace-filter"} onClick={() => setCategory(value)}>{value}</button>)}</div>
        <div className="marketplace-price-filters">
          <label>Price <select value={priceFilter} onChange={(event) => setPriceFilter(event.target.value as typeof priceFilter)}><option value="all">All prices</option><option value="free">Free</option><option value="paid">Paid</option></select></label>
          <button className="text-button" type="button" onClick={() => void refresh()}>Refresh listings</button>
        </div>
      </section>

      {error && <p className="global-error" role="alert">{error}</p>}
      {notice && <p className="social-notice" role="status">{notice}</p>}
      {loading ? <p className="identity-muted">Loading the marketplace…</p> : visible.length === 0 ? (
        <div className="marketplace-empty"><h2>No creations found yet.</h2><p>Try another search or category. New approved publications will appear here.</p></div>
      ) : (
        <section className="marketplace-grid" aria-label="Published creations">
          {visible.map((item) => <CreationCard key={item.id} item={item} onOpen={() => setSelected(item)} />)}
        </section>
      )}

      {selected && (
        <div className="marketplace-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <section className="marketplace-detail" role="dialog" aria-modal="true" aria-labelledby="marketplace-detail-title">
            <button className="text-button marketplace-close" type="button" onClick={() => setSelected(null)}>Close ✕</button>
            <p className="eyebrow">{selected.category}</p>
            <h2 id="marketplace-detail-title">{selected.title}</h2>
            <p className="marketplace-detail-creator">Created by {selected.creator.display_name || selected.creator.username || "Strimmer creator"}</p>
            <p>{selected.description || "No description provided."}</p>
            <div className="marketplace-detail-meta"><span>{selected.file_name || "Digital creation"}</span><strong>{Number(selected.price) === 0 ? "FREE" : formatNaira(Number(selected.price))}</strong></div>
            {Number(selected.price) === 0 ? (
              <button className="button button-gold" type="button" disabled={busy || !selected.file_path} onClick={() => void downloadFree(selected)}>{busy ? "Preparing…" : "Download free creation"}</button>
            ) : (
              <div className="marketplace-checkout-note"><strong>Purchase checkout is the next integration.</strong><span>Your paid file stays protected until a verified payment is recorded.</span></div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
