import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { ArrowLeft, Mic, MicOff, PhoneOff, Video, VideoOff, RefreshCw, UserRound } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import { getCall, getCallSignals, sendCallSignal, updateCall, type CallSession, type CallSignal } from "../data/calls-service";
import "./calls.css";
import "../../../shared/ui/gold-black.css";
import { startRingtone } from "./ringtone";
import { loadIceServers } from "../data/ice-servers";
import "./call-screen.css";
import { useAudioLevel } from "./useAudioLevel";

function formatCallTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

export function CallsPage({ user, onBack }: { user: User; onBack: () => void }) {
  const { callId = "" } = useParams();
  const navigate = useNavigate();
  const [call, setCall] = useState<CallSession | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Preparing your call…");
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [remoteReady, setRemoteReady] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [peer, setPeer] = useState<{ display_name: string | null; username: string | null; avatar_url: string | null } | null>(null);
  const [connectedAt, setConnectedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const localLevels = useAudioLevel(localStream, 24);
  const remoteLevels = useAudioLevel(remoteStream, 24);

  useEffect(() => {
    if (!connectedAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [connectedAt]);

  useEffect(() => {
    if (!remoteReady) return;
    for (const element of [remoteAudio.current, remoteVideo.current]) {
      if (element?.srcObject) void element.play().catch(() => undefined);
    }
  }, [remoteReady]);
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const remoteAudio = useRef<HTMLAudioElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const processed = useRef(new Set<string>());
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const finished = useRef(false);
  const ringbackRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let alive = true;
    let signalChannel: ReturnType<typeof supabase.channel> | null = null;
    let callChannel: ReturnType<typeof supabase.channel> | null = null;
    let isCaller = false;
    let otherId = "";
    let startedOffer = false;
    let processing = Promise.resolve();
    let signalPollTimer: number | null = null;

    const run = async () => {
      try {
        const session = await getCall(callId);
        if (!alive) return;
        if (session.caller_id !== user.id && session.callee_id !== user.id) throw new Error("You are not a participant in this call.");
        if (session.status === "declined" || session.status === "ended" || session.status === "missed" || session.status === "cancelled") throw new Error("This call has already ended.");
        setCall(session);
        isCaller = session.caller_id === user.id;
        if (isCaller) ringbackRef.current = startRingtone("outgoing");
        otherId = isCaller ? session.callee_id : session.caller_id;
        void supabase.from("profiles").select("display_name,username,avatar_url").eq("id", otherId).maybeSingle()
          .then(({ data }) => { if (alive) setPeer((data as any) ?? null); });
        setStatus(isCaller ? "Calling your Strimmer contact…" : "Joining call…");
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser does not support camera and microphone access. Open Strimmer over HTTPS on a supported browser.");
        const local = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: session.call_type === "video" ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } : false
        });
        if (!alive) { local.getTracks().forEach(track => track.stop()); return; }
        localRef.current = local;
        setLocalStream(local);
        if (localVideo.current && session.call_type === "video") localVideo.current.srcObject = local;
        if (!alive) { local.getTracks().forEach(track => track.stop()); return; }
        const { data: sessionData } = await supabase.auth.getSession();
        const iceServers = await loadIceServers(sessionData.session?.access_token);
        if (!alive) { local.getTracks().forEach(track => track.stop()); return; }
        const pc = new RTCPeerConnection({ iceServers });
        pcRef.current = pc;
        const remote = new MediaStream();
        setRemoteStream(remote);
        if (remoteVideo.current) remoteVideo.current.srcObject = remote;
        if (remoteAudio.current) remoteAudio.current.srcObject = remote;
        pc.ontrack = (event) => {
          const stream = event.streams[0];
          if (stream) {
            stream.getTracks().forEach(track => { if (!remote.getTracks().some(item => item.id === track.id)) remote.addTrack(track); });
          } else remote.addTrack(event.track);
          setRemoteReady(true);
          if (remoteVideo.current) remoteVideo.current.srcObject = remote;
          if (remoteAudio.current) remoteAudio.current.srcObject = remote;
        };
        local.getTracks().forEach(track => pc.addTrack(track, local));
        pc.onicecandidate = (event) => {
          if (!event.candidate || !alive) return;
          const candidate = event.candidate.toJSON();
          void (async () => {
            let lastFailure: unknown;
            for (let attempt = 0; attempt < 3 && alive; attempt += 1) {
              try {
                await sendCallSignal(session.id, user.id, otherId, "ice-candidate", candidate);
                setError(current => current.startsWith("Network setup signal could not be sent") ? "" : current);
                return;
              } catch (cause) {
                lastFailure = cause;
                if (attempt < 2) await new Promise(resolve => window.setTimeout(resolve, 300 * (attempt + 1)));
              }
            }
            if (!alive) return;
            const failure = lastFailure && typeof lastFailure === "object" ? lastFailure as Record<string, unknown> : {};
            const detail = String(failure["message"] || failure["details"] || failure["hint"] || lastFailure || "Network request failed");
            const code = failure["code"] ? " (" + String(failure["code"]) + ")" : "";
            setError("Network setup signal could not be sent: " + detail + code);
          })();
        };
        pc.onconnectionstatechange = () => {
          if (!alive) return;
          if (pc.connectionState === "connected") { setStatus("Connected"); setConnectedAt(current => current ?? Date.now()); ringbackRef.current?.(); ringbackRef.current = null; }
          else if (pc.connectionState === "connecting") setStatus("Connecting…");
          else if (pc.connectionState === "failed") setStatus("Connection failed. Check your network or try again.");
          else if (pc.connectionState === "disconnected") setStatus("Connection interrupted…");
        };

        const handleSignal = async (signal: CallSignal) => {
          if (!alive || signal.sender_id === user.id || processed.current.has(signal.id)) return;
          processed.current.add(signal.id);
          const connection = pcRef.current;
          if (!connection) return;
          if (signal.signal_type === "offer" && !isCaller) {
            await connection.setRemoteDescription(new RTCSessionDescription(signal.payload as unknown as RTCSessionDescriptionInit));
            for (const candidate of pendingIce.current.splice(0)) await connection.addIceCandidate(new RTCIceCandidate(candidate));
            const answer = await connection.createAnswer();
            await connection.setLocalDescription(answer);
            await sendCallSignal(session.id, user.id, otherId, "answer", answer as unknown as Record<string, unknown>);
            setStatus("Ringing… connecting your media");
          } else if (signal.signal_type === "answer" && isCaller) {
            await connection.setRemoteDescription(new RTCSessionDescription(signal.payload as unknown as RTCSessionDescriptionInit));
            for (const candidate of pendingIce.current.splice(0)) await connection.addIceCandidate(new RTCIceCandidate(candidate));
          } else if (signal.signal_type === "ice-candidate") {
            const candidate = signal.payload as unknown as RTCIceCandidateInit;
            if (connection.remoteDescription) await connection.addIceCandidate(new RTCIceCandidate(candidate));
            else pendingIce.current.push(candidate);
          } else if (signal.signal_type === "hangup") {
            finished.current = true; setStatus("The other person ended the call."); navigate("/messages");
          }
        };

        // Realtime is the fast path. Polling is a mobile-network fallback for
        // suspended/dropped WebSocket subscriptions so offers and ICE candidates
        // are still delivered when the app resumes or realtime misses an event.
        const pollSignals = async () => {
          if (!alive) return;
          try {
            const queued = await getCallSignals(session.id);
            for (const signal of queued) {
              if (!alive) break;
              processing = processing.then(() => handleSignal(signal)).catch((cause) => {
                setError(cause instanceof Error ? cause.message : String((cause as any)?.message || "Call signaling failed."));
              });
            }
          } catch (cause) {
            if (alive) setError(cause instanceof Error ? cause.message : String((cause as any)?.message || "Could not refresh call signals."));
          }
        };
        signalPollTimer = window.setInterval(() => { void pollSignals(); }, 1400);
        void pollSignals();

        signalChannel = supabase.channel("strimmer-call-signals-" + session.id)
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "strimmer_call_signals", filter: "call_id=eq." + session.id }, (payload) => {
            const signal = payload.new as CallSignal;
            processing = processing.then(() => handleSignal(signal)).catch((cause) => setError(cause instanceof Error ? cause.message : String((cause as any)?.message || "Call signaling failed.")));
          })
          .subscribe(async (channelStatus) => {
            if (channelStatus !== "SUBSCRIBED" || !alive) return;
            try {
              const oldSignals = await getCallSignals(session.id);
              for (const signal of oldSignals) await handleSignal(signal);
              if (isCaller && !startedOffer && alive) {
                startedOffer = true;
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                await sendCallSignal(session.id, user.id, otherId, "offer", offer as unknown as Record<string, unknown>);
              }
            } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not establish the call."); }
          });

        callChannel = supabase.channel("strimmer-call-state-" + session.id)
          .on("postgres_changes", { event: "UPDATE", schema: "public", table: "strimmer_calls", filter: "id=eq." + session.id }, (payload) => {
            const next = payload.new as CallSession;
            setCall(next);
            if (["ended", "declined", "missed", "cancelled"].includes(next.status) && !finished.current) {
              finished.current = true; setStatus("Call ended."); navigate("/messages");
            }
          }).subscribe();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String((cause as any)?.message || (cause as any)?.details || "The call could not be started. Check microphone/camera permission and try again."));
      }
    };
    void run();
    return () => {
      alive = false;
      ringbackRef.current?.(); ringbackRef.current = null;
      if (signalPollTimer !== null) window.clearInterval(signalPollTimer);
      if (signalChannel) void supabase.removeChannel(signalChannel);
      if (callChannel) void supabase.removeChannel(callChannel);
      pcRef.current?.close(); pcRef.current = null;
      localRef.current?.getTracks().forEach(track => track.stop()); localRef.current = null;
    };
  }, [callId, user.id, navigate]);

  async function hangup() {
    if (!call || finished.current) { navigate("/messages"); return; }
    finished.current = true;
    try {
      const other = call.caller_id === user.id ? call.callee_id : call.caller_id;
      await sendCallSignal(call.id, user.id, other, "hangup", {});
      await updateCall(call.id, { status: "ended", ended_at: new Date().toISOString(), ended_by: user.id });
    } catch { /* The local media still stops even if signaling is unavailable. */ }
    localRef.current?.getTracks().forEach(track => track.stop());
    pcRef.current?.close();
    navigate("/messages");
  }
  function toggleMute() {
    const next = !muted; setMuted(next);
    localRef.current?.getAudioTracks().forEach(track => { track.enabled = !next; });
  }
  function toggleCamera() {
    const next = !cameraOff; setCameraOff(next);
    localRef.current?.getVideoTracks().forEach(track => { track.enabled = !next; });
  }
  async function flipCamera() {
    const pc = pcRef.current;
    const local = localRef.current;
    if (!pc || !local || call?.call_type !== "video") return;
    const next = facing === "user" ? "environment" : "user";
    try {
      const fresh = await navigator.mediaDevices.getUserMedia({ video: { facingMode: next } });
      const newTrack = fresh.getVideoTracks()[0];
      const sender = pc.getSenders().find(item => item.track?.kind === "video");
      if (sender && newTrack) await sender.replaceTrack(newTrack);
      local.getVideoTracks().forEach(track => { local.removeTrack(track); track.stop(); });
      if (newTrack) local.addTrack(newTrack);
      const stream = new MediaStream(local.getTracks());
      localRef.current = stream;
      setLocalStream(stream);
      if (localVideo.current) localVideo.current.srcObject = stream;
      setFacing(next);
    } catch {
      setError("Could not switch camera on this device.");
    }
  }

  if (error && !call) return <main className="call-screen"><section className="call-error-panel"><button className="call-btn" onClick={onBack} aria-label="Back"><ArrowLeft size={24} /></button><p className="call-error" role="alert">{error}</p></section></main>;

  const isVideo = call?.call_type === "video";
  const name = peer?.display_name || peer?.username || "Strimmer member";
  const elapsed = connectedAt ? Math.max(0, Math.floor((now - connectedAt) / 1000)) : 0;
  const timer = connectedAt ? formatCallTime(elapsed) : status;
  const remoteAverage = remoteLevels.reduce((sum, value) => sum + value, 0) / remoteLevels.length;
  const localAverage = localLevels.reduce((sum, value) => sum + value, 0) / localLevels.length;

  return <main className={isVideo ? "call-screen gb-surface is-video" : "call-screen gb-surface is-audio"}>
    <header className="call-top">
      <div className="call-brand"><span className="call-brand-mark">S</span><strong>Strimmer</strong></div>
      <span className="call-chip" aria-label={isVideo ? "Video call, HD" : "Audio call, HD"}>{isVideo ? <Video size={15} aria-hidden="true" /> : <Mic size={15} aria-hidden="true" />}<span>HD</span></span>
    </header>

    {isVideo ? <section className="call-stage">
      <video ref={remoteVideo} className="call-remote" autoPlay playsInline muted />
      {!remoteReady && <div className="call-waiting">{status}</div>}
      <div className="call-caption"><strong>{name}</strong><span>{timer}</span></div>
      <div className="call-self">
        <video ref={localVideo} className={cameraOff ? "call-self-video is-off" : "call-self-video"} autoPlay playsInline muted />
        <span>You</span>
      </div>
    </section> : <section className="call-audio">
      <p className="call-timer">{connectedAt ? "On audio call · " + timer : status}</p>
      <div className="call-hero">
        <span className="call-ring" style={{ transform: `scale(${1 + remoteAverage * 0.3})`, opacity: 0.4 + remoteAverage * 0.5 }} />
        <span className="call-ring call-ring-outer" style={{ transform: `scale(${1 + remoteAverage * 0.6})`, opacity: 0.12 + remoteAverage * 0.35 }} />
        <div className="call-avatar">{peer?.avatar_url ? <img src={peer.avatar_url} alt="" /> : <span>{name.slice(0, 1).toUpperCase()}</span>}</div>
      </div>
      <p className="call-name">{name}</p>
      <div className="call-wave" aria-hidden="true">{remoteLevels.map((value, index) => <i key={index} style={{ height: `${Math.round(value * 100)}%` }} />)}</div>
      <div className="call-people">
        <div className="call-person">
          <span className="call-person-avatar"><UserRound size={20} aria-hidden="true" /></span>
          <span className="call-person-name">You{muted ? <MicOff size={13} aria-label="Muted" /> : null}</span>
          <span className="call-person-level" style={{ opacity: 0.25 + localAverage * 0.75 }} />
        </div>
        <div className="call-person">
          <span className="call-person-avatar">{name.slice(0, 1).toUpperCase()}</span>
          <span className="call-person-name">{name}</span>
          <span className="call-person-level" style={{ opacity: 0.25 + remoteAverage * 0.75 }} />
        </div>
      </div>
    </section>}

    <audio ref={remoteAudio} autoPlay playsInline />
    {error && <p className="call-error" role="alert">{error}</p>}

    <div className="call-controls">
      <button type="button" className={muted ? "call-btn is-off" : "call-btn"} onClick={toggleMute} aria-label={muted ? "Unmute microphone" : "Mute microphone"}>
        {muted ? <MicOff size={24} /> : <Mic size={24} />}
      </button>
      {isVideo && <button type="button" className={cameraOff ? "call-btn is-off" : "call-btn"} onClick={toggleCamera} aria-label={cameraOff ? "Turn camera on" : "Turn camera off"}>
        {cameraOff ? <VideoOff size={24} /> : <Video size={24} />}
      </button>}
      <button type="button" className="call-btn call-end" onClick={() => void hangup()} aria-label="End call">
        <PhoneOff size={28} />
      </button>
      {isVideo && <button type="button" className="call-btn" onClick={() => void flipCamera()} aria-label="Switch camera">
        <RefreshCw size={24} />
      </button>}
    </div>
  </main>;
}
