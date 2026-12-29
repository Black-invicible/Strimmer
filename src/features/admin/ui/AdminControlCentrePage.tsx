import { MessagesSquare, Flag, Receipt, HandCoins, ScrollText, Clapperboard, ShoppingBag, Settings, Crown, Wallet, ArrowLeft, Search, Download } from "lucide-react";
import type { ComponentType, ReactElement } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../../../shared/ui/gold-black.css";
import "./admin-tools.css";
import { useCallback, useEffect, useState } from "react";
import { Radio, CalendarClock, Users, ShieldCheck, BarChart3, Megaphone, Bot, CircleDollarSign, Wrench, Activity, KeyRound, ClipboardCheck } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import { AdminCommunityLibrary } from "./AdminCommunityLibrary";
import { AdminAnnouncementCentre } from "./AdminAnnouncementCentre";
import { AdminGrowthPage } from "./AdminGrowthPage";
import { AdminOperationsDirectory } from "./AdminOperationsDirectory";
import { AdminCommandSuite } from "./AdminCommandSuite";

type AdminStats = {
  members: number; posts: number; active_statuses: number; pending_creations: number;
  reports: number; feedback: number; marketplace_orders: number; paid_gifts: number;
  payout_requests: number; account_reviews: number;
};

const metrics: { key: keyof AdminStats; label: string; detail: string }[] = [
  { key: "members", label: "Members", detail: "Registered Strimmer accounts" },
  { key: "posts", label: "Feed posts", detail: "Community posts published" },
  { key: "active_statuses", label: "Active statuses", detail: "Moments currently visible" },
  { key: "pending_creations", label: "Creator reviews", detail: "Creations awaiting review" },
  { key: "reports", label: "User reports", detail: "Reports submitted by members" },
  { key: "feedback", label: "Feedback", detail: "Messages from the community" },
  { key: "marketplace_orders", label: "Marketplace orders", detail: "Recorded purchases" },
  { key: "paid_gifts", label: "Paid gifts", detail: "Completed creator gifts" },
  { key: "payout_requests", label: "Payout requests", detail: "Requests awaiting processing" },
  { key: "account_reviews", label: "Account reviews", detail: "Creator identity applications" },
];


type AdminTool = { id: string; label: string; icon: ComponentType<{ size?: number; "aria-hidden"?: boolean }>; description: string; section?: string; path?: string; soon?: boolean };
const adminTools: AdminTool[] = [
  { id: "analytics", label: "Visitor analytics", icon: BarChart3, section: "analytics", description: "Most viewed pages, visitor sources, traffic trends and campaign attribution." },
  { id: "campaigns", label: "Campaign links", icon: Megaphone, section: "campaigns", description: "Create, copy, pause and measure Strimmer launch and marketing links." },
  { id: "members", label: "Members", icon: Users, section: "members", description: "Search accounts, inspect verification and suspend or restore access." },
  { id: "platform", label: "Platform", icon: Wrench, section: "platform", description: "Configure feature switches and maintenance settings." },
  { id: "finance", label: "Finance", icon: CircleDollarSign, section: "finance", description: "Review platform revenue ledger, payment queues and payout activity." },
  { id: "ai", label: "Strimmer AI", icon: Bot, section: "ai", description: "Monitor AI usage and personal AI adoption without exposing private conversations." },
  { id: "system", label: "System health", icon: Activity, section: "system", description: "Check core database, analytics, report queue and administrator audit connectivity." },
  { id: "permissions", label: "Admin permissions", icon: KeyRound, section: "permissions", description: "Assign role-based administrator access with server-enforced permissions." },
  { id: "approvals", label: "Approval centre", icon: ClipboardCheck, section: "approvals", description: "Use two-person approval for sensitive administrative actions." },
  { id: "community", label: "Community", icon: MessagesSquare, section: "community", description: "See live engagement and moderation activity across the feed and statuses." },
  { id: "live", label: "Live", icon: Radio, section: "live", description: "Monitor active broadcasts and their viewer activity." },
  { id: "reports", label: "Reports", icon: Flag, section: "reports", description: "Review member reports and close each case once it has been dealt with." },
  { id: "receipts", label: "Receipts", icon: Receipt, section: "receipts", description: "Verify OPay transfers before any payment is released." },
  { id: "withdrawals", label: "Withdrawals", icon: Wallet, section: "withdrawals", description: "Review creator wallet withdrawal requests and their payment details." },
  { id: "payouts", label: "Payouts", icon: HandCoins, section: "payouts", description: "Approve marketplace creator payout requests and track each transfer." },
  { id: "activity", label: "Activity", icon: ScrollText, section: "security", description: "A record of recent moderation and admin actions." },
  { id: "movies", label: "Movies", icon: Clapperboard, path: "/admin/movies", description: "Add, publish and remove Strimmer Movies titles and their files." },
  { id: "marketplace", label: "Market", icon: ShoppingBag, path: "/marketplace", description: "Open the marketplace as members see it." },
  { id: "account", label: "Account", icon: Users, path: "/account", description: "Open the member-facing account and creator verification page." },
  { id: "settings", label: "Settings", icon: Settings, description: "Platform rules and visibility controls. Coming soon, with audited changes.", soon: true },
];

