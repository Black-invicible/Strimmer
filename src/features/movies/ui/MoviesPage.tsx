import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Clapperboard, Clock, Search, Settings, Star, Play } from "lucide-react";
import { isCurrentUserAdmin } from "../data/movies-admin-service";
import { formatDuration, listMovies, type Movie } from "../data/movies-service";
import "./movies.css";

function PosterFallback({ title }: { title: string }) {
  return <div className="mv-poster" role="img" aria-label={title} style={{ display: "grid", placeItems: "center" }}><Clapperboard size={34} aria-hidden="true" /></div>;
}

export function MoviesPage() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [genre, setGenre] = useState("All");
  const [query, setQuery] = useState("");
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    void isCurrentUserAdmin().then((ok) => { if (active) setAdmin(ok); }).catch(() => undefined);
    listMovies()
      .then((rows) => { if (active) setMovies(rows); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Movies could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const genres = useMemo(() => ["All", ...Array.from(new Set(movies.map((movie) => movie.genre))).sort()], [movies]);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return movies.filter((movie) => (genre === "All" || movie.genre === genre) && (!needle || movie.title.toLowerCase().includes(needle)));
  }, [movies, genre, query]);
  const featured = visible.find((movie) => movie.trending) ?? visible[0];
  const trending = visible.filter((movie) => movie.trending);

  return <main className="mv-page gb-surface">
    <header className="mv-top">
      <div className="mv-brand"><span className="mv-brand-mark">S</span><span>Movies</span><Clapperboard size={20} aria-hidden="true" /></div>
      {admin && <Link className="mv-back" to="/admin/movies" aria-label="Manage movies"><Settings size={20} aria-hidden="true" /></Link>}
    </header>

    <label className="mv-search">
      <Search size={18} aria-hidden="true" />
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" aria-label="Search movies" />
    </label>

    <nav className="mv-chips" aria-label="Genres">
      {genres.map((name) => <button key={name} type="button" className="mv-chip" aria-pressed={genre === name} onClick={() => setGenre(name)}>{name}</button>)}
    </nav>

    {error && <p className="mv-notice" role="alert">{error}</p>}

    {loading ? <p className="mv-notice" role="status">Loading movies…</p>
      : movies.length === 0 ? <div className="mv-empty">
          <Clapperboard size={40} aria-hidden="true" />
          <strong>No movies yet</strong>
          <span>Titles published by Strimmer will appear here.</span>
        </div>
      : <>
          {featured && <section className="mv-feature" aria-label="Featured">
            {featured.posterUrl ? <img src={featured.posterUrl} alt={featured.title} loading="lazy" /> : <PosterFallback title={featured.title} />}
            <div className="mv-feature-body">
              <h3>{featured.title}</h3>
              <div className="mv-meta">
                {featured.release_year && <span>{featured.release_year}</span>}
                <span>{featured.genre}</span>
                {featured.duration_minutes > 0 && <span><Clock size={14} aria-hidden="true" />{formatDuration(featured.duration_minutes)}</span>}
              </div>
              <div className="mv-rating"><Star size={16} fill="currentColor" aria-hidden="true" />{featured.rating.toFixed(1)}{featured.review_count > 0 && <span style={{ color: "var(--gb-muted)", fontWeight: 600 }}>· {featured.review_count.toLocaleString()}</span>}</div>
              {featured.synopsis && <p className="mv-synopsis">{featured.synopsis}</p>}
              <Link className="mv-play" to={"/movies/" + featured.id}><Play size={18} fill="currentColor" aria-hidden="true" />Play</Link>
            </div>
          </section>}

          {trending.length > 0 && <section aria-label="Trending">
            <div className="mv-section-head"><h2>Trending</h2></div>
            <div className="mv-row">
              {trending.map((movie) => <Link key={movie.id} to={"/movies/" + movie.id} className="mv-card" aria-label={movie.title}>
                {movie.posterUrl ? <img className="mv-poster" src={movie.posterUrl} alt="" loading="lazy" /> : <PosterFallback title={movie.title} />}
                <span className="mv-badge"><Star size={11} fill="currentColor" aria-hidden="true" />{movie.rating.toFixed(1)}</span>
                <p className="mv-card-title">{movie.title}</p>
              </Link>)}
            </div>
          </section>}

          <section aria-label="All movies">
            <div className="mv-section-head"><h2>{genre === "All" ? "All movies" : genre}</h2></div>
            {visible.length === 0 ? <p className="mv-notice">No titles match your search.</p> : <div className="mv-grid">
              {visible.map((movie) => <Link key={movie.id} to={"/movies/" + movie.id} className="mv-card" aria-label={movie.title}>
                {movie.posterUrl ? <img className="mv-poster" src={movie.posterUrl} alt="" loading="lazy" /> : <PosterFallback title={movie.title} />}
                <span className="mv-badge"><Star size={11} fill="currentColor" aria-hidden="true" />{movie.rating.toFixed(1)}</span>
                <p className="mv-card-title">{movie.title}</p>
              </Link>)}
            </div>}
          </section>
        </>}
  </main>;
}
