import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getFreeCreationDownloadUrl, getPublishedMarketplaceCreations, recordCreationEvent } from "../../marketplace/data/marketplace-service";
import type { MarketplaceCreation } from "../../marketplace/domain/marketplace";

type MediaKind = "All" | "Audio" | "Music";

function mediaLabel(item: MarketplaceCreation) {
  const extension = item.file_name?.split(".").pop()?.toUpperCase() || "MEDIA";
  return extension;
}

export function WatchPage() {
  const [items, setItems] = useState<MarketplaceCreation[]>([]);
  const [kind, setKind] = useState<MediaKind>("All");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [playingId, setPlayingId] = useState("");
  const [streamUrl, setStreamUrl] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const creations = await getPublishedMarketplaceCreations();
      setItems(creations.filter((item) => item.category === "Audio" || item.category === "Music"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Watch library could not be loaded.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const visible = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return items.filter((item) => {
      const matchesKind = kind === "All" || item.category === kind;
      const matchesSearch = !search || [item.title, item.description, item.creator.display_name, item.creator.username || ""]
        .some((value) => value.toLocaleLowerCase().includes(search));
      return matchesKind && matchesSearch;
    });
  }, [items, kind, query]);

  useEffect(() => {
    if (!audioRef.current) return;
    if (!streamUrl) { audioRef.current.pause(); return; }
    void audioRef.current.play().catch(() => setNotice("Press play on the audio player to begin listening."));
  }, [streamUrl]);

  async function play(item: MarketplaceCreation) {
    setError(""); setNotice("");
    if (Number(item.price) > 0) {
      setNotice("This creator's track is paid. Open it in Marketplace to purchase access.");
      return;
    }
    if (!item.file_path) {
      setError("This publication does not have a playable media file.");
      return;
    }
    setBusyId(item.id);
    try {
      const url = await getFreeCreationDownloadUrl(item.id, item.file_path);
      setPlayingId(item.id);
      setStreamUrl(url);
      void recordCreationEvent(item.id, "view").catch(() => undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This media could not be played.");
    } finally { setBusyId(""); }
  }

  return <main className="watch-page container-fluid">
    <header className="watch-hero">
      <div><p className="eyebrow">STRIMMER WATCH · AUDIO ROOM</p><h1>Press play.<br /><em>Stay in the moment.</em></h1><p>Discover original audio and music published by independent Strimmer creators.</p><div className="watch-hero-actions"><Link className="button button-gold" to="/creator-studio">Publish your sound</Link><Link className="button button-outline" to="/marketplace">Explore all creations</Link></div></div>
      <div className="watch-hero-art" aria-hidden="true"><span>♫</span><i /><i /><i /><i /><i /><i /><i /></div>
    </header>

    {streamUrl && <section className="watch-now-playing" aria-label="Now playing">
      <div className="watch-now-playing-copy"><span className="watch-live-dot" /><div><small>NOW PLAYING</small><strong>{items.find((item) => item.id === playingId)?.title || "Strimmer audio"}</strong><span>{items.find((item) => item.id === playingId)?.creator.display_name || "Strimmer creator"}</span></div></div>
      <audio ref={audioRef} controls preload="none" src={streamUrl} onEnded={() => setPlayingId("")} onError={() => setError("The audio stream expired or could not be loaded. Press play again to get a fresh link.")}>Your browser does not support audio playback.</audio>
    </section>}

    <section className="watch-library">
      <div className="watch-library-heading"><div><p className="eyebrow">The creator library</p><h2>Find your next sound.</h2></div><button className="text-button" type="button" onClick={() => void refresh()}>Refresh library ↻</button></div>
      <div className="watch-filters"><input aria-label="Search audio and music" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search tracks, creators or descriptions…" /><div role="group" aria-label="Media type">{(["All", "Audio", "Music"] as MediaKind[]).map((value) => <button key={value} className={kind === value ? "watch-filter is-active" : "watch-filter"} type="button" onClick={() => setKind(value)}>{value}</button>)}</div></div>
      {error && <p className="global-error" role="alert">{error}</p>}
      {notice && <p className="social-notice" role="status">{notice}</p>}
      {loading ? <p className="identity-muted">Loading published audio…</p> : visible.length === 0 ? <div className="watch-empty"><span>♫</span><h3>No published audio yet.</h3><p>Approved Audio and Music creations will appear here when creators publish them.</p><Link className="button button-outline" to="/creator-studio">Be the first to publish</Link></div> : <div className="watch-track-grid">{visible.map((item) => {
        const isPlaying = playingId === item.id;
        const paid = Number(item.price) > 0;
        return <article className={isPlaying ? "watch-track-card is-playing" : "watch-track-card"} key={item.id}>
          <div className="watch-track-art"><span>{item.category === "Music" ? "♫" : "◖"}</span><small>{mediaLabel(item)}</small></div>
          <div className="watch-track-copy"><span className="watch-track-category">{item.category}</span><h3>{item.title}</h3><p>{item.description || "An original creation from the Strimmer community."}</p><span className="watch-track-creator">By {item.creator.display_name || item.creator.username || "Strimmer creator"}</span></div>
          <div className="watch-track-actions"><strong>{paid ? "PAID ACCESS" : "FREE TO PLAY"}</strong><button className="button button-gold" type="button" disabled={busyId === item.id} onClick={() => void play(item)}>{busyId === item.id ? "Preparing…" : isPlaying ? "Reload stream" : paid ? "View in Marketplace" : "▶ Play"}</button>{paid && <Link className="text-button" to="/marketplace">Purchase in Marketplace ↗</Link>}</div>
        </article>;
      })}</div>}
    </section>
    <p className="watch-disclaimer">Watch currently supports audio and music playback. Video uploads and live broadcasting are separate features still being developed.</p>
  </main>;
}
