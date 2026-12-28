import { ArrowLeft } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { Check, Copy, Share2, Users } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";

export function InvitePage({ user }: { user: User }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [referralCount, setReferralCount] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void Promise.all([
      supabase.from("profiles").select("username").eq("id", user.id).maybeSingle(),
      supabase.from("strimmer_referrals").select("id", { count: "exact", head: true }).eq("inviter_id", user.id),
    ]).then(([profileResult, referralResult]) => {
      if (!active) return;
      if (profileResult.error) setError(profileResult.error.message);
      else setUsername(profileResult.data?.username || "");
      if (referralResult.error) setError(referralResult.error.message);
      else setReferralCount(referralResult.count ?? 0);
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not load your invite details.");
    });
    return () => { active = false; };
  }, [user.id]);

  const inviteUrl = useMemo(() => username
    ? `${window.location.origin}/?ref=${encodeURIComponent(username)}`
    : "", [username]);

  async function copyInvite() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setError("Copy was blocked by your browser. Select and copy the invite link instead.");
    }
  }

  async function shareInvite() {
    if (!inviteUrl) return;
    const shareData = {
      title: "Join me on Strimmer",
      text: "Join Strimmer — a creative universe for creators, stories, art, music and community.",
      url: inviteUrl,
    };
    if (navigator.share) {
      try { await navigator.share(shareData); }
      catch (cause) {
        if (cause instanceof Error && cause.name !== "AbortError") setError("Could not open the share menu.");
      }
    } else {
      await copyInvite();
    }
  }

  return <main className="invite-page">
    <button className="text-button" type="button" onClick={() => navigate("/settings")}><ArrowLeft size={16} aria-hidden="true" /> Back to settings</button>
    <section className="invite-hero">
      <span className="invite-icon"><Users size={28} /></span>
      <p className="eyebrow">GROW THE STRIMMER COMMUNITY</p>
      <h1>Your people. Your invite.</h1>
      <p>Invite friends to join your creative world. When someone creates a new account through your link, Strimmer records the referral against your account.</p>
      <div className="invite-count"><strong>{referralCount === null ? "—" : referralCount}</strong><span>successful sign-ups attributed to your link</span></div>
      <label className="invite-link-field">
        <span>Your personal invite link</span>
        <input readOnly value={inviteUrl || (username ? "" : "Your username is required to create an invite link")} aria-label="Your personal Strimmer invite link" />
      </label>
      <div className="invite-actions">
        <button className="button button-gold" type="button" onClick={() => void copyInvite()} disabled={!inviteUrl}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? "Copied" : "Copy invite link"}</button>
        <button className="button button-outline" type="button" onClick={() => void shareInvite()} disabled={!inviteUrl}><Share2 size={17} /> Share invite</button>
      </div>
      {error && <p className="auth-feedback error" role="alert">{error}</p>}
      <small className="invite-note">Referral tracking records new account sign-ups only. It does not automatically promise cash, gifts or rewards.</small>
    </section>
  </main>;
}
