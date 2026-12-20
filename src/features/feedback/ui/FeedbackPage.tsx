import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { ArrowLeft, CheckCircle2, Send } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";

export function FeedbackPage({ user }: { user: User }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [category, setCategory] = useState<"suggestion" | "bug" | "problem" | "other">("suggestion");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (message.trim().length < 8) {
      setError("Please add a little more detail (at least 8 characters).");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { error: insertError } = await supabase.from("strimmer_feedback").insert({
        user_id: user.id,
        category,
        message: message.trim(),
        page_path: location.pathname,
      });
      if (insertError) throw insertError;
      setSent(true);
      setMessage("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your feedback could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="feedback-page">
    <button type="button" className="text-button" onClick={() => navigate("/settings")}><ArrowLeft size={16} /> Back to settings</button>
    <section className="feedback-panel">
      <p className="eyebrow">HELP SHAPE STRIMMER</p>
      <h1>Your feedback matters.</h1>
      <p>Tell us what is working, what feels confusing, or what you want us to build next. Your message goes to the Strimmer team.</p>
      {sent ? <div className="feedback-success" role="status"><CheckCircle2 size={26} /><h2>Thank you for helping us improve.</h2><p>Your feedback has been sent to the Strimmer team.</p><button className="button button-gold" type="button" onClick={() => { setSent(false); setCategory("suggestion"); }}>Send another response</button></div> :
        <form onSubmit={(event) => void submit(event)} className="feedback-form">
          <label className="feedback-field"><span>What is this about?</span><select value={category} onChange={(event) => setCategory(event.target.value as typeof category)}><option value="suggestion">Feature suggestion</option><option value="bug">Something is not working</option><option value="problem">Report a problem</option><option value="other">Something else</option></select></label>
          <label className="feedback-field"><span>Your message</span><textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={7} minLength={8} maxLength={3000} required placeholder="Describe your idea or the issue. Include the steps to reproduce it if something is broken." /><small>{message.length}/3000 characters</small></label>
          {error && <p className="feedback-error" role="alert">{error}</p>}
          <button className="button button-gold" type="submit" disabled={busy || message.trim().length < 8}><Send size={16} /> {busy ? "Sending…" : "Send feedback"}</button>
        </form>}
      <p className="feedback-privacy">Submitted as {user.email || "your Strimmer account"}. Please do not include passwords or private security information.</p>
    </section>
  </main>;
}