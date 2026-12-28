import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Clapperboard, Clock, Play, Star } from "lucide-react";
import { formatDuration, getMovie, signedMovieUrl, type Movie } from "../data/movies-service";
import "./movies.css";

export function MovieDetailPage() {
  const { movieId = "" } = useParams();
  const [movie, setMovie] = useState<Movie | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [playUrl, setPlayUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getMovie(movieId)
      .then((row) => { if (active) setMovie(row); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "This movie could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [movieId]);

  async function play() {
    if (!movie) return;
    setPlaying(true);
    if (!playUrl) setPlayUrl(await signedMovieUrl(movie.video_path));
  }

  return <main className="mv-page gb-surface">
    <header className="mv-top">
      <Link className="mv-back" to="/movies" aria-label="Back to movies"><ArrowLeft size={20} aria-hidden="true" /></Link>
      <div className="mv-brand"><Clapperboard size={20} aria-hidden="true" /><span>Movies</span></div>
      <span style={{ width: 42 }} aria-hidden="true" />
    </header>

    {loading && <p className="mv-notice" role="status">Loading…</p>}
    {error && <p className="mv-notice" role="alert">{error}</p>}
    {!loading && !error && !movie && <div className="mv-empty"><strong>This title is not available.</strong><Link to="/movies" className="mv-play">Back to movies</Link></div>}

    {movie && <section className="mv-detail">
      {movie.posterUrl ? <img className="mv-poster" src={movie.posterUrl} alt={movie.title} /> : <div className="mv-poster" style={{ display: "grid", placeItems: "center" }}><Clapperboard size={40} aria-hidden="true" /></div>}
      <div className="mv-feature-body">
        <h1 style={{ margin: 0, fontSize: "1.6rem", fontWeight: 900, lineHeight: 1.2 }}>{movie.title}</h1>
        <div className="mv-meta">
          {movie.release_year && <span>{movie.release_year}</span>}
          <span>{movie.genre}</span>
          {movie.duration_minutes > 0 && <span><Clock size={14} aria-hidden="true" />{formatDuration(movie.duration_minutes)}</span>}
        </div>
        <div className="mv-rating"><Star size={16} fill="currentColor" aria-hidden="true" />{movie.rating.toFixed(1)}{movie.review_count > 0 && <span style={{ color: "var(--gb-muted)", fontWeight: 600 }}>· {movie.review_count.toLocaleString()}</span>}</div>
        {movie.synopsis && <p style={{ margin: 0, color: "var(--gb-muted)", lineHeight: 1.5 }}>{movie.synopsis}</p>}

        {movie.video_path
          ? (playing && playUrl
              ? <video className="mv-player" src={playUrl} controls playsInline autoPlay controlsList="nodownload" />
              : <button className="mv-play" type="button" onClick={() => void play()} aria-label={"Play " + movie.title}><Play size={18} fill="currentColor" aria-hidden="true" />Play</button>)
          : <p className="mv-notice">This title is not ready to play yet.</p>}
      </div>
    </section>}
  </main>;
}