export function AdminControlCentrePage({ tool }: { tool?: string } = {}) {
  const navigate = useNavigate();
  const openTool = (item: AdminTool) => navigate(item.path ?? "/admin/" + item.id);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [manualPayments, setManualPayments] = useState<any[]>([]);
  const [paymentsBusy, setPaymentsBusy] = useState(false);
  const [paymentsError, setPaymentsError] = useState("");
  const [payoutRows, setPayoutRows] = useState<any[]>([]);
  const [payoutsBusy, setPayoutsBusy] = useState(false);
  const [payoutsError, setPayoutsError] = useState("");
  const [walletPayoutRows, setWalletPayoutRows] = useState<any[]>([]);
  const [walletPayoutBusy, setWalletPayoutBusy] = useState(false);
  const [walletPayoutError, setWalletPayoutError] = useState("");
  const [reports, setReports] = useState<any[]>([]);
  const [reportsBusy, setReportsBusy] = useState(false);
  const [reportsError, setReportsError] = useState("");
  const [auditRows, setAuditRows] = useState<any[]>([]);
  const [auditBusy, setAuditBusy] = useState(false);
  const [auditError, setAuditError] = useState("");
  const [auditQuery, setAuditQuery] = useState("");
  const [auditFilter, setAuditFilter] = useState("all");
  const [socialOps, setSocialOps] = useState<any>(null);
  const [socialOpsBusy, setSocialOpsBusy] = useState(false);
  const [liveEvents, setLiveEvents] = useState<any[]>([]);
  const [liveEventsBusy, setLiveEventsBusy] = useState(false);
  const [liveEventsError, setLiveEventsError] = useState("");
  const loadLiveEvents = useCallback(async () => {
    setLiveEventsBusy(true); setLiveEventsError("");
    try {
      const { data, error } = await (supabase as any).rpc("strimmer_admin_live_events");
      if (error) throw error;
      setLiveEvents((data || []) as any[]);
    } catch (cause) { setLiveEventsError(cause instanceof Error ? cause.message : "Live event operations could not load."); }
    finally { setLiveEventsBusy(false); }
  }, []);
  async function cancelScheduledLive(id: string) {
    const note = window.prompt("Why is this scheduled event being cancelled?");
    if (note === null) return;
    const { error } = await (supabase as any).rpc("strimmer_admin_cancel_live_event", { p_session_id: id, p_note: note });
    if (error) { setLiveEventsError(error.message); return; }
    await Promise.all([loadLiveEvents(), loadAudit()]);
  }
  const loadPayouts = useCallback(async () => {
    setPayoutsBusy(true); setPayoutsError("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("strimmer-marketplace-payouts", { body: { action: "list" } });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      setPayoutRows((data?.requests || []) as any[]);
    } catch (cause) {
      setPayoutsError(cause instanceof Error ? cause.message : "Marketplace payout queue could not load.");
    } finally { setPayoutsBusy(false); }
  }, []);
  async function updatePayout(requestId: string, status: "approved" | "rejected" | "paid", note: string, transferReference?: string) {
    if (status === "paid" && !window.confirm("Have you sent this creator's payout and confirmed the transfer?")) return;
    const { error: rpcError } = await (supabase as any).rpc("strimmer_admin_update_marketplace_payout", {
      p_request_id: requestId, p_status: status, p_admin_note: note, p_transfer_reference: transferReference || null,
    });
    if (rpcError) { setPayoutsError(rpcError.message); return; }
    await loadPayouts();
  }

  const loadWalletPayouts = useCallback(async () => {
    setWalletPayoutBusy(true); setWalletPayoutError("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("strimmer-wallet", { body: { action: "admin_list" } });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      setWalletPayoutRows(data?.payouts || []);
    } catch (cause) {
      setWalletPayoutError(cause instanceof Error ? cause.message : "Wallet withdrawal queue could not load.");
    } finally { setWalletPayoutBusy(false); }
  }, []);

  async function updateWalletPayout(requestId: string, status: "processing" | "rejected" | "paid", note: string, transferReference?: string) {
    if (status === "paid" && !window.confirm("Have you sent the bank transfer and confirmed the money reached the creator?")) return;
    setWalletPayoutError("");
    const { data, error: invokeError } = await supabase.functions.invoke("strimmer-wallet", {
      body: { action: "admin_update", request_id: requestId, status, admin_note: note, transfer_reference: transferReference || "" },
    });
    if (invokeError) { setWalletPayoutError(invokeError.message); return; }
    if (data?.error) { setWalletPayoutError(data.error); return; }
    await loadWalletPayouts();
  }

  const loadManualPayments = useCallback(async () => {
    setPaymentsBusy(true); setPaymentsError("");
    try {
      const { data, error: queryError } = await (supabase as any)
        .from("strimmer_manual_payment_submissions")
        .select("id,target_type,target_id,buyer_id,amount,currency,sender_name,transfer_reference,receipt_path,status,admin_note,created_at")
        .order("created_at", { ascending: false }).limit(100);
      if (queryError) throw queryError;
      const rows = (data || []) as any[];
      const buyerIds = [...new Set(rows.map((row) => String(row.buyer_id)))];
      const { data: buyers, error: buyerError } = buyerIds.length
        ? await supabase.from("profiles").select("id,display_name,username").in("id", buyerIds)
        : { data: [], error: null };
      if (buyerError) throw buyerError;
      const buyerMap = new Map((buyers || []).map((buyer: any) => [buyer.id, buyer]));
      const submissions = await Promise.all(rows.map(async (row) => {
        const { data: receipt } = await supabase.storage.from("strimmer-payment-receipts").createSignedUrl(row.receipt_path, 900);
        return { ...row, buyer: buyerMap.get(row.buyer_id) || null, receipt_url: receipt?.signedUrl || null };
      }));
      setManualPayments(submissions);
    } catch (cause) {
      setPaymentsError(cause instanceof Error ? cause.message : "Payment queue could not load.");
    } finally { setPaymentsBusy(false); }
  }, []);
  async function reviewManualPayment(id: string, decision: "approved" | "rejected", note: string) {
    if (decision === "approved" && !window.confirm("Have you checked the actual OPay transaction in the receiving account? Approval unlocks the buyer's content.")) return;
    setPaymentsError("");
    const { error: rpcError } = await (supabase as any).rpc("strimmer_admin_review_manual_payment", {
      p_submission_id: id, p_decision: decision, p_admin_note: note,
    });
    if (rpcError) { setPaymentsError(rpcError.message || "Could not review this payment."); return; }
    await loadManualPayments();
  }

  const loadReports = useCallback(async () => {
    setReportsBusy(true); setReportsError("");
    try {
      const { data, error: queryError } = await (supabase as any).from("strimmer_user_reports")
        .select("id,reporter_id,target_user_id,reason,details,status,admin_note,created_at,reviewed_at")
        .order("created_at", { ascending: false }).limit(150);
      if (queryError) throw queryError;
      const rows = (data || []) as any[];
      const ids = [...new Set(rows.flatMap((row) => [row.reporter_id, row.target_user_id]))];
      const { data: profiles, error: profileError } = ids.length
        ? await supabase.from("profiles").select("id,display_name,username").in("id", ids)
        : { data: [], error: null };
      if (profileError) throw profileError;
      const profileMap = new Map((profiles || []).map((profile) => [profile.id, profile]));
      const postIds = [...new Set(rows.map((row) => row.post_id).filter(Boolean))];
      const { data: posts, error: postsError } = postIds.length
        ? await (supabase as any).from("social_posts").select("id,body,author_id,moderation_status,created_at").in("id", postIds)
        : { data: [], error: null };
      if (postsError) throw postsError;
      const postMap = new Map((posts || []).map((post: any) => [post.id, post]));
      setReports(rows.map((row) => ({ ...row, reporter: profileMap.get(row.reporter_id) || null, target: profileMap.get(row.target_user_id) || null, post: postMap.get(row.post_id) || null })));
    } catch (cause) {
      setReportsError(cause instanceof Error ? cause.message : "Moderation reports could not load.");
    } finally { setReportsBusy(false); }
  }, []);

  async function reviewReport(id: string, status: "reviewed" | "dismissed", note: string) {
    const { error: updateError } = await (supabase as any).rpc("strimmer_admin_review_user_report", {
      p_report_id: id, p_status: status, p_note: note.slice(0, 1000),
    });
    if (updateError) { setReportsError(updateError.message || "This report could not be updated."); return; }
    await Promise.all([loadReports(), loadAudit()]);
  }

  const loadSocialOps = useCallback(async () => {
    setSocialOpsBusy(true);
    const { data, error: queryError } = await (supabase as any).rpc("strimmer_admin_social_overview");
    if (!queryError) setSocialOps(data);
    setSocialOpsBusy(false);
  }, []);

  const loadAudit = useCallback(async () => {
    setAuditBusy(true); setAuditError("");
    const { data, error: queryError } = await (supabase as any).rpc("strimmer_admin_recent_audit", { p_limit: 100 });
    if (queryError) setAuditError(queryError.message || "Admin activity log could not load.");
    else setAuditRows(data || []);
    setAuditBusy(false);
  }, []);

  const filteredAuditRows = auditRows.filter((entry) => {
    const action = String(entry.action || "").toLowerCase();
    const haystack = [entry.action, entry.admin_name, entry.target_type, entry.target_id, entry.details?.note].map((value) => String(value || "")).join(" ").toLowerCase();
    return (auditFilter === "all" || action.includes(auditFilter)) && haystack.includes(auditQuery.trim().toLowerCase());
  });

  function exportAuditLog() {
    const columns = ["timestamp", "administrator", "action", "target_type", "target_id", "note"];
    const rows = filteredAuditRows.map((entry) => [entry.created_at, entry.admin_name || "Administrator", entry.action, entry.target_type, entry.target_id || "", entry.details?.note || ""]);
    const csv = [columns, ...rows].map((row) => row.map((value) => `"${String(value ?? "").replaceAll("\"", "\"\"")}"`).join(",")).join("\\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `strimmer-admin-activity-${new Date().toISOString().slice(0, 10)}.csv`; anchor.click(); URL.revokeObjectURL(url);
  }

  async function moderateReportedPost(postId: string, status: "visible" | "hidden" | "removed") {
    const note = window.prompt("Add an internal moderation note (optional):", "") ?? "";
    if (status !== "visible" && !window.confirm(status === "hidden" ? "Hide this reported post from the community?" : "Remove this reported post from public feeds?")) return;
    const { error: rpcError } = await (supabase as any).rpc("strimmer_admin_moderate_post", { p_post_id: postId, p_status: status, p_note: note });
    if (rpcError) { setReportsError(rpcError.message); return; }
    await Promise.all([loadReports(), loadAudit()]);
  }

  const load = useCallback(async () => {
    setBusy(true); setError("");
    const { data, error: rpcError } = await (supabase as any).rpc("strimmer_admin_dashboard");
    if (rpcError) setError(rpcError.message || "Administrator dashboard could not load.");
    else setStats(data as AdminStats);
    setBusy(false);
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void loadManualPayments(); }, [loadManualPayments]);
  useEffect(() => { void loadPayouts(); }, [loadPayouts]);
  useEffect(() => { void loadWalletPayouts(); }, [loadWalletPayouts]);
  useEffect(() => { void loadReports(); }, [loadReports]);
  useEffect(() => { void loadAudit(); }, [loadAudit]);
  useEffect(() => { void loadSocialOps(); }, [loadSocialOps]);
  useEffect(() => { void loadLiveEvents(); }, [loadLiveEvents]);

  const panel_payouts = (<>
    <section className="admin-centre-section">
      <div className="admin-centre-section-heading"><div><p className="eyebrow">CREATOR FINANCE</p><h2>Marketplace creator payouts</h2><p>Approve requests, send transfers manually outside Strimmer, then record the transfer reference to complete the payout.</p></div><button type="button" className="button button-outline" onClick={() => void loadPayouts()} disabled={payoutsBusy}>{payoutsBusy ? "Refreshing…" : "Refresh payouts"}</button></div>
      {payoutsError && <p className="global-error" role="alert">{payoutsError}</p>}
      {payoutsBusy && payoutRows.length === 0 ? <p className="identity-muted">Loading payout requests…</p> : payoutRows.length === 0 ? <p className="identity-muted">No creator payout requests yet.</p> : payoutRows.map((item) => (
        <article className="admin-art-card" key={item.request_id}>
          <div className="admin-art-card-head"><div><strong>₦{Number(item.amount).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong><small>{item.creator_display_name || item.creator_username || item.seller_id} · {new Date(item.requested_at).toLocaleString()}</small><small>{item.bank_name || "OPay / bank details to be confirmed privately"} · {item.account_name || "Creator payout account"} · {item.account_number || (item.account_last4 ? "****" + item.account_last4 : "Details pending")}</small></div><span className="auction-status-pill">{String(item.status).replaceAll("_", " ")}</span></div>
          {item.admin_note && <p className="admin-art-note">Admin note: {item.admin_note}</p>}
          {item.transfer_reference && <p className="admin-art-note">Transfer reference: {item.transfer_reference}</p>}
          {item.status === "pending_review" && <>
            <label>Admin note<textarea rows={2} maxLength={1000} placeholder="Optional review note" /></label>
            <div className="admin-art-actions">
              <button type="button" className="button button-gold" onClick={(event) => { const note = event.currentTarget.closest("article")?.querySelector("textarea")?.value || ""; void updatePayout(item.request_id, "approved", note); }}>Approve request</button>
              <button type="button" className="button button-outline" onClick={(event) => { const note = event.currentTarget.closest("article")?.querySelector("textarea")?.value || ""; void updatePayout(item.request_id, "rejected", note); }}>Reject request</button>
            </div>
          </>}
          {item.status === "approved" && <>
            <p className="creator-form-note">Send the payout manually using the creator's confirmed OPay or bank details. Do not mark paid until the transfer is complete.</p>
            <label>Transfer reference<input type="text" maxLength={120} placeholder="Enter OPay / bank transfer reference" /></label>
            <label>Admin note<textarea rows={2} maxLength={1000} placeholder="Optional completion note" /></label>
            <button type="button" className="button button-gold" onClick={(event) => { const card = event.currentTarget.closest("article"); const reference = card?.querySelector("input")?.value.trim() || ""; const note = card?.querySelector("textarea")?.value || ""; if (!reference) { setPayoutsError("Enter the transfer reference before completing this payout."); return; } void updatePayout(item.request_id, "paid", note, reference); }}>Mark as paid</button>
          </>}
        </article>
      ))}
    </section>
  </>);
  const panel_withdrawals = (<>
    <section className="admin-centre-section">
      <div className="admin-centre-section-heading"><div><p className="eyebrow">STRIMMER WALLET · MANUAL PAYMENTS</p><h2>Creator wallet withdrawals</h2><p>Review wallet withdrawal requests, approve them, send the bank transfer manually, and record its reference. Do not mark a request paid before confirming the transfer.</p></div><button type="button" className="button button-outline" onClick={() => void loadWalletPayouts()} disabled={walletPayoutBusy}>{walletPayoutBusy ? "Refreshing…" : "Refresh wallet requests"}</button></div>
      {walletPayoutError && <p className="global-error" role="alert">{walletPayoutError}</p>}
      {walletPayoutBusy && walletPayoutRows.length === 0 ? <p className="identity-muted">Loading wallet withdrawal requests…</p> : walletPayoutRows.length === 0 ? <p className="identity-muted">No wallet withdrawal requests yet.</p> : walletPayoutRows.map((item) => (
        <article className="admin-art-card" key={item.id}>
          <div className="admin-art-card-head"><div><strong>₦{Number(item.amount_ngn).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · {Number(item.amount_strm).toFixed(2)} STRM</strong><small>{item.creator_display_name || item.creator_username || item.user_id} · {new Date(item.requested_at).toLocaleString()}</small><small>{item.bank_name || "Bank account unavailable"} · {item.account_name || "Account holder unavailable"} · {item.account_number ? item.account_number : item.account_last4 ? "****" + item.account_last4 : "Account number unavailable"}</small><small>Bank code: {item.bank_code || "Not returned"} · Account status: {item.payout_account_status || "unknown"}</small></div><span className="auction-status-pill">{String(item.status).replaceAll("_", " ")}</span></div>
          {item.admin_note && <p className="admin-art-note">Admin note: {item.admin_note}</p>}
          {item.transfer_reference && <p className="admin-art-note">Bank code: {item.bank_code || "—"} · Transfer reference: {item.transfer_reference}</p>}
          {item.status === "requested" && <>
            <label>Admin note<textarea rows={2} maxLength={1000} placeholder="Optional review note" /></label>
            <div className="admin-art-actions">
              <button type="button" className="button button-gold" onClick={(event) => { const note = event.currentTarget.closest("article")?.querySelector("textarea")?.value || ""; void updateWalletPayout(item.id, "processing", note); }}>Approve request</button>
              <button type="button" className="button button-outline" onClick={(event) => { const note = event.currentTarget.closest("article")?.querySelector("textarea")?.value || ""; void updateWalletPayout(item.id, "rejected", note); }}>Reject request</button>
            </div>
          </>}
          {item.status === "processing" && <>
            <p className="creator-form-note">Send the amount above manually to the bank account shown. Confirm the recipient and amount before marking this request paid.</p>
            <label>Transfer reference<input type="text" maxLength={120} placeholder="OPay / bank transfer reference" /></label>
            <label>Admin note<textarea rows={2} maxLength={1000} placeholder="Optional completion note" /></label>
            <div className="admin-art-actions">
              <button type="button" className="button button-gold" onClick={(event) => { const card = event.currentTarget.closest("article"); const reference = card?.querySelector("input")?.value.trim() || ""; const note = card?.querySelector("textarea")?.value || ""; if (!reference) { setWalletPayoutError("Enter the transfer reference before marking this request paid."); return; } void updateWalletPayout(item.id, "paid", note, reference); }}>Mark as paid</button>
              <button type="button" className="button button-outline" onClick={(event) => { const note = event.currentTarget.closest("article")?.querySelector("textarea")?.value || ""; void updateWalletPayout(item.id, "rejected", note); }}>Reject request</button>
            </div>
          </>}
        </article>
      ))}
    </section>
  </>);
  const panel_receipts = (<>
    <section className="admin-centre-section">
      <div className="admin-centre-section-heading"><div><p className="eyebrow">PAYMENT OPERATIONS</p><h2>OPay receipt verification</h2><p>Verify each transfer in the receiving OPay account before approving. Uploaded receipts alone are not proof of payment.</p></div><button type="button" className="button button-outline" onClick={() => void loadManualPayments()} disabled={paymentsBusy}>{paymentsBusy ? "Refreshing…" : "Refresh receipts"}</button></div>
      {paymentsError && <p className="global-error" role="alert">{paymentsError}</p>}
      {paymentsBusy && manualPayments.length === 0 ? <p className="identity-muted">Loading receipt submissions…</p> : manualPayments.filter((item) => item.status === "pending_review").length === 0 ? <p className="identity-muted">No OPay receipts are awaiting review.</p> : manualPayments.filter((item) => item.status === "pending_review").map((item) => (
        <article className="admin-art-card" key={item.id}>
          <div className="admin-art-card-head"><div><strong>₦{Number(item.amount).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong><small>{item.content_title || item.target_type} · {new Date(item.created_at).toLocaleString()}</small><small>Sender: {item.sender_name} · Buyer: {item.buyer?.display_name || item.buyer?.username || item.buyer_id}</small></div><span className="auction-status-pill">Pending review</span></div>
          <p className="admin-art-note">OPay transaction reference: <strong>{item.transfer_reference}</strong></p>
          {item.receipt_url ? <p><a href={item.receipt_url} target="_blank" rel="noreferrer">Open uploaded receipt ↗</a></p> : <p className="identity-muted">Receipt preview unavailable.</p>}
          <label>Admin note<textarea rows={2} maxLength={1000} placeholder="Optional verification note" /></label>
          <div className="admin-art-actions">
            <button type="button" className="button button-gold" onClick={(event) => { const note = event.currentTarget.closest("article")?.querySelector("textarea")?.value || ""; void reviewManualPayment(item.id, "approved", note); }}>Approve & unlock</button>
            <button type="button" className="button button-outline" onClick={(event) => { const note = event.currentTarget.closest("article")?.querySelector("textarea")?.value || ""; void reviewManualPayment(item.id, "rejected", note); }}>Reject receipt</button>
          </div>
        </article>
      ))}
    </section>
  </>);
  const panel_security = (<>
    <section className="admin-centre-section">
      <div className="admin-centre-section-heading"><div><p className="eyebrow">ADMIN SECURITY</p><h2>Administrator activity log</h2><p>Search and filter the latest 100 recorded administrator actions, then export the visible results for your records.</p></div><div className="admin-art-actions"><button type="button" className="button button-outline" onClick={() => void loadAudit()} disabled={auditBusy}>{auditBusy ? "Refreshing…" : "Refresh log"}</button><button type="button" className="button button-gold" onClick={exportAuditLog} disabled={filteredAuditRows.length===0}><Download size={16}/> Export CSV</button></div></div>
      <div className="admin-audit-toolbar"><label><Search size={16}/><input value={auditQuery} onChange={(event) => setAuditQuery(event.target.value)} placeholder="Search admin, action or target"/></label><select aria-label="Filter administrator actions" value={auditFilter} onChange={(event) => setAuditFilter(event.target.value)}><option value="all">All actions</option><option value="suspend">Suspensions</option><option value="restore">Restorations</option><option value="moderate">Moderation</option><option value="setting">Settings</option><option value="campaign">Campaigns</option><option value="role">Role changes</option></select><span>{filteredAuditRows.length} shown · {auditRows.length} loaded</span></div>
      {auditError && <p className="global-error" role="alert">{auditError}</p>}
      {auditBusy && auditRows.length === 0 ? <p className="identity-muted">Loading administrator activity…</p> : filteredAuditRows.length === 0 ? <p className="identity-muted">No administrator actions match this filter.</p> : filteredAuditRows.map((entry) => <article className="admin-art-card" key={entry.id}><div className="admin-art-card-head"><div><strong>{String(entry.action).replaceAll("_"," ")}</strong><small>{entry.admin_name || "Administrator"} · {new Date(entry.created_at).toLocaleString()}</small><small>{entry.target_type} · {entry.target_id || "—"}</small></div></div>{entry.details?.note && <p className="admin-art-note">{entry.details.note}</p>}</article>)}
      <p className="admin-centre-footnote">CSV export includes only the latest 100 records loaded here. It does not expose private messages, authentication secrets or payment credentials.</p>
    </section>
  </>);
  const panel_reports = (<>
    <section className="admin-centre-section">
      <div className="admin-centre-section-heading"><div><p className="eyebrow">TRUST & SAFETY</p><h2>Community reports</h2><p>Review member reports, inspect the reported account and record your moderation decision.</p></div><button type="button" className="button button-outline" onClick={() => void loadReports()} disabled={reportsBusy}>{reportsBusy ? "Refreshing…" : "Refresh reports"}</button></div>
      {reportsError && <p className="global-error" role="alert">{reportsError}</p>}
      {reportsBusy && reports.length === 0 ? <p className="identity-muted">Loading community reports…</p> : reports.length === 0 ? <p className="identity-muted">No community reports have been submitted.</p> : reports.map((item) => (
        <article className="admin-art-card" key={item.id}>
          <div className="admin-art-card-head"><div><strong>{String(item.reason).replaceAll("_", " ")}</strong><small>Reported {new Date(item.created_at).toLocaleString()}</small><small>Reporter: {item.reporter?.display_name || item.reporter?.username || item.reporter_id}</small><small>Reported account: {item.target?.display_name || item.target?.username || item.target_user_id}</small></div><span className="auction-status-pill">{item.status}</span></div>
          <p className="admin-art-note">{item.details || "No additional details supplied."}</p>
          {item.post && <div className="admin-art-note"><strong>Reported post:</strong><p>{item.post.body || "[Media-only post]"}</p><small>Post status: {item.post.moderation_status}</small><div className="admin-art-actions">
            {item.post.moderation_status !== "hidden" && <button type="button" className="button button-outline" onClick={() => void moderateReportedPost(item.post.id, "hidden")}>Hide post</button>}
            {item.post.moderation_status !== "visible" && <button type="button" className="button button-gold" onClick={() => void moderateReportedPost(item.post.id, "visible")}>Restore post</button>}
            {item.post.moderation_status !== "removed" && <button type="button" className="button button-outline" onClick={() => void moderateReportedPost(item.post.id, "removed")}>Remove from feed</button>}
          </div></div>}

          {item.admin_note && <p className="admin-art-note">Previous moderation note: {item.admin_note}</p>}
          {item.status === "open" && <>
            <label>Moderation note<textarea rows={2} maxLength={1000} defaultValue={item.admin_note || ""} placeholder="Record what you checked or why the report was dismissed." /></label>
            <div className="admin-art-actions">
              <button type="button" className="button button-gold" onClick={(event) => { const note = event.currentTarget.closest("article")?.querySelector("textarea")?.value || ""; void reviewReport(item.id, "reviewed", note); }}>Mark reviewed</button>
              <button type="button" className="button button-outline" onClick={(event) => { const note = event.currentTarget.closest("article")?.querySelector("textarea")?.value || ""; void reviewReport(item.id, "dismissed", note); }}>Dismiss report</button>
            </div>
          </>}
        </article>
      ))}
    </section>
  </>);
  const panel_live = (<>
    <section className="admin-centre-section admin-live-operations">
      <div className="admin-centre-section-heading"><div><p className="eyebrow">BROADCAST OPERATIONS</p><h2><Radio size={20}/> Live event control</h2><p>Monitor active broadcasts, upcoming sessions and creator reminders.</p></div><button type="button" className="button button-outline" onClick={() => void loadLiveEvents()} disabled={liveEventsBusy}>{liveEventsBusy ? "Refreshing…" : "Refresh live events"}</button></div>
      {liveEventsError && <p className="global-error" role="alert">{liveEventsError}</p>}
      <div className="admin-live-summary"><article><Radio/><strong>{liveEvents.filter(item => item.status === "live").length}</strong><span>Live now</span></article><article><CalendarClock/><strong>{liveEvents.filter(item => item.status === "scheduled").length}</strong><span>Scheduled</span></article><article><Users/><strong>{liveEvents.reduce((sum, item) => sum + Number(item.reminder_count || 0), 0)}</strong><span>Reminders saved</span></article></div>
      {liveEventsBusy && liveEvents.length === 0 ? <p className="identity-muted">Loading live events…</p> : liveEvents.length === 0 ? <p className="identity-muted">There are no active or upcoming live events.</p> : liveEvents.map(item => <article className="admin-art-card admin-live-event-row" key={item.id}><div className="admin-art-card-head"><div><strong>{item.title || "Live event"}</strong><small>{item.host_name} {item.host_username ? "· @" + item.host_username : ""}</small><small>{item.status === "scheduled" ? "Starts " + new Date(item.scheduled_at).toLocaleString() : "Started " + new Date(item.started_at).toLocaleString()}</small><small>{item.category} · {item.audience} · {Number(item.reminder_count || 0)} reminders</small></div><span className="auction-status-pill">{item.status}</span></div><div className="admin-art-actions"><a className="button button-outline" href={"/live/" + item.id} target="_blank" rel="noreferrer">Open event page</a>{item.status === "scheduled" && <button type="button" className="button button-outline" onClick={() => void cancelScheduledLive(item.id)}>Cancel event</button>}</div></article>)}
    </section>
  </>);
  const panel_community = (<>
    <section className="admin-centre-section admin-social-ops">
      <div className="admin-centre-section-heading"><div><p className="eyebrow">COMMUNITY INTELLIGENCE</p><h2>Social operations</h2><p>Live engagement and moderation indicators for the last 30 days.</p></div><button type="button" className="button button-outline" onClick={() => void loadSocialOps()} disabled={socialOpsBusy}>{socialOpsBusy ? "Updating…" : "Refresh insights"}</button></div>
      <div className="admin-metrics-grid">
        {[["Open reports","open_reports"],["Hidden posts","hidden_posts"],["Removed posts","removed_posts"],["Posts · 30 days","posts_30d"],["Comments · 30 days","comments_30d"],["Reactions · 30 days","reactions_30d"],["Active creators · 30 days","active_members_30d"]].map(([label,key]) => <article className="admin-metric-card" key={key}><span>{label}</span><strong>{socialOpsBusy ? "—" : Number(socialOps?.[key] ?? 0).toLocaleString()}</strong><small>Live database count</small></article>)}
      </div>
    </section>
  </>);
  const panelFor: Record<string, ReactElement> = { analytics: <AdminGrowthPage initialTab="analytics" />, campaigns: <AdminGrowthPage initialTab="campaigns" />, members: <AdminCommandSuite module="members" />, platform: <AdminCommandSuite module="platform" />, finance: <AdminCommandSuite module="finance" />, ai: <AdminCommandSuite module="ai" />, system: <AdminCommandSuite module="system" />, permissions: <AdminCommandSuite module="security" />, approvals: <AdminCommandSuite module="approvals" />, payouts: panel_payouts, withdrawals: panel_withdrawals, receipts: panel_receipts, security: panel_security, reports: panel_reports, live: panel_live, community: panel_community };

  if (tool) {
    const selected = adminTools.find((item) => item.id === tool);
    const panel = selected?.section ? panelFor[selected.section] : null;
    return <main className="admin-centre gb-surface admin-tools-page">
      <header className="adm-page-head">
        <Link to="/admin" className="adm-back"><ArrowLeft size={18} aria-hidden={true} /> Admin</Link>
        <div>
          <p className="eyebrow">ADMIN TOOL</p>
          <h1>{selected?.label ?? "Not found"}</h1>
          <p>{selected?.description ?? "This admin tool does not exist."}</p>
        </div>
      </header>
      {error && <p className="global-error" role="alert">{error}</p>}
      {panel ?? <section className="adm-empty"><strong>{selected?.soon ? "Coming soon" : "Nothing to show"}</strong><p>{selected?.soon ? "This tool is being built." : "Choose a tool from the admin page."}</p></section>}
    </main>;
  }

  return <main className="admin-centre gb-surface admin-tools-page">
    <header className="admin-centre-heading"><div><p className="eyebrow">BLACK ORGANIZATION · PLATFORM OPERATIONS</p><h1>Admin Control Centre</h1><p>Monitor Strimmer and oversee the community from one secure workspace.</p></div><button type="button" className="button button-outline" onClick={() => void load()} disabled={busy}>{busy ? "Refreshing…" : "Refresh data"}</button></header>
    {error && <p className="global-error" role="alert">{error}</p>}
    <section className="admin-centre-banner"><span className="admin-centre-shield"><Crown size={22} aria-hidden="true" /></span><div><strong>Administrator access verified</strong><p>Administrative data is loaded through a server-side permission check. Only approved administrator accounts can retrieve it.</p></div></section>
    <section className="adm-tools" aria-label="Admin tools">
      {adminTools.map((tool) => { const Icon = tool.icon; return <button key={tool.id} type="button" className={"adm-tool" + "" + (tool.soon ? " is-soon" : "")} onClick={() => openTool(tool)} aria-label={tool.label}>
        <span className="adm-tool-icon"><Icon size={24} aria-hidden={true} /></span><span className="adm-tool-label">{tool.label}</span>
      </button>; })}
    </section>
    <AdminOperationsDirectory />

    <div className="admin-centre-section-heading"><div><p className="eyebrow">LIVE OVERVIEW</p><h2>Platform at a glance</h2></div><span>{busy ? "Updating…" : "Connected to Strimmer database"}</span></div>
    <section className="admin-metrics-grid">{metrics.map(item => <article className="admin-metric-card" key={item.key}><span>{item.label}</span><strong>{busy ? "—" : (stats?.[item.key] ?? 0).toLocaleString()}</strong><small>{item.detail}</small></article>)}</section>
    <AdminCommunityLibrary />
    <AdminAnnouncementCentre />





    <p className="admin-centre-footnote">Sensitive account, moderation and financial actions will require administrator permission and an audit record. This overview does not expose payment credentials or private login data.</p>
  </main>;
}
