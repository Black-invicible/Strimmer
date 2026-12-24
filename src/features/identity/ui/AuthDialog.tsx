import { useEffect, useState, type FormEvent } from "react";
import { requestPasswordReset, resendSignupConfirmation } from "../data/auth-service";
import { useAuth } from "../application/AuthProvider";
import { supabase } from "../../../core/lib/supabase";
import { CloudflareTurnstile, isCloudflareTurnstileConfigured } from "./CloudflareTurnstile";

type AuthMode = "login" | "join";

interface AuthDialogProps {
  open: boolean;
  initialMode: AuthMode;
  onClose(): void;
}

export function AuthDialog({ open, initialMode, onClose }: AuthDialogProps) {
  const { signInWithEmail, createAccount } = useAuth();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);

  async function verifyHuman() {
    if (!isCloudflareTurnstileConfigured) return;
    if (!turnstileToken) throw new Error("Complete the Cloudflare security check before continuing.");
    try {
      const { data, error: verificationError } = await supabase.functions.invoke("verify-turnstile", { body: { token: turnstileToken } });
      if (verificationError) throw verificationError;
      if (data?.success !== true) throw new Error(data?.error || "Cloudflare could not verify this request. Please try again.");
    } finally {
      setTurnstileToken("");
      setTurnstileReset((value) => value + 1);
    }
  }

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError("");
      setMessage("");
    }
  }, [open, initialMode]);

  if (!open) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await verifyHuman();
      if (mode === "login") {
        await signInWithEmail({ email, password });
        onClose();
      } else {
        const result = await createAccount({ email, password, displayName });
        if (result.needsEmailConfirmation) {
          setMessage("Check your inbox and confirm your email address before signing in.");
        } else {
          onClose();
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePasskeySignIn() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await verifyHuman();
      const { error } = await supabase.auth.signInWithPasskey();
      if (error) throw error;
      onClose();
    } catch (cause) {
      const code = typeof cause === "object" && cause !== null && "code" in cause ? String((cause as { code?: unknown }).code) : "";
      if (code === "passkey_disabled") {
        setError("Passkey sign-in is currently turned off for Strimmer. Please use your password while the administrator enables passkeys.");
      } else if (code === "webauthn_credential_not_found") {
        setError("No passkey is registered for this account yet. Sign in with your password, then open your Profile and register this device.");
      } else {
        setError(cause instanceof Error ? cause.message : "Passkey sign-in failed. Try your password or another registered device.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    if (!email.trim()) {
      setError("Enter your email address first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await verifyHuman();
      await requestPasswordReset(email);
      setMessage("Password reset instructions have been sent if the account exists.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not request a password reset.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (!email.trim()) {
      setError("Enter your email address first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await verifyHuman();
      await resendSignupConfirmation(email);
      setMessage("A new confirmation email has been sent if the account is awaiting verification.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not resend the confirmation email.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="auth-close" type="button" onClick={onClose} aria-label="Close sign in">×</button>
        <p className="eyebrow">Your creative world</p>
        <h2 id="auth-title">{mode === "login" ? "Welcome back." : "Join Strimmer."}</h2>
        <p className="auth-description">Use your existing Strimmer account, or create a new one.</p>

        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError(""); setMessage(""); setTurnstileToken(""); setTurnstileReset(value => value + 1); }}>Log in</button>
          <button type="button" role="tab" aria-selected={mode === "join"} className={mode === "join" ? "active" : ""} onClick={() => { setMode("join"); setError(""); setMessage(""); setTurnstileToken(""); setTurnstileReset(value => value + 1); }}>Create account</button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === "join" && (
            <label className="auth-field">
              <span>Display name</span>
              <input autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} required minLength={2} maxLength={80} placeholder="How people will know you" />
            </label>
          )}
          <label className="auth-field">
            <span>Email address</span>
            <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="you@example.com" />
          </label>
          <label className="auth-field">
            <span>Password</span>
            <input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={6} placeholder="At least 6 characters" />
          </label>
          <CloudflareTurnstile onToken={setTurnstileToken} resetSignal={turnstileReset} />
          {error && <p className="auth-feedback error" role="alert">{error}</p>}
          {message && <p className="auth-feedback success" role="status">{message}</p>}
          <button className="button button-gold auth-submit" type="submit" disabled={busy || (isCloudflareTurnstileConfigured && !turnstileToken)}>{busy ? "Please wait…" : mode === "login" ? "Log in to Strimmer" : "Create my account"}</button>
        </form>
        {mode === "login" && (
          <button className="button button-outline auth-passkey-button" type="button" onClick={() => void handlePasskeySignIn()} disabled={busy || (isCloudflareTurnstileConfigured && !turnstileToken)}>
            {busy ? "Please wait…" : "⌁  Sign in with fingerprint / passkey"}
          </button>
        )}
        {mode === "login" && (
          <div className="auth-utilities">
            <button type="button" onClick={handleReset} disabled={busy || (isCloudflareTurnstileConfigured && !turnstileToken)}>Forgot password?</button>
            <button type="button" onClick={handleResend} disabled={busy || (isCloudflareTurnstileConfigured && !turnstileToken)}>Resend confirmation</button>
          </div>
        )}
        <p className="auth-privacy">Your account access is secured by Strimmer's Supabase authentication and database permissions.</p>
      </section>
    </div>
  );
}
