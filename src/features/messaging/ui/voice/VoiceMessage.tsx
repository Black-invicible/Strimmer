import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import "./VoiceMessage.css";

export interface VoiceMessageProps {
  id: string;
  /** Signed audio URL. Without one the bubble previews a simulated playback. */
  src?: string;
  /** Duration saved with the message. The audio file's own duration wins once it loads. */
  durationSec?: number | null;
  /** Real amplitudes (0–1). Without them a stable pattern is drawn from `id`. */
  waveform?: number[];
  avatarUrl?: string | null;
  senderName?: string;
  isOwn?: boolean;
  listenOnce?: boolean;
  onRequestPlay?: () => Promise<string | null>;
  onConsumed?: () => void | Promise<void>;
  /** Called when the bubble is swiped right past the threshold. */
  onReply?: (id: string) => void;
  replyThreshold?: number;
}

const BAR_COUNT = 36;
const MAX_DRAG = 120;
const DEFAULT_THRESHOLD = 72;
const TAP_SLOP = 6;
const SEEK_STEP = 5;
/** Fired on window when a voice note starts, so the others pause. */
const PLAY_EVENT = "strimmer:voice-play";

function fmt(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Deterministic bars so the same message always draws the same shape. */
function seededBars(seed: string, count: number): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    const r = ((h >>> 0) % 1000) / 1000;
    const envelope = 0.45 + 0.55 * Math.sin((i / count) * Math.PI);
    out.push(0.15 + r * 0.85 * envelope);
  }
  return out;
}

function resample(values: number[], count: number): number[] {
  return Array.from({ length: count }, (_, i) => {
    const v = values[Math.floor((i * values.length) / count)] ?? 0;
    return Math.min(1, Math.max(0.12, v));
  });
}

