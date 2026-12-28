import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "../application/AuthProvider";
import {
  ACCOUNT_CATEGORY_OPTIONS,
  ACCOUNT_CATEGORY_STATUS_LABELS,
  getAccountCategoryCapabilities,
  type AccountCategory,
  type AccountCategoryApplication,
} from "../domain/account-category";
import { cancelPendingAccountCategory, listMyAccountCategories, submitAccountCategory } from "../data/account-category-service";
import { AccountCategoryBadge } from "./AccountCategoryBadge";

interface AccountCategoriesPageProps {
  onBack(): void;
}

export function AccountCategoriesPage({ onBack }: AccountCategoriesPageProps) {
  const { user } = useAuth();
  const [applications, setApplications] = useState<AccountCategoryApplication[]>([]);
  const [category, setCategory] = useState<AccountCategory | "">("");
  const [occupation, setOccupation] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadApplications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      setApplications(await listMyAccountCategories(user.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load your account categories.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void loadApplications(); }, [loadApplications]);

  const capabilities = useMemo(() => getAccountCategoryCapabilities(applications), [applications]);
  const submittedCategories = useMemo(() => new Set(applications.map((item) => item.category)), [applications]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !category) return;
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      await submitAccountCategory(user.id, category, { occupation, description });
      setCategory("");
      setOccupation("");
      setDescription("");
      setNotice("Application submitted. Your category badge will appear after approval.");
      await loadApplications();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit your application.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(id: string) {
    if (!user) return;
    setCancelingId(id);
    setError("");
    setNotice("");
    try {
      await cancelPendingAccountCategory(user.id, id);
      setNotice("Pending application cancelled.");
      await loadApplications();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not cancel this application.");
    } finally {
      setCancelingId(null);
    }
  }

  return (
    <main className="identity-page">
      <button className="text-button" type="button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> Back to Strimmer</button>
      <header className="identity-page-heading">
        <p className="eyebrow">One account. More ways to belong.</p>
        <h1>Account identities.</h1>
        <p>Apply for the categories that describe what you do on Strimmer. You can hold more than one approved identity.</p>
      </header>

      <section className="identity-panel">
        <div className="identity-panel-heading">
          <div><h2>Your applications</h2><p>Only approved categories become public badges.</p></div>
          <button className="button button-outline" type="button" onClick={() => void loadApplications()} disabled={loading}>Refresh</button>
        </div>
        {loading ? <p className="identity-muted">Loading your applications…</p> : applications.length === 0 ? (
          <p className="identity-muted">You have not applied for an additional account identity yet.</p>
        ) : (
          <div className="identity-application-list">
            {applications.map((application) => (
              <article className="identity-application" key={application.id}>
                <div className="identity-application-copy">
                  <strong>{application.display_label}</strong>
                  <span>{ACCOUNT_CATEGORY_STATUS_LABELS[application.status]}</span>
                  {application.details?.occupation && <small>{application.details.occupation}</small>}
                </div>
                <div className="identity-application-actions">
                  <span className={`identity-status identity-status-${application.status}`}>{ACCOUNT_CATEGORY_STATUS_LABELS[application.status]}</span>
                  {application.status === "pending" && (
                    <button className="text-button danger-text" type="button" onClick={() => void handleCancel(application.id)} disabled={cancelingId === application.id}>
                      {cancelingId === application.id ? "Cancelling…" : "Cancel"}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="identity-panel">
        <h2>What your approved identities unlock</h2>
        <p className="identity-muted">These are category-based interface indicators. Protected actions will still be checked by Strimmer's server and database policies.</p>
        <div className="identity-capability-grid">
          <div><strong>Creator tools</strong><span>{capabilities.canUseCreatorTools ? "Approved" : "Requires Creator approval"}</span></div>
          <div><strong>Artist tools</strong><span>{capabilities.canUseArtistTools ? "Approved" : "Requires Artist approval"}</span></div>
          <div><strong>Business spaces</strong><span>{capabilities.canUseBusinessTools ? "Approved" : "Requires Business approval"}</span></div>
          <div><strong>Study spaces</strong><span>{capabilities.canAccessStudySpaces ? "Approved" : "Requires learner category approval"}</span></div>
          <div><strong>Religion spaces</strong><span>{capabilities.canAccessReligionSpaces ? "Approved" : "Requires Religion approval"}</span></div>
          <div><strong>Organisation identity</strong><span>{capabilities.canRepresentOrganization ? "Approved" : "Requires Organisation approval"}</span></div>
        </div>
      </section>

      <section className="identity-panel">
        <h2>Apply for an account category</h2>
        <p className="identity-muted">Choose a category and tell the review team a little about your work or community.</p>
        <form className="identity-form" onSubmit={handleSubmit}>
          <label className="profile-field">
            <span>Account category</span>
            <select value={category} onChange={(event) => setCategory(event.target.value as AccountCategory | "")} required>
              <option value="">Choose a category</option>
              {["Education", "Creative", "Business", "Community"].map((group) => (
                <optgroup label={group} key={group}>
                  {ACCOUNT_CATEGORY_OPTIONS.filter((item) => item.group === group).map((item) => (
                    <option value={item.value} key={item.value} disabled={submittedCategories.has(item.value)}>{item.label}{submittedCategories.has(item.value) ? " — already applied" : ""}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          {category && <p className="identity-category-description">{ACCOUNT_CATEGORY_OPTIONS.find((item) => item.value === category)?.description}</p>}
          <label className="profile-field">
            <span>Your role / occupation (optional)</span>
            <input value={occupation} onChange={(event) => setOccupation(event.target.value)} maxLength={80} placeholder="e.g. Writer, musician, teacher, fashion brand" />
          </label>
          <label className="profile-field">
            <span>Why are you applying?</span>
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={4} maxLength={500} placeholder="Describe what you create, teach, represent or plan to build." required />
            <small>{description.length}/500 characters</small>
          </label>
          {error && <p className="auth-feedback error" role="alert">{error}</p>}
          {notice && <p className="auth-feedback success" role="status">{notice}</p>}
          <button className="button button-gold profile-save" type="submit" disabled={submitting || !category}>{submitting ? "Submitting…" : "Submit application"}</button>
        </form>
      </section>
    </main>
  );
}
