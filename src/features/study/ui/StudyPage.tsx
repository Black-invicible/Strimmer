import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getPublishedMarketplaceCreations } from "../../marketplace/data/marketplace-service";
import type { MarketplaceCreation } from "../../marketplace/domain/marketplace";
import { beginStudyResource, completeStudyResource, getMyStudyProgress, getStudyResourceUrl } from "../data/study-service";
import { filterStudyResources, getStudySummary, type StudyFilter, type StudyProgress } from "../domain/study";
import { StudyCourses } from "./StudyCourses";
import { StudyTopics } from "./StudyTopics";
import "./study-topics.css";
import "./study-hub.css";
import "../../../shared/ui/gold-black.css";

interface StudyPageProps {
  user: User | null;
  onSignIn: () => void;
}

const FILTERS: StudyFilter[] = ["All", "Ebooks", "Stories", "In progress", "Completed"];

const AGE_GROUPS = [
  { name: "Strimmer Kids", ages: "Age 5–12", subjects: "Reading · Science · Art", keyword: "kids", color: "#f7cf57", emoji: "✎" },
  { name: "Strimmer Teen", ages: "Age 13–18", subjects: "STEM · History · Coding", keyword: "teen", color: "#5fd6c4", emoji: "▲" },
  { name: "Strimmer Youth", ages: "Age 19–21", subjects: "Business · Design · Media", keyword: "youth", color: "#8f8cff", emoji: "◆" },
  { name: "Strimmer Adult", ages: "Age 22+", subjects: "Career · Leadership · Finance", keyword: "adult", color: "#f7cf57", emoji: "■" },
];

function fileType(name: string | null) {
  return name?.split(".").pop()?.toUpperCase() || "RESOURCE";
}

