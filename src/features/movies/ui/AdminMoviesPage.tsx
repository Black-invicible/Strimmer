import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Clapperboard, Eye, EyeOff, ImagePlus, Plus, Save, Star, Trash2, Upload, X } from "lucide-react";
import {
  deleteMovie, isCurrentUserAdmin, listAllMovies, saveMovie, MAX_POSTER_BYTES, MAX_VIDEO_BYTES,
  type AdminMovie, type MovieFields,
} from "../data/movies-admin-service";
import "./movies.css";

const EMPTY: MovieFields = {
  title: "", synopsis: "", genre: "Drama", release_year: null, duration_minutes: 0,
  rating: 0, review_count: 0, trending: false, is_new: true, status: "draft",
};

function MovieForm({ movie, onDone, onCancel }: { movie: AdminMovie | null; onDone: (message: string) => void; onCancel: () => void }) {
  const [fields, setFields] = useState<MovieFields>(() => movie ? {
    title: movie.title, synopsis: movie.synopsis, genre: movie.genre, release_year: movie.release_year,
    duration_minutes: movie.duration_minutes, rating: movie.rating, review_count: movie.review_count,
    trending: movie.trending, is_new: movie.is_new, status: movie.status,
  } : EMPTY);
  const [poster, setPoster] = useState<File | null>(null);
  const [video, setVideo] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const set = <K extends keyof MovieFields>(key: K, value: MovieFields[K]) => setFields((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!fields.title.trim()) { setError("Add a title."); return; }
    if (poster && poster.size > MAX_POSTER_BYTES) { setError("The poster must be 8 MB or smaller."); return; }
    if (video && video.size > MAX_VIDEO_BYTES) { setError("The video must be 50 MB or smaller."); return; }
    setBusy(true);
    try {
      await saveMovie(movie?.id ?? null, { ...fields, title: fields.title.trim() }, { poster, video }, {
        poster_path: movie?.poster_path ?? null, video_path: movie?.video_path ?? null,
      });
      onDone(movie ? "Title saved." : "Title added.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The title could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="mv-form" onSubmit={(event) => void submit(event)}>
    <div className="mv-form-head">
      <strong>{movie ? "Edit title" : "New title"}</strong>
      <button type="button" className="mv-back" onClick={onCancel} aria-label="Close form"><X size={18} aria-hidden="true" /></button>
    </div>

    <label className="mv-field"><span>Title</span>
      <input className="mv-input" value={fields.title} onChange={(e) => set("title", e.target.value)} maxLength={160} required />
    </label>
    <label className="mv-field"><span>About</span>
      <textarea className="mv-input" rows={4} value={fields.synopsis} onChange={(e) => set("synopsis", e.target.value)} maxLength={2000} />
    </label>
    <div className="mv-grid-2">
      <label className="mv-field"><span>Genre</span>
        <input className="mv-input" value={fields.genre} onChange={(e) => set("genre", e.target.value)} maxLength={40} />
      </label>
      <label className="mv-field"><span>Year</span>
        <input className="mv-input" type="number" min={1900} max={2100} value={fields.release_year ?? ""} onChange={(e) => set("release_year", e.target.value ? Number(e.target.value) : null)} />
      </label>
      <label className="mv-field"><span>Minutes</span>
        <input className="mv-input" type="number" min={0} value={fields.duration_minutes} onChange={(e) => set("duration_minutes", Number(e.target.value) || 0)} />
      </label>
      <label className="mv-field"><span>Rating</span>
        <input className="mv-input" type="number" min={0} max={5} step={0.1} value={fields.rating} onChange={(e) => set("rating", Math.min(5, Math.max(0, Number(e.target.value) || 0)))} />
      </label>
      <label className="mv-field"><span>Reviews</span>
        <input className="mv-input" type="number" min={0} value={fields.review_count} onChange={(e) => set("review_count", Math.max(0, Number(e.target.value) || 0))} />
      </label>
    </div>

    <div className="mv-toggles" role="group" aria-label="Options">
      <button type="button" className="mv-chip" aria-pressed={fields.trending} onClick={() => set("trending", !fields.trending)} title="Show in Trending"><Star size={15} aria-hidden="true" /></button>
      <button type="button" className="mv-chip" aria-pressed={fields.is_new} onClick={() => set("is_new", !fields.is_new)} title="New release"><Plus size={15} aria-hidden="true" /></button>
      <button type="button" className="mv-chip" aria-pressed={fields.status === "published"} onClick={() => set("status", fields.status === "published" ? "draft" : "published")} title={fields.status === "published" ? "Published" : "Draft"}>
        {fields.status === "published" ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}
      </button>
    </div>

    <div className="mv-files">
      <label className="mv-file" title="Poster image">
        <ImagePlus size={20} aria-hidden="true" />
        <span>{poster ? poster.name : (movie?.poster_path ? "Replace poster" : "Poster")}</span>
        <input type="file" accept="image/*" hidden onChange={(e) => setPoster(e.target.files?.[0] ?? null)} aria-label="Poster image" />
        {(poster || movie?.poster_path) && <Check size={15} aria-hidden="true" />}
      </label>
      <label className="mv-file" title="Video file">
        <Upload size={20} aria-hidden="true" />
        <span>{video ? video.name : (movie?.video_path ? "Replace video" : "Video")}</span>
        <input type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(e) => setVideo(e.target.files?.[0] ?? null)} aria-label="Video file" />
        {(video || movie?.video_path) && <Check size={15} aria-hidden="true" />}
      </label>
    </div>
    <p className="mv-hint">Poster up to 8 MB. Video up to 50 MB.</p>

    {error && <p className="mv-notice" role="alert">{error}</p>}

    <div className="mv-form-actions">
      <button type="submit" className="mv-play" disabled={busy}><Save size={18} aria-hidden="true" />{busy ? "Saving…" : "Save"}</button>
    </div>
  </form>;
}

export function AdminMoviesPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [movies, setMovies] = useState<AdminMovie[]>([]);
  const [editing, setEditing] = useState<AdminMovie | "new" | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function reload() {
    try { setMovies(await listAllMovies()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Titles could not be loaded."); }
  }

  useEffect(() => {
    let active = true;
    isCurrentUserAdmin()
      .then(async (ok) => {
        if (!active) return;
        setAllowed(ok);
        if (ok) await reload();
      })
      .catch(() => { if (active) setAllowed(false); });
    return () => { active = false; };
  }, []);

  async function remove(movie: AdminMovie) {
    if (!window.confirm(`Delete "${movie.title}" and its files? This cannot be undone.`)) return;
    try {
      await deleteMovie(movie);
      setNotice("Title deleted.");
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The title could not be deleted.");
    }
  }

  if (allowed === null) return <main className="mv-page gb-surface"><p className="mv-notice" role="status">Checking access…</p></main>;
  if (!allowed) return <main className="mv-page gb-surface"><div className="mv-empty"><strong>Admins only</strong><Link className="mv-play" to="/movies">Back to movies</Link></div></main>;

  return <main className="mv-page gb-surface">
    <header className="mv-top">
      <Link className="mv-back" to="/movies" aria-label="Back to movies"><ArrowLeft size={20} aria-hidden="true" /></Link>
      <div className="mv-brand"><Clapperboard size={20} aria-hidden="true" /><span>Manage movies</span></div>
      <button type="button" className="mv-back" onClick={() => setEditing("new")} aria-label="Add a title"><Plus size={20} aria-hidden="true" /></button>
    </header>

    {notice && <p className="mv-notice" role="status">{notice}</p>}
    {error && <p className="mv-notice" role="alert">{error}</p>}

    {editing && <MovieForm
      movie={editing === "new" ? null : editing}
      onCancel={() => setEditing(null)}
      onDone={async (message) => { setEditing(null); setNotice(message); setError(""); await reload(); }}
    />}

    {movies.length === 0 && !editing && <div className="mv-empty"><Clapperboard size={36} aria-hidden="true" /><strong>No titles yet</strong></div>}

    <ul className="mv-admin-list">
      {movies.map((movie) => <li key={movie.id} className="mv-admin-row">
        <div className="mv-admin-info">
          <strong>{movie.title}</strong>
          <span className="mv-meta">
            {movie.status === "published" ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
            {movie.trending && <Star size={14} aria-hidden="true" />}
            {movie.video_path ? <Upload size={14} aria-hidden="true" /> : <span title="No video yet">–</span>}
          </span>
        </div>
        <div className="mv-admin-actions">
          <button type="button" className="mv-back" onClick={() => setEditing(movie)} aria-label={"Edit " + movie.title}><Save size={17} aria-hidden="true" /></button>
          <button type="button" className="mv-back" onClick={() => void remove(movie)} aria-label={"Delete " + movie.title}><Trash2 size={17} aria-hidden="true" /></button>
        </div>
      </li>)}
    </ul>
  </main>;
}
