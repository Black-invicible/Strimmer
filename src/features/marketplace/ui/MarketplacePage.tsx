import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  getFreeCreationDownloadUrl, getMyMarketplacePurchases, getPublishedMarketplaceCreations,
  getPurchasedCreationDownloadUrl, initializeMarketplaceCheckout, submitManualPaymentReceipt, recordCreationEvent,
} from "../data/marketplace-service";
import { filterMarketplaceCreations, formatNaira, MARKETPLACE_CATEGORIES, type MarketplaceCategory, type MarketplaceCreation, type MarketplacePurchase } from "../domain/marketplace";
import { getCreationChapters, getPaidChapterUrl, initializeChapterCheckout, type PaidChapter } from "../data/chapter-service";

interface MarketplacePageProps { onBack: () => void; }
interface ActiveManualPayment { targetType: "marketplace" | "chapter"; targetId: string; amount: number; chapterId?: string; }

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
  const [searchParams] = useSearchParams();
  const autoOpenedListing = useRef("");
  const [items, setItems] = useState<MarketplaceCreation[]>([]);
  const [purchases, setPurchases] = useState<MarketplacePurchase[]>([]);
  const [category, setCategory] = useState<MarketplaceCategory>("All");
  const [priceFilter, setPriceFilter] = useState<"all" | "free" | "paid">("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<MarketplaceCreation | null>(null);
  const [chapters, setChapters] = useState<PaidChapter[]>([]);
  const [pendingChapterIds, setPendingChapterIds] = useState<string[]>([]);
  const [activeManualPayment, setActiveManualPayment] = useState<ActiveManualPayment | null>(null);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const [chapterBusy, setChapterBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [purchasesOpen, setPurchasesOpen] = useState(false);
  const [purchasesLoading, setPurchasesLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try { setItems(await getPublishedMarketplaceCreations()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Marketplace could not be loaded."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const listingId = searchParams.get("item");
    if (!listingId || loading || autoOpenedListing.current === listingId) return;
    const listing = items.find((item) => item.id === listingId);
    if (!listing) return;
    autoOpenedListing.current = listingId;
    setSelected(listing);
    void recordCreationEvent(listing.id, "view").catch(() => undefined);
  }, [items, loading, searchParams]);

  const refreshPurchases = useCallback(async () => {
    setPurchasesLoading(true); setError("");
    try { setPurchases(await getMyMarketplacePurchases()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Your purchases could not be loaded."); }
    finally { setPurchasesLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);



  const visible = useMemo(() => filterMarketplaceCreations(items, category, search, priceFilter), [items, category, search, priceFilter]);

  useEffect(()=>{if(!selected)return;let active=true;setChaptersLoading(true);void getCreationChapters(selected.id).then(rows=>{if(active)setChapters(rows);}).catch((e:unknown)=>{if(active)setError(e instanceof Error?e.message:"Could not load chapters.");}).finally(()=>{if(active)setChaptersLoading(false);});return()=>{active=false;};},[selected?.id]);

  async function buyChapter(chapter:PaidChapter){setChapterBusy(chapter.id);setError("");try{const result=await initializeChapterCheckout(chapter.id);if(result.alreadyPaid){setChapters(await getCreationChapters(selected!.id));return;}if(result.checkoutUrl){window.location.assign(result.checkoutUrl);return;}throw new Error("Paystack split checkout could not be prepared.");}catch(e){setError(e instanceof Error?e.message:"Could not prepare chapter payment.");}finally{setChapterBusy("");}}

  async function readChapter(chapter:PaidChapter){setChapterBusy(chapter.id);setError("");try{const url=await getPaidChapterUrl(chapter);window.open(url,"_blank","noopener,noreferrer");}catch(e){setError(e instanceof Error?e.message:"Chapter could not be opened.");}finally{setChapterBusy("");}}

  async function downloadFree(item: MarketplaceCreation) {
    if (!item.file_path || Number(item.price) !== 0) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const url = await getFreeCreationDownloadUrl(item.id, item.file_path);
      window.open(url, "_blank", "noopener,noreferrer");
      setNotice("Your free download link is ready.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The download could not be prepared."); }
    finally { setBusy(false); }
  }

  async function buyCreation(item: MarketplaceCreation) {
    setBusy(true); setError(""); setNotice("");
    try {
      const checkout = await initializeMarketplaceCheckout(item.id);
      if (checkout.alreadyPaid) {
        setNotice("You have already purchased this creation. Open My purchases to download it.");
        setPurchasesOpen(true);
        await refreshPurchases();
        return;
      }
      if (checkout.checkoutUrl) { window.location.assign(checkout.checkoutUrl); return; }
      throw new Error("Paystack split checkout could not be prepared.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not prepare Paystack checkout.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReceipt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeManualPayment) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const file = values.get("receipt");
    if (!(file instanceof File) || !file.size) {
      setError("Choose your OPay receipt image or PDF.");
      return;
    }
    setReceiptBusy(true); setError("");
    try {
      await submitManualPaymentReceipt(
        { targetType: activeManualPayment.targetType, targetId: activeManualPayment.targetId, amount: activeManualPayment.amount },
        String(values.get("senderName") || ""),
        String(values.get("transferReference") || ""),
        file,
      );
      if (activeManualPayment.chapterId) {
        setPendingChapterIds((current) => current.includes(activeManualPayment.chapterId!) ? current : [...current, activeManualPayment.chapterId!]);
      }
      setActiveManualPayment(null);
      setNotice("Your OPay receipt has been submitted. Your content will unlock after Black Organization verifies the transfer.");
      if (activeManualPayment.targetType === "marketplace") {
        setPurchasesOpen(true);
        await refreshPurchases();
      }
      form.reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit your payment receipt.");
    } finally {
      setReceiptBusy(false);
    }
  }

  async function downloadPurchased(purchase: MarketplacePurchase) {
    const creation = purchase.creation;
    if (purchase.status !== "paid" || !creation?.file_path) return;
    setDownloadingId(purchase.id); setError("");
    try {
      const url = await getPurchasedCreationDownloadUrl(creation.id, creation.file_path, creation.file_name || "strimmer-download");
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The download could not be prepared."); }
    finally { setDownloadingId(""); }
  }

  return (
    <main className="marketplace-page">
      <button className="text-button" type="button" onClick={onBack}>← Back</button>
      <header className="marketplace-heading">
        <p className="eyebrow">The creative marketplace</p>
        <h1>Discover work worth experiencing.</h1>
        <p>Explore stories, ebooks, art, music and audio published by Strimmer creators.</p>
        <button className="button button-outline marketplace-purchases-button" type="button" onClick={() => { setPurchasesOpen((open) => !open); if (!purchasesOpen) void refreshPurchases(); }}>My purchases</button>
      </header>

      {purchasesOpen && (
        <section className="marketplace-purchases" aria-label="My digital purchases">
          <div className="marketplace-purchases-heading"><h2>My digital library</h2><button className="text-button" type="button" onClick={() => setPurchasesOpen(false)}>Close ✕</button></div>
          {purchasesLoading ? <p className="identity-muted">Loading your purchases…</p> : purchases.length === 0 ? <p className="identity-muted">Your purchases will appear here after checkout.</p> : purchases.map((purchase) => (
            <article className="marketplace-purchase-row" key={purchase.id}>
              <div><strong>{purchase.creation?.title || "Digital creation"}</strong><small>{purchase.creation?.category || "Digital creation"} · {formatNaira(Number(purchase.amount))}</small><span className="marketplace-purchase-status">{purchase.status === "paid" ? "Payment verified" : purchase.status === "processing" ? "Payment processing" : purchase.status}</span></div>
              {purchase.status === "paid" && purchase.creation?.file_path && !purchase.creation.chapter_sale_enabled && <button className="button button-gold" type="button" disabled={downloadingId === purchase.id} onClick={() => void downloadPurchased(purchase)}>{downloadingId === purchase.id ? "Preparing…" : "Download"}</button>}
            </article>
          ))}
        </section>
      )}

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
          {visible.map((item) => <CreationCard key={item.id} item={item} onOpen={() => { setSelected(item); void recordCreationEvent(item.id, "view").catch(() => undefined); }} />)}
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
            {(selected.category === "Stories" || selected.category === "Ebooks") && selected.chapter_sale_enabled && <section className="marketplace-chapters"><h3>Read by chapter</h3><p>Each full chapter costs ₦250. Read the free preview before unlocking.</p>{chaptersLoading ? <p className="identity-muted">Loading chapters…</p> : chapters.length===0 ? <p className="identity-muted">The creator has not uploaded chapters yet.</p> : chapters.map(chapter=><article className="marketplace-chapter" key={chapter.id}><div><strong>Chapter {chapter.chapter_number}: {chapter.title}</strong><p>{chapter.preview_text || "No free preview provided."}</p><small>{chapter.status==="draft"?"Writing in progress":`₦250 · ${chapter.purchased?"Purchased":pendingChapterIds.includes(chapter.id)?"Awaiting verification":"Locked chapter"}`}</small></div>{chapter.status==="draft" ? <span className="marketplace-purchase-status">Coming soon</span> : chapter.purchased ? <button className="button button-gold" type="button" disabled={chapterBusy===chapter.id} onClick={()=>void readChapter(chapter)}>{chapterBusy===chapter.id?"Opening…":"Read chapter"}</button> : pendingChapterIds.includes(chapter.id) ? <span className="marketplace-purchase-status">Receipt submitted · awaiting review</span> : <button className="button button-gold" type="button" disabled={chapterBusy===chapter.id || !chapter.file_path} onClick={()=>void buyChapter(chapter)}>{chapterBusy===chapter.id?"Preparing…":"Unlock · ₦250"}</button>}</article>)}</section>}
            <div className="marketplace-detail-meta"><span>{selected.file_name || "Digital creation"}</span><strong>{Number(selected.price) === 0 ? "FREE" : formatNaira(Number(selected.price))}</strong></div>
            {selected.chapter_sale_enabled ? <p className="creator-form-note">This story is sold chapter by chapter. The original complete file is protected; unlock each chapter above for ₦250.</p> : Number(selected.price) === 0 ? (
              <button className="button button-gold" type="button" disabled={busy || !selected.file_path} onClick={() => void downloadFree(selected)}>{busy ? "Preparing…" : "Download free creation"}</button>
            ) : (
              <button className="button button-gold" type="button" disabled={busy} onClick={() => void buyCreation(selected)}>{busy ? "Preparing secure checkout…" : "Buy with OPay"}</button>
            )}
          </section>
        </div>
      )}
      {activeManualPayment && (
        <div className="marketplace-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !receiptBusy) setActiveManualPayment(null); }}>
          <section className="marketplace-detail" role="dialog" aria-modal="true" aria-labelledby="opay-payment-title">
            <button className="text-button marketplace-close" type="button" disabled={receiptBusy} onClick={() => setActiveManualPayment(null)}>Close ✕</button>
            <p className="eyebrow">STRIMMER · MANUAL PAYMENT</p>
            <h2 id="opay-payment-title">Pay with OPay</h2>
            <p>Transfer the exact amount below. Confirm the recipient name inside OPay before sending money.</p>
            <div className="marketplace-purchases">
              <p>OPay account number</p><strong>9150538752</strong>
              <p>Account name</p><strong>PELUMI ISRAEL OLUMIDE</strong>
              <p>Amount to transfer</p><strong>{formatNaira(activeManualPayment.amount)}</strong>
              <p>Payment reference / narration</p><strong>{activeManualPayment.targetId}</strong>
            </div>
            <p className="creator-form-note">After transferring, enter the name on the sending account, your OPay transaction reference and upload the receipt. Submitting a receipt does not unlock content. Black Organization must verify the transfer first.</p>
            <form className="creator-form" onSubmit={(event) => void submitReceipt(event)}>
              <label>Name on the sending account<input name="senderName" required maxLength={120} autoComplete="name" /></label>
              <label>OPay transaction reference<input name="transferReference" required minLength={3} maxLength={120} autoComplete="off" /></label>
              <label>Receipt image or PDF (max 5 MB)<input name="receipt" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required /></label>
              <button className="button button-gold" type="submit" disabled={receiptBusy}>{receiptBusy ? "Submitting receipt…" : "Submit receipt for verification"}</button>
            </form>
            <p>Need help? <a href="mailto:blackorganizationctblack@gmail.com">blackorganizationctblack@gmail.com</a></p>
          </section>
        </div>
      )}
    </main>
  );
}
