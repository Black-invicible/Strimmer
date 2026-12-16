import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createCreationDraft, deleteCreationDraft, getMyCreations, getCreatorEarningsSummary, getCreatorSales, getCreatorPayoutProfile, getCreatorPayoutRequests, requestCreatorMarketplacePayout, getCreatorAnalytics, type CreatorAnalytics, type CreatorAnalyticsPeriod, type CreatorEarningsSummary, type CreatorSale, type CreatorPayoutProfile, type CreatorPayoutRequest } from "../data/creator-service";
import { CREATION_CATEGORIES, formatFileSize, type CreationCategory } from "../domain/creation";
import type { Database } from "../../../core/database.types";

type CreationRow = Database["public"]["Tables"]["creations"]["Row"];

interface CreatorStudioPageProps { user: User; onBack: () => void; }

function statusLabel(item: CreationRow) {
  if (item.review_status === "pending") return "Awaiting review";
  if (item.review_status === "approved" && item.status === "published") return "Published";
  if (item.review_status === "changes_requested") return "Changes requested";
  if (item.review_status === "rejected") return "Not approved";
  return "Draft";
}

export function CreatorStudioPage({ user, onBack }: CreatorStudioPageProps) {
  const [creations, setCreations] = useState<CreationRow[]>([]);
  const [earnings, setEarnings] = useState<CreatorEarningsSummary | null>(null);
  const [sales, setSales] = useState<CreatorSale[]>([]);\n  const [analytics, setAnalytics] = useState<CreatorAnalytics | null>(null);\n  const [analyticsPeriod, setAnalyticsPeriod] = useState<CreatorAnalyticsPeriod>("30d");
  const [payoutProfile, setPayoutProfile] = useState<CreatorPayoutProfile>(null);
  const [payoutRequests, setPayoutRequests] = useState<CreatorPayoutRequest[]>([]);
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutBusy, setPayoutBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CreationCategory>("Stories");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("0");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [myCreations, summary, recentSales, bankProfile, requests, analyticsResult] = await Promise.all([
        getMyCreations(user.id), getCreatorEarningsSummary(), getCreatorSales(user.id),
        getCreatorPayoutProfile(user.id), getCreatorPayoutRequests(user.id),
      ]);
      setCreations(myCreations);
      setEarnings(summary);
      setSales(recentSales);
      setPayoutProfile(bankProfile);
      setPayoutRequests(requests);\n      setAnalytics(analyticsResult);
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Your creations could not be loaded."); }
    finally { setLoading(false); }
  }, [user.id, analyticsPeriod]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function submit(forReview: boolean) {
    if (!file) { setError("Choose the file you want to publish."); return; }
    setSubmitting(true); setError(""); setNotice("");
    try {
      const created = await createCreationDraft(user.id, { title, category, description, price: Number(price), file }, forReview ? "pending" : "draft");
      setCreations((current) => [created, ...current]);
      setTitle(""); setDescription(""); setPrice("0"); setFile(null);
      const picker = document.getElementById("creation-file") as HTMLInputElement | null;
      if (picker) picker.value = "";
      setNotice(forReview ? "Your creation has been submitted for review. It will not appear publicly until approved." : "Your draft has been saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The creation could not be saved.");
    } finally { setSubmitting(false); }
  }

  async function submitPayout() {
    const amount = Number(payoutAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid payout amount.");
      return;
    }
    setPayoutBusy(true);
    setError("");
    setNotice("");
    try {
      await requestCreatorMarketplacePayout(amount);
      setPayoutAmount("");
      setNotice("Your payout request has been submitted for review.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Payout request could not be submitted.");
    } finally {
      setPayoutBusy(false);
    }
  }

  async function removeDraft(item: CreationRow) {
    if (!window.confirm(`Delete “${item.title}” and its uploaded file?`)) return;
    try {
      await deleteCreationDraft(user.id, item);
      setCreations((current) => current.filter((entry) => entry.id !== item.id));
      setNotice("Draft deleted.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Draft could not be deleted."); }
  }

  const accepted = category === "Ebooks" ? ".epub,.pdf,.doc,.docx,.txt,.rtf"
    : category === "Stories" ? ".html,.ppt,.pptx,.pdf,.epub,.doc,.docx,.txt"
    : category === "Art" ? ".png,.jpg,.jpeg,.webp,.gif,.svg"
    : ".mp3,.ogg,.wav,.aac,.flac,.m4a";

  return (
    <main className="creator-studio-page">
      <button className="text-button" type="button" onClick={onBack}>← Back</button>
      <header className="creator-studio-heading">
        <p className="eyebrow">Your creative business</p>
        <h1>Creator Studio</h1>
        <p>Publish your stories, ebooks, presentations, art, music and audio on Strimmer.</p>
      </header>

      {error && <p className="global-error" role="alert">{error}</p>}
      {notice && <p className="social-notice" role="status">{notice}</p>}

      <section className="creator-panel creator-earnings-panel">
        <div className="creator-panel-heading"><div><p className="eyebrow">Your marketplace performance</p><h2>Creator earnings</h2></div><span className="creator-file-limit">NGN · Naira</span></div>
        {earnings && <div className="creator-earnings-grid">
          <article><span>Total sales</span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(earnings.total_sales)}</strong></article>
          <article><span>Your earnings</span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(earnings.creator_earnings)}</strong></article>
          <article><span>Available balance</span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(earnings.available_balance)}</strong></article>
          <article><span>Paid orders</span><strong>{earnings.paid_orders.toLocaleString("en-NG")}</strong></article>
        </div>}
        <div className="creator-payout-account">
          <div><strong>Bank payout account</strong><p>{payoutProfile?.status === "active" ? `${payoutProfile.bank_name} · ****${payoutProfile.account_last4} · ${payoutProfile.account_name}` : "No active verified payout account found."}</p></div>
          <span className={payoutProfile?.status === "active" ? "creator-status is-live" : "creator-status"}>{payoutProfile?.status === "active" ? "Verified" : "Setup required"}</span>
        </div>
        <div className="creator-payout-request">
          <label>Request payout (₦)<input type="number" min="0.01" step="0.01" max={earnings?.available_balance ?? 0} value={payoutAmount} onChange={(event) => setPayoutAmount(event.target.value)} placeholder="Enter amount" /></label>
          <button className="button button-gold" type="button" disabled={payoutBusy || !payoutProfile || payoutProfile.status !== "active" || !earnings || earnings.available_balance <= 0} onClick={() => void submitPayout()}>{payoutBusy ? "Submitting…" : "Request payout"}</button>
        </div>
        {!payoutProfile || payoutProfile.status !== "active" ? <p className="creator-form-note">Set up and verify your Nigerian bank account in the existing Art Auction payout settings before requesting a Marketplace payout.</p> : <p className="creator-form-note">Payout requests are reviewed before transfers are sent. Available balance is calculated securely by Strimmer.</p>}
        {sales.length > 0 && <div className="creator-sales-list"><h3>Recent sales</h3>{sales.map((sale) => <div className="creator-sale-row" key={sale.id}><span><strong>{sale.creation?.title || "Digital creation"}</strong><small>{sale.creation?.category || "Creation"} · {sale.paid_at ? new Date(sale.paid_at).toLocaleDateString() : sale.status}</small></span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(sale.amount)}</strong></div>)}</div>}
        {payoutRequests.length > 0 && <div className="creator-sales-list"><h3>Payout history</h3>{payoutRequests.map((request) => <div className="creator-sale-row" key={request.id}><span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(request.amount)}</strong><small>{new Date(request.requested_at).toLocaleDateString()}</small></span><span className="creator-status">{request.status.replaceAll("_"," ")}</span></div>)}</div>}
      </section>

      <section className="creator-panel">
        <div className="creator-panel-heading"><div><p className="eyebrow">Create something</p><h2>Upload a creation</h2></div><span className="creator-file-limit">50 MB max</span></div>
        <form className="creator-form" onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
          <label>Title<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} required placeholder="Give your creation a title" /></label>
          <div className="creator-form-grid">
            <label>Category<select value={category} onChange={(event) => { setCategory(event.target.value as CreationCategory); setFile(null); }} >{CREATION_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
            <label>Price (₦)<input type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} required /></label>
          </div>
          <label>Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} rows={4} placeholder="Tell people what makes this creation worth their time." /></label>
          <label className="creator-file-picker">Creation file<input id="creation-file" type="file" accept={accepted} required onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><small>{file ? `${file.name} · ${formatFileSize(file.size)}` : "HTML stories, PowerPoint, ebooks, artwork, music and audio are supported."}</small></label>
          <div className="creator-submit-actions">
            <button className="button button-outline" type="submit" disabled={submitting}>{submitting ? "Uploading…" : "Save draft"}</button>
            <button className="button button-gold" type="button" disabled={submitting} onClick={() => void submit(true)}>{submitting ? "Uploading…" : "Submit for review"}</button>
          </div>
          <p className="creator-form-note">Paid files remain private. Submitting for review does not publish your work or make it available for sale until it is approved.</p>
        </form>
      </section>

      <section className="creator-panel">
        <div className="creator-panel-heading"><div><p className="eyebrow">Your library</p><h2>My creations</h2></div><button className="text-button" type="button" onClick={() => void refresh()}>Refresh</button></div>
        {loading ? <p className="identity-muted">Loading your creations…</p> : creations.length === 0 ? <div className="social-empty"><h3>Your creator library is empty.</h3><p>Upload your first work to start building your catalogue.</p></div> : (
          <div className="creator-library">{creations.map((item) => (
            <article className="creator-library-item" key={item.id}>
              <div className="creator-library-main"><span className="creator-category">{item.category}</span><h3>{item.title}</h3><p>{item.description || item.file_name || "No description added."}</p><small>{item.file_name ?? "No file"} · {item.file_size ? formatFileSize(item.file_size) : "—"} · ₦{Number(item.price).toLocaleString("en-NG")}</small></div>
              <div className="creator-library-side"><span className={item.review_status === "approved" && item.status === "published" ? "creator-status is-live" : "creator-status"}>{statusLabel(item)}</span>{item.status === "draft" && <button className="text-button danger-text" type="button" onClick={() => void removeDraft(item)}>Delete draft</button>}</div>
            </article>
          ))}</div>
        )}
      </section>
    </main>
  );
}
