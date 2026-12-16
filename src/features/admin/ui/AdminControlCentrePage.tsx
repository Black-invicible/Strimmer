import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../../core/lib/supabase";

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

export function AdminControlCentrePage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setBusy(true); setError("");
    const { data, error: rpcError } = await (supabase as any).rpc("strimmer_admin_dashboard");
    if (rpcError) setError(rpcError.message || "Administrator dashboard could not load.");
    else setStats(data as AdminStats);
    setBusy(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  return <main className="admin-centre">
    <header className="admin-centre-heading"><div><p className="eyebrow">BLACK ORGANIZATION · PLATFORM OPERATIONS</p><h1>Admin Control Centre</h1><p>Monitor Strimmer and oversee the community from one secure workspace.</p></div><button type="button" className="button button-outline" onClick={() => void load()} disabled={busy}>{busy ? "Refreshing…" : "Refresh data"}</button></header>
    {error && <p className="global-error" role="alert">{error}</p>}
    <section className="admin-centre-banner"><span className="admin-centre-shield">♛</span><div><strong>Administrator access verified</strong><p>Administrative data is loaded through a server-side permission check. Only approved administrator accounts can retrieve it.</p></div></section>
    <div className="admin-centre-section-heading"><div><p className="eyebrow">LIVE OVERVIEW</p><h2>Platform at a glance</h2></div><span>{busy ? "Updating…" : "Connected to Strimmer database"}</span></div>
    <section className="admin-metrics-grid">{metrics.map(item => <article className="admin-metric-card" key={item.key}><span>{item.label}</span><strong>{busy ? "—" : (stats?.[item.key] ?? 0).toLocaleString()}</strong><small>{item.detail}</small></article>)}</section>
    <section className="admin-centre-section"><p className="eyebrow">CONTROL AREAS</p><h2>Administration modules</h2><div className="admin-module-grid">
      <article><strong>Members & accounts</strong><p>Oversee membership, account categories and creator verification.</p><span>Account review count is shown above.</span></article>
      <article><strong>Community moderation</strong><p>Monitor feed activity, statuses, reports and member feedback.</p><span>Moderation action tools are being connected next.</span></article>
      <article><strong>Creator & marketplace</strong><p>Track published creations, orders, gifts and creator payouts.</p><span>Payment records are read from the live database.</span></article>
      <article><strong>Platform settings</strong><p>Central place for platform rules, visibility and operating preferences.</p><span>Settings controls will be added with audited changes.</span></article>
    </div></section>
    <p className="admin-centre-footnote">Sensitive account, moderation and financial actions will require administrator permission and an audit record. This overview does not expose payment credentials or private login data.</p>
  </main>;
}