export function StudyPage({ user, onSignIn }: StudyPageProps) {
  const [resources, setResources] = useState<MarketplaceCreation[]>([]);
  const [progress, setProgress] = useState<StudyProgress[]>([]);
  const [filter, setFilter] = useState<StudyFilter>("All");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [activeResource, setActiveResource] = useState<MarketplaceCreation | null>(null);
  const [activeUrl, setActiveUrl] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [catalogue, learnerProgress] = await Promise.all([
        getPublishedMarketplaceCreations(),
        getMyStudyProgress(),
      ]);
      setResources(catalogue.filter((item) => item.category === "Ebooks" || item.category === "Stories"));
      setProgress(learnerProgress);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Study library could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const visible = useMemo(
    () => filterStudyResources(resources, progress, filter, query),
    [resources, progress, filter, query],
  );
  const summary = useMemo(() => getStudySummary(progress), [progress]);
  const progressByCreation = useMemo(() => new Map(progress.map((item) => [item.creation_id, item])), [progress]);
  const continueItem = useMemo(() => {
    const started = progress.find((item) => item.status !== "completed");
    return started ? resources.find((resource) => resource.id === started.creation_id) ?? null : null;
  }, [progress, resources]);

  async function openResource(resource: MarketplaceCreation) {
    if (Number(resource.price) > 0) {
      setNotice("This resource is paid. Purchase it in Marketplace before opening the learning material.");
      return;
    }
    if (!resource.file_path) {
      setError("This learning resource does not have an available file.");
      return;
    }
    setBusyId(resource.id);
    setError("");
    setNotice("");
    setActiveUrl("");
    try {
      if (user) {
        await beginStudyResource(resource.id);
        const next = await getMyStudyProgress();
        setProgress(next);
      }
      const url = await getStudyResourceUrl(resource.file_path);
      setActiveResource(resource);
      setActiveUrl(url);
      setNotice(user ? "Your learning progress is saved. Open the resource below to continue." : "Resource ready. Sign in to save your learning progress.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This resource could not be opened.");
    } finally {
      setBusyId("");
    }
  }

  async function markCompleted(resource: MarketplaceCreation) {
    if (!user) { onSignIn(); return; }
    setBusyId(resource.id);
    setError("");
    setNotice("");
    try {
      await completeStudyResource(resource.id);
      setProgress(await getMyStudyProgress());
      setNotice("Learning resource marked as completed. Great work!");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your learning progress.");
    } finally {
      setBusyId("");
    }
  }

  return <main className="study-page container-fluid gb-dark">
    <section className="study-hero">
      <div className="study-hero-copy">
        <p className="eyebrow">STRIMMER STUDY · LEARN AT YOUR PACE</p>
        <h1>Knowledge moves<br /><em>when you do.</em></h1>
        <p>Explore ebooks, educational stories and creator-led courses from Strimmer creators. Learn at your own pace, enrol in courses and track your progress.</p>
        <div className="study-hero-actions"><a className="button button-gold" href="#study-library">Explore learning library</a><a className="button button-outline" href="/creator-studio">Publish a resource</a></div>
      </div>
      <div className="study-hero-symbol" aria-hidden="true"><span>✧</span><i>STUDY</i><b>01</b></div>
    </section>

    <section className="study-age-grid" aria-label="Browse by age">
      {AGE_GROUPS.map((group) => <button key={group.name} type="button" className="study-age-card gb-shine" onClick={() => { setQuery(group.keyword); document.getElementById("study-library")?.scrollIntoView({ behavior: "smooth" }); }}>
        <span className="study-age-icon" style={{ color: group.color }} aria-hidden="true">{group.emoji}</span>
        <strong style={{ color: group.color }}>{group.name}</strong>
        <small>{group.ages}</small>
        <p>{group.subjects}</p>
      </button>)}
    </section>
    {continueItem && <section className="study-continue" aria-label="Continue learning">
      <span className="study-continue-icon" aria-hidden="true">▤</span>
      <div><small>Continue learning</small><strong>{continueItem.title}</strong><span>In progress</span></div>
      <button type="button" className="button button-gold gb-shine" onClick={() => void openResource(continueItem)} disabled={busyId === continueItem.id}>Resume</button>
    </section>}
    <StudyTopics user={user} onSignIn={onSignIn} />

    <section className="study-stats" aria-label="Your learning progress">
      <article><span className="study-stat-icon">▤</span><div><strong>{summary.started}</strong><small>Resources started</small></div></article>
      <article><span className="study-stat-icon">◷</span><div><strong>{summary.inProgress}</strong><small>In progress</small></div></article>
      <article><span className="study-stat-icon">✓</span><div><strong>{summary.completed}</strong><small>Completed</small></div></article>
    </section>

    {activeResource && activeUrl && <section className="study-active-resource" aria-live="polite">
      <div><p className="eyebrow">READY TO LEARN</p><h2>{activeResource.title}</h2><p>{activeResource.description || "A learning resource from the Strimmer creator community."}</p></div>
      <div className="study-active-actions"><a className="button button-gold" href={activeUrl} target="_blank" rel="noreferrer">Open learning material ↗</a><button className="button button-outline" type="button" onClick={() => { setActiveResource(null); setActiveUrl(""); }}>Close</button></div>
    </section>}

    <section id="study-library" className="study-library">
      <div className="study-heading"><div><p className="eyebrow">THE LEARNING LIBRARY</p><h2>Choose what to learn.</h2><p>Only approved and published learning materials are shown.</p></div><button className="text-button" type="button" onClick={() => void refresh()}>Refresh ↻</button></div>
      <div className="study-toolbar">
        <input aria-label="Search learning resources" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search topics, titles or creators…" />
        <div className="study-filter-list" role="group" aria-label="Filter learning resources">{FILTERS.map((item) => <button type="button" key={item} className={filter === item ? "study-filter is-active" : "study-filter"} onClick={() => setFilter(item)}>{item}</button>)}</div>
      </div>
      {error && <p className="global-error" role="alert">{error}</p>}
      {notice && <p className="social-notice" role="status">{notice}</p>}
      {loading ? <p className="identity-muted">Loading learning resources…</p> : visible.length === 0 ? <div className="study-empty"><span>✧</span><h3>{resources.length ? "No resources match this filter." : "The learning library is getting ready."}</h3><p>{resources.length ? "Try another category or search term." : "Approved ebooks and educational stories published by Strimmer creators will appear here."}</p><a className="button button-outline" href="/marketplace">Browse Marketplace</a></div> : <div className="study-resource-grid">{visible.map((resource) => {
        const itemProgress = progressByCreation.get(resource.id);
        const isCompleted = itemProgress?.status === "completed";
        const paid = Number(resource.price) > 0;
        return <article className="study-resource-card" key={resource.id}>
          <div className="study-resource-cover"><span>{resource.category === "Ebooks" ? "▤" : "✧"}</span><small>{fileType(resource.file_name)}</small></div>
          <div className="study-resource-content"><span className="study-resource-category">{resource.category}</span><h3>{resource.title}</h3><p>{resource.description || "A learning resource shared by the Strimmer community."}</p><span className="study-resource-author">By {resource.creator.display_name || resource.creator.username || "Strimmer creator"}</span></div>
          <div className="study-resource-footer"><span className={isCompleted ? "study-status is-complete" : "study-status"}>{isCompleted ? "✓ Completed" : itemProgress ? "◷ In progress" : paid ? "Paid resource" : "Ready to learn"}</span>{paid ? <a className="button button-gold" href="/marketplace">View in Marketplace ↗</a> : <button className="button button-gold" type="button" disabled={busyId === resource.id} onClick={() => void openResource(resource)}>{busyId === resource.id ? "Preparing…" : itemProgress ? "Continue learning" : "Start learning"}</button>}{!isCompleted && !paid && <button className="study-complete-button" type="button" disabled={busyId === resource.id} onClick={() => void markCompleted(resource)}>Mark completed</button>}</div>
        </article>;
      })}</div>}
    </section>
    <StudyCourses user={user} onSignIn={onSignIn} />
    <p className="study-note">Resource completion is self-reported; opening a file does not automatically measure how much you've read. Creator-led courses now support lesson outlines, free enrolment and saved lesson completion. Paid courses, quizzes and certificates are future upgrades.</p>
  </main>;
}
