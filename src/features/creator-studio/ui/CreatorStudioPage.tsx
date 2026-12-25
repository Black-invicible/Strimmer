import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createCreationDraft, deleteCreationDraft, getMyCreations, getCreatorEarningsSummary, getCreatorSales, getCreatorPayoutRequests, requestCreatorMarketplacePayout, getCreatorAnalytics, getCreatorAudienceInsights, type CreatorAudienceInsights, type CreatorAnalytics, type CreatorAnalyticsPeriod, type CreatorEarningsSummary, type CreatorSale, type CreatorPayoutRequest } from "../data/creator-service";
import { CREATION_CATEGORIES, formatFileSize, type CreationCategory } from "../domain/creation";
import type { Database } from "../../../core/database.types";
import { ChapterManager } from "./ChapterManager";
import { supabase } from "../../../core/lib/supabase";
import "./creator-earnings.css";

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
  const [sales, setSales] = useState<CreatorSale[]>([]);
  const [analytics, setAnalytics] = useState<CreatorAnalytics | null>(null);
  const [audience, setAudience] = useState<CreatorAudienceInsights | null>(null);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<CreatorAnalyticsPeriod>("30d");
  const [payoutRequests, setPayoutRequests] = useState<CreatorPayoutRequest[]>([]);
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutBusy, setPayoutBusy] = useState(false);
  const [streamBalances, setStreamBalances] = useState<Record<string, number>>({});
  const [streamPayouts, setStreamPayouts] = useState<Array<{id:string;amount:number;currency:string;status:string;requested_at:string}>>([]);
  const [streamPayoutAmount, setStreamPayoutAmount] = useState("");
  const [streamBankName, setStreamBankName] = useState("");
  const [streamAccountName, setStreamAccountName] = useState("");
  const [streamAccountNumber, setStreamAccountNumber] = useState("");
  const [streamPayoutBusy, setStreamPayoutBusy] = useState(false);
  const [streamPayoutError, setStreamPayoutError] = useState("");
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
      const [myCreations, summary, recentSales, requests, analyticsResult, audienceResult] = await Promise.all([
        getMyCreations(user.id), getCreatorEarningsSummary(), getCreatorSales(user.id),
        getCreatorPayoutRequests(user.id), getCreatorAnalytics(user.id, analyticsPeriod), getCreatorAudienceInsights(analyticsPeriod === "all" ? "90d" : analyticsPeriod),
      ]);
      setCreations(myCreations);
      setEarnings(summary);
      setSales(recentSales);
      setPayoutRequests(requests);
      setAnalytics(analyticsResult);
      setAudience(audienceResult);
      const { data: streamData, error: streamError } = await supabase.functions.invoke("strimmer-creator-payouts", { body: { action: "mine" } });
      if (!streamError && streamData && !streamData.error) {
        setStreamBalances((streamData.balances ?? {}) as Record<string, number>);
        setStreamPayouts((streamData.requests ?? []) as Array<{id:string;amount:number;currency:string;status:string;requested_at:string}>);
      }
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Your creations could not be loaded."); }
    finally { setLoading(false); }
  }, [user.id, analyticsPeriod]);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void getCreatorAudienceInsights(analyticsPeriod === "all" ? "90d" : analyticsPeriod).then(setAudience).catch(() => undefined);
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [analyticsPeriod]);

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

  async function requestStreamPayout() {
    const amount = Number(streamPayoutAmount);
    const available = Number(streamBalances.NGN ?? 0);
    if (!Number.isFinite(amount) || amount <= 0 || amount > available) {
      setStreamPayoutError("Enter an amount within your available Stream earnings.");
      return;
    }
    if (!streamBankName.trim() || !streamAccountName.trim() || !/^\\d{10}$/.test(streamAccountNumber.replace(/\\s+/g, ""))) {
      setStreamPayoutError("Enter your bank or OPay name, account holder and valid 10-digit account number.");
      return;
    }
    setStreamPayoutBusy(true); setStreamPayoutError("");
    try {
      const { data, error } = await supabase.functions.invoke("strimmer-creator-payouts", {
        body: { action: "request", amount, currency: "NGN", payout_details: {
          method: "manual_bank_transfer", bank_name: streamBankName.trim(),
          account_name: streamAccountName.trim(), account_number: streamAccountNumber.replace(/\\s+/g, "")
        } }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setStreamPayoutAmount(""); setStreamBankName(""); setStreamAccountName(""); setStreamAccountNumber("");
      setNotice("Your Stream earnings payout request has been submitted for review.");
      await refresh();
    } catch (cause) {
      setStreamPayoutError(cause instanceof Error ? cause.message : "Could not submit your Stream payout request.");
    } finally { setStreamPayoutBusy(false); }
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

  async function toggleChapterSales(item: CreationRow) {
    const next = !item.chapter_sale_enabled;
    setError(""); setNotice("");
    if (next) {
      const { count, error: chapterError } = await (supabase as any).from("strimmer_creation_chapters").select("id", { count: "exact", head: true }).eq("creation_id", item.id);
      if (chapterError) { setError(chapterError.message); return; }
      if (!count) { setError("Upload at least one chapter before enabling chapter sales."); return; }
    }
    const { error: updateError } = await supabase.from("creations").update({ chapter_sale_enabled: next }).eq("id", item.id).eq("creator_id", user.id);
    if (updateError) { setError(updateError.message); return; }
    setCreations((current) => current.map((entry) => entry.id === item.id ? { ...entry, chapter_sale_enabled: next } : entry));
    setNotice(next ? "Chapter sales enabled. Readers can unlock uploaded chapters individually; the original full file is no longer available to readers." : "Chapter sales disabled. The original creation listing is available again under its normal price.");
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

      <section className="creator-panel creator-earnings-panel creator-stream-earnings-panel">
        <div className="creator-panel-heading"><div><p className="eyebrow">Live creator support</p><h2>Stream gifts & earnings</h2></div><span className="creator-file-limit">Verified payments only</span></div>
        <p className="creator-form-note">These balances come from completed Paystack gift payments. Pending or failed payments are never counted as creator earnings.</p>
        <div className="creator-earnings-grid">
          {Object.entries(streamBalances).length ? Object.entries(streamBalances).map(([currency, value]) => <article key={currency}><span>Available {currency}</span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency,maximumFractionDigits:2}).format(Number(value)||0)}</strong></article>) : <article><span>Available Stream earnings</span><strong>₦0.00</strong><small>No verified gifts yet</small></article>}
        </div>
        <div className="creator-payout-request creator-stream-payout-form">
          <label>Request payout (₦)<input type="number" min="1" step="0.01" max={Number(streamBalances.NGN ?? 0)} value={streamPayoutAmount} onChange={event=>{setStreamPayoutAmount(event.target.value);setStreamPayoutError("");}} placeholder="Amount to withdraw"/></label>
          <label>Bank / OPay name<input value={streamBankName} onChange={event=>setStreamBankName(event.target.value)} placeholder="e.g. Opay or Access Bank"/></label>
          <label>Account holder<input value={streamAccountName} onChange={event=>setStreamAccountName(event.target.value)} placeholder="Name on account"/></label>
          <label>Account number<input inputMode="numeric" maxLength={10} value={streamAccountNumber} onChange={event=>setStreamAccountNumber(event.target.value.replace(/[^0-9]/g,"").slice(0,10))} placeholder="10-digit account number"/></label>
          <button className="button button-gold" type="button" disabled={streamPayoutBusy || Number(streamBalances.NGN ?? 0) <= 0} onClick={()=>void requestStreamPayout()}>{streamPayoutBusy ? "Submitting…" : "Request Stream payout"}</button>
        </div>
        {streamPayoutError && <p className="creator-global-error" role="alert">{streamPayoutError}</p>}
        <p className="creator-form-note">Payouts are reviewed by Black Organization and sent manually after account details are checked. Your account details are submitted only with your payout request.</p>
        {streamPayouts.length > 0 && <div className="creator-sales-list"><h3>Stream payout history</h3>{streamPayouts.map(request=><div className="creator-sale-row" key={request.id}><span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:request.currency,maximumFractionDigits:2}).format(request.amount)}</strong><small>{new Date(request.requested_at).toLocaleDateString("en-NG")}</small></span><span className="creator-status">{request.status}</span></div>)}</div>}
      </section>

      <section className="creator-panel creator-earnings-panel">
        <div className="creator-panel-heading"><div><p className="eyebrow">Your marketplace performance</p><h2>Creator earnings</h2></div><span className="creator-file-limit">NGN · Naira</span></div>
        {earnings && <div className="creator-earnings-grid">
          <article><span>Total sales</span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(earnings.total_sales)}</strong></article>
          <article><span>Your earnings</span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(earnings.creator_earnings)}</strong></article>
          <article><span>Available balance</span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(earnings.available_balance)}</strong></article>
          <article><span>Paid orders</span><strong>{earnings.paid_orders.toLocaleString("en-NG")}</strong></article>
        </div>}
        <div className="creator-payout-account">
          <div><strong>Manual creator payouts</strong><p>After requesting a payout, send your OPay or bank details privately to @blackorganizationctb in Strimmer or to blackorganizationctblack@gmail.com.</p></div>
          <span className="creator-status">Manual review</span>
        </div>
        <div className="creator-payout-request">
          <label>Request payout (₦)<input type="number" min="0.01" step="0.01" max={earnings?.available_balance ?? 0} value={payoutAmount} onChange={(event) => setPayoutAmount(event.target.value)} placeholder="Enter amount" /></label>
          <button className="button button-gold" type="button" disabled={payoutBusy || !earnings || earnings.available_balance <= 0} onClick={() => void submitPayout()}>{payoutBusy ? "Submitting…" : "Request payout"}</button>
        </div>
        <p className="creator-form-note">Your request will be reviewed by Black Organization. Transfers are sent manually after your payout details are confirmed. Available balance is calculated securely by Strimmer.</p>
        {sales.length > 0 && <div className="creator-sales-list"><h3>Recent sales</h3>{sales.map((sale) => <div className="creator-sale-row" key={sale.id}><span><strong>{sale.creation?.title || "Digital creation"}</strong><small>{sale.creation?.category || "Creation"} · {sale.paid_at ? new Date(sale.paid_at).toLocaleDateString() : sale.status}</small></span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(sale.amount)}</strong></div>)}</div>}
        {payoutRequests.length > 0 && <div className="creator-sales-list"><h3>Payout history</h3>{payoutRequests.map((request) => <div className="creator-sale-row" key={request.id}><span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(request.amount)}</strong><small>{new Date(request.requested_at).toLocaleDateString()}</small></span><span className="creator-status">{request.status.replaceAll("_"," ")}</span></div>)}</div>}
      </section>

      <section className="creator-panel creator-analytics-panel">
        <div className="creator-panel-heading"><div><p className="eyebrow">Understand what is selling</p><h2>Sales analytics</h2></div><span className="creator-file-limit">Verified payments</span></div>
        <div className="creator-analytics-periods" role="group" aria-label="Analytics date range">
          {(["7d", "30d", "90d", "all"] as CreatorAnalyticsPeriod[]).map((period) => <button key={period} type="button" className={analyticsPeriod === period ? "creator-analytics-period is-active" : "creator-analytics-period"} onClick={() => setAnalyticsPeriod(period)}>{period === "all" ? "All time" : period === "7d" ? "7 days" : period === "30d" ? "30 days" : "90 days"}</button>)}
        </div>
        {analytics ? <>
          <div className="creator-analytics-kpis">
            <article><span>Paid orders</span><strong>{analytics.total_orders.toLocaleString("en-NG")}</strong></article>
            <article><span>Gross sales</span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(analytics.gross_sales)}</strong></article>
            <article><span>Your earnings</span><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(analytics.creator_earnings)}</strong></article>
            <article><span>Unique buyers</span><strong>{analytics.unique_buyers.toLocaleString("en-NG")}</strong></article>
          </div>
          <div className="creator-analytics-chart"><h3>Daily sales activity</h3>
            {analytics.daily.length === 0 ? <p className="creator-form-note">No completed sales in this period yet.</p> : <div className="creator-chart-bars">{analytics.daily.map((day) => {
              const maximum = Math.max(...analytics.daily.map((item) => item.gross_sales), 1);
              return <div className="creator-chart-column" key={day.day} title={`${day.day}: ₦${day.gross_sales.toLocaleString("en-NG")} · ${day.orders} orders`}><div className="creator-chart-bar" style={{ height: `${Math.max(5, day.gross_sales / maximum * 100)}%` }} /><small>{new Date(day.day + "T00:00:00").toLocaleDateString("en-NG",{day:"numeric",month:"short"})}</small></div>;
            })}</div>}
          </div>
          <div className="creator-sales-list creator-product-performance"><h3>Product performance</h3>
            {analytics.products.length === 0 ? <p className="creator-form-note">Your approved creations will appear here with their tracked views, download links and sales.</p> : analytics.products.map((product) => <div className="creator-sale-row" key={product.creation_id}><span><strong>{product.title}</strong><small>{product.category} · {product.orders} {product.orders === 1 ? "order" : "orders"} · {product.buyers} buyers · {product.views} views · {product.downloads} download links</small></span><span className="creator-product-revenue"><strong>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(product.creator_earnings)}</strong><small>Creator earnings</small></span></div>)}
          </div>
          {analytics.data_limited && <p className="creator-form-note">Showing the latest 2,000 completed marketplace orders. Older orders may not be included.</p>}
        </> : <p className="identity-muted">Loading sales analytics…</p>}
        <p className="creator-form-note">Sales use completed marketplace payments. Views count distinct browsing sessions; download links count successful signed-link preparations. Repeat events from the same session are deduplicated for five minutes.</p>
      </section>
      <section className="creator-panel creator-audience-panel">
        <div className="creator-panel-heading"><div><p className="eyebrow">Your community</p><h2>Audience insights</h2></div><div className="creator-audience-heading-actions"><span className="creator-file-limit">Auto-refresh · 60 sec</span><button className="text-button" type="button" onClick={() => void refresh()}>Refresh now</button></div></div>
        <p className="creator-form-note">Audience figures refresh whenever Creator Studio loads or you change the date range. Public-post engagement includes reactions and comments on your public posts.</p>
        {audience ? <>
          <div className="creator-audience-kpis">
            <article><span>Current followers</span><strong>{audience.total_followers.toLocaleString("en-NG")}</strong></article>
            <article><span>New followers · {analyticsPeriod === "all" ? "90 days" : analyticsPeriod}</span><strong>{audience.new_followers.toLocaleString("en-NG")}</strong></article>
            <article><span>Engaged people · {analyticsPeriod === "all" ? "90 days" : analyticsPeriod}</span><strong>{audience.engaged_audience.toLocaleString("en-NG")}</strong></article>
            <article><span>Public posts · {analyticsPeriod === "all" ? "90 days" : analyticsPeriod}</span><strong>{audience.public_posts.toLocaleString("en-NG")}</strong></article>
            <article><span>Reactions · {analyticsPeriod === "all" ? "90 days" : analyticsPeriod}</span><strong>{audience.reactions.toLocaleString("en-NG")}</strong></article>
            <article><span>Comments · {analyticsPeriod === "all" ? "90 days" : analyticsPeriod}</span><strong>{audience.comments.toLocaleString("en-NG")}</strong></article>
          </div>
          <div className="creator-analytics-chart"><h3>Follower growth · active follows added</h3>
            {audience.daily.every((day) => day.follows === 0) ? <p className="creator-form-note">No new active follows recorded in this period.</p> : <div className="creator-chart-bars">{audience.daily.map((day) => {
              const maximum = Math.max(...audience.daily.map((item) => item.follows), 1);
              return <div className="creator-chart-column" key={day.day} title={day.day + ": " + day.follows + " new active follows"}><div className="creator-chart-bar" style={{height: Math.max(3, day.follows / maximum * 100) + "%"}} /><small>{new Date(day.day + "T00:00:00").toLocaleDateString("en-NG",{day:"numeric",month:"short"})}</small></div>;
            })}</div>}
          </div>
          <div className="creator-analytics-chart"><h3>Audience activity · reactions and comments</h3>
            {audience.daily.every((day) => day.reactions + day.comments === 0) ? <p className="creator-form-note">No reactions or comments on your public posts in this period yet.</p> : <div className="creator-chart-bars">{audience.daily.map((day) => {
              const total = day.reactions + day.comments;
              const maximum = Math.max(...audience.daily.map((item) => item.reactions + item.comments), 1);
              return <div className="creator-chart-column" key={day.day} title={day.day + ": " + day.reactions + " reactions · " + day.comments + " comments"}><div className="creator-chart-bar" style={{height: Math.max(3, total / maximum * 100) + "%"}} /><small>{new Date(day.day + "T00:00:00").toLocaleDateString("en-NG",{day:"numeric",month:"short"})}</small></div>;
            })}</div>}
            <p className="creator-form-note">Previous-period active follows: {audience.previous_period_followers.toLocaleString("en-NG")}. The follow table stores current relationships, so people who already unfollowed are not included in historical follow counts.</p>
          </div>
        </> : <p className="identity-muted">Loading audience insights…</p>}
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
              {(item.category === "Stories" || item.category === "Ebooks") && <div className="creator-chapter-sales-control"><div><strong>Sell by chapter</strong><p>Each chapter is ₦250. Readers see the preview first. The complete original file is hidden while this is enabled.</p></div><button className={item.chapter_sale_enabled ? "button button-gold" : "button button-outline"} type="button" onClick={() => void toggleChapterSales(item)}>{item.chapter_sale_enabled ? "Chapter sales enabled · Turn off" : "Enable chapter sales"}</button></div>}
              {(item.category === "Stories" || item.category === "Ebooks") && <ChapterManager creatorId={user.id} creationId={item.id} />}
            </article>
          ))}</div>
        )}
      </section>
    </main>
  );
}