function initialsOf(name?: string): string {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export function VoiceMessage({
  id,
  src,
  durationSec,
  waveform,
  avatarUrl,
  senderName,
  isOwn = false,
  listenOnce = false,
  onRequestPlay,
  onConsumed,
  onReply,
  replyThreshold = DEFAULT_THRESHOLD,
}: VoiceMessageProps) {
  const bars = useMemo(
    () =>
      waveform && waveform.length
        ? resample(waveform, BAR_COUNT)
        : seededBars(id, BAR_COUNT),
    [id, waveform],
  );

  /* ---------- playback ---------- */

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(null);
  const onConsumedRef = useRef(onConsumed);
  onConsumedRef.current = onConsumed;
  const [consumed, setConsumed] = useState(false);
  const playAfterLoadRef = useRef(false);
  const effectiveSrc = src || resolvedSrc || undefined;
  const positionRef = useRef(0);
  const [position, setPosition] = useState(0);
  const [audioDuration, setAudioDuration] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  const duration = audioDuration ?? durationSec ?? 0;
  const progress = duration > 0 ? Math.min(position / duration, 1) : 0;

  const setPos = useCallback((t: number) => {
    positionRef.current = t;
    setPosition(t);
  }, []);

  // Real audio element
  useEffect(() => {
    setAudioDuration(null);
    setFailed(false);
    if (!effectiveSrc) return;

    const audio = new Audio();
    audio.preload = "metadata";
    audio.src = effectiveSrc;
    audioRef.current = audio;

    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setAudioDuration(audio.duration);
      }
    };
    const onTime = () => setPos(audio.currentTime);
    const onPlay = () => {
      setPlaying(true);
      window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: id }));
    };
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      setPlaying(false);
      audio.currentTime = 0;
      setPos(0);
      if (listenOnce) { setConsumed(true); void onConsumedRef.current?.(); }
    };
    const onError = () => {
      setPlaying(false);
      setFailed(true);
    };

    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("durationchange", onMeta);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    if (playAfterLoadRef.current) { playAfterLoadRef.current = false; void audio.play().catch(() => { setFailed(true); setPlaying(false); }); }

    return () => {
      audio.pause();
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("durationchange", onMeta);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audioRef.current = null;
    };
  }, [effectiveSrc, id, setPos, listenOnce]);

  // Pause this bubble when another voice note starts
  useEffect(() => {
    const onOtherPlaying = (event: Event) => {
      if ((event as CustomEvent<string>).detail === id) return;
      audioRef.current?.pause();
      setPlaying(false);
    };
    window.addEventListener(PLAY_EVENT, onOtherPlaying);
    return () => window.removeEventListener(PLAY_EVENT, onOtherPlaying);
  }, [id]);

  // Simulated playback when there is no src (preview mode)
  useEffect(() => {
    if (effectiveSrc || !playing) return;
    if (duration <= 0) {
      setPlaying(false);
      return;
    }
    let frame = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      if (last !== null) {
        const next = positionRef.current + (now - last) / 1000;
        if (next >= duration) {
          setPos(0);
          setPlaying(false);
          return;
        }
        setPos(next);
      }
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [effectiveSrc, playing, duration, setPos]);

  const togglePlay = useCallback(async () => {
    if (consumed) return;
    const audio = audioRef.current;
    if (!audio && listenOnce && onRequestPlay && !effectiveSrc) {
      try { const url = await onRequestPlay(); if (!url) throw new Error("Unavailable"); playAfterLoadRef.current = true; setResolvedSrc(url); }
      catch { setFailed(true); }
      return;
    }
    if (audio) {
      if (audio.paused) {
        if (duration > 0 && positionRef.current >= duration - 0.1) audio.currentTime = 0;
        audio.play().catch(() => {
          setFailed(true);
          setPlaying(false);
        });
      } else {
        audio.pause();
      }
      return;
    }
    if (!playing) {
      if (duration > 0 && positionRef.current >= duration - 0.1) setPos(0);
      window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: id }));
    }
    setPlaying((p) => !p);
  }, [duration, id, playing, setPos, consumed, listenOnce, onRequestPlay, effectiveSrc]);

  const seekTo = useCallback(
    (fraction: number) => {
      if (duration <= 0 || listenOnce) return;
      const t = Math.min(1, Math.max(0, fraction)) * duration;
      if (audioRef.current) audioRef.current.currentTime = t;
      setPos(t);
    },
    [duration, setPos, listenOnce],
  );

  /* ---------- swipe to reply ---------- */

  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startRef = useRef<{ x: number; y: number; pointer: number } | null>(null);
  const movedRef = useRef(false);
  const armedRef = useRef(false);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    startRef.current = { x: e.clientX, y: e.clientY, pointer: e.pointerId };
    movedRef.current = false;
    armedRef.current = false;
    setDragging(true);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = startRef.current;
    if (!s || s.pointer !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;

    if (!movedRef.current) {
      // Mostly vertical: the user is scrolling the chat, so let go.
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        startRef.current = null;
        setDragging(false);
        return;
      }
      if (Math.abs(dx) < TAP_SLOP) return;
      movedRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }

    // Right swipes only, with a little give past the maximum.
    const raw = Math.max(0, dx);
    const eased = raw > MAX_DRAG ? MAX_DRAG + (raw - MAX_DRAG) * 0.2 : raw;
    const offset = Math.min(eased, MAX_DRAG + 20);

    const armed = offset >= replyThreshold;
    if (armed && !armedRef.current && "vibrate" in navigator) navigator.vibrate(12);
    armedRef.current = armed;
    setDragX(offset);
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    const s = startRef.current;
    if (!s || s.pointer !== e.pointerId) return;
    startRef.current = null;
    setDragging(false);
    setDragX(0);
    if (armedRef.current) onReply?.(id);
    armedRef.current = false;
  };

  const onWaveClick = (e: MouseEvent<HTMLDivElement>) => {
    if (movedRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    seekTo((e.clientX - rect.left) / rect.width);
  };

  const onWaveKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") seekTo((positionRef.current + SEEK_STEP) / duration);
    if (e.key === "ArrowLeft") seekTo((positionRef.current - SEEK_STEP) / duration);
  };

  const hint = Math.min(dragX / replyThreshold, 1);
  const armed = dragX >= replyThreshold;
  const label = senderName ?? "contact";

  return (
    <div
      className={`vm${isOwn ? " vm--own" : ""}${failed ? " is-failed" : ""}`}
      role="group"
      aria-label={`Voice message from ${label}, ${fmt(duration)}. Swipe right to reply.`}
    >
      <div
        className={`vm__hint${armed ? " is-armed" : ""}`}
        aria-hidden="true"
        style={{ opacity: hint, transform: `translateY(-50%) scale(${0.6 + 0.4 * hint})` }}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 8 4 14l6 6" />
          <path d="M4 14h10a6 6 0 0 1 6 6" />
        </svg>
      </div>

      <div
        className={`vm__bubble${dragging ? " is-dragging" : ""}`}
        style={{ transform: `translate3d(${dragX}px, 0, 0)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <button
          type="button"
          className="vm__play"
          onClick={togglePlay}
          disabled={failed || consumed}
          aria-label={consumed ? "Voice message already listened to" : playing ? "Pause voice message" : "Play voice message"}
        >
          {playing ? (
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
              <rect x="6" y="5" width="4.5" height="14" rx="1.2" fill="currentColor" />
              <rect x="13.5" y="5" width="4.5" height="14" rx="1.2" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
              <path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l11.6-7.2a1 1 0 0 0 0-1.72L8.5 3.94A1 1 0 0 0 7 4.8Z" fill="currentColor" />
            </svg>
          )}
        </button>

        <div className="vm__body">
          <div
            className="vm__wave"
            role="slider"
            tabIndex={0}
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(position)}
            aria-valuetext={`${fmt(position)} of ${fmt(duration)}`}
            onClick={onWaveClick}
            onKeyDown={onWaveKey}
          >
            <span className="vm__knob" style={{ left: `${progress * 100}%` }} aria-hidden="true" />
            {bars.map((h, i) => (
              <span
                key={i}
                className={`vm__bar${(i + 1) / BAR_COUNT <= progress ? " is-played" : ""}`}
                style={{ height: `${Math.round(h * 100)}%` }}
                aria-hidden="true"
              />
            ))}
          </div>
          <div className="vm__times">
            <span>{fmt(position)}</span>
            {consumed ? <span className="vm__error">Listened once</span> : failed ? <span className="vm__error">Couldn’t load</span> : <span>{listenOnce ? "Listen once" : fmt(duration)}</span>}
          </div>
        </div>

        <div className="vm__avatar" aria-hidden="true">
          {avatarUrl ? (
            <img src={avatarUrl} alt="" draggable={false} />
          ) : (
            <span className="vm__initials">{initialsOf(senderName)}</span>
          )}
          <span className="vm__mic">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
          </span>
        </div>
      </div>
    </div>
  );
}
