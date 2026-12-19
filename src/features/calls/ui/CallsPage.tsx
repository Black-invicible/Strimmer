import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { ArrowLeft, Mic, MicOff, PhoneOff, Video, VideoOff, Volume2 } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import { getCall, getCallSignals, sendCallSignal, updateCall, type CallSession, type CallSignal } from "../data/calls-service";
import "./calls.css";

export function CallsPage({ user, onBack }: { user: User; onBack: () => void }) {
  const { callId = "" } = useParams();
  const navigate = useNavigate();
  const [call, setCall] = useState<CallSession | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Preparing your call…");
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [remoteReady, setRemoteReady] = useState(false);
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const remoteAudio = useRef<HTMLAudioElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const processed = useRef(new Set<string>());
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const finished = useRef(false);

  useEffect(() => {
    let alive = true;
    let signalChannel: ReturnType<typeof supabase.channel> | null = null;
    let callChannel: ReturnType<typeof supabase.channel> | null = null;
    let isCaller = false;
    let otherId = "";
    let startedOffer = false;
    let processing = Promise.resolve();

    const run = async () => {
      try {
        const session = await getCall(callId);
        if (!alive) return;
        if (session.caller_id !== user.id && session.callee_id !== user.id) throw new Error("You are not a participant in this call.");
        if (session.status === "declined" || session.status === "ended" || session.status === "missed" || session.status === "cancelled") throw new Error("This call has already ended.");
        setCall(session);
        isCaller = session.caller_id === user.id;
        otherId = isCaller ? session.callee_id : session.caller_id;
        setStatus(isCaller ? "Calling your Strimmer contact…" : "Joining call…");
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser does not support camera and microphone access. Open Strimmer over HTTPS on a supported browser.");
        const local = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: session.call_type === "video" ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } : false
        });
        if (!alive) { local.getTracks().forEach(track => track.stop()); return; }
        localRef.current = local;
        if (localVideo.current && session.call_type === "video") localVideo.current.srcObject = local;
        const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
        pcRef.current = pc;
        const remote = new MediaStream();
        if (remoteVideo.current) remoteVideo.current.srcObject = remote;
        if (remoteAudio.current) remoteAudio.current.srcObject = remote;
        pc.ontrack = (event) => {
          const stream = event.streams[0];
          if (stream) {
            stream.getTracks().forEach(track => { if (!remote.getTracks().some(item => item.id === track.id)) remote.addTrack(track); });
          } else remote.addTrack(event.track);
          setRemoteReady(true);
          if (remoteVideo.current) remoteVideo.current.srcObject = remote;
          if (remoteAudio.current) {
            remoteAudio.current.srcObject = remote;
            void remoteAudio.current.play().catch(() => setError("Your browser blocked call audio. Tap the call screen once to allow sound."));
          }
          if (remoteVideo.current) void remoteVideo.current.play().catch(() => setError("Your browser could not start the other person's video."));
        };
        local.getTracks().forEach(track => pc.addTrack(track, local));
        pc.onicecandidate = (event) => {
          if (event.candidate && alive) void sendCallSignal(session.id, user.id, otherId, "ice-candidate", event.candidate.toJSON()).catch(() => setError("Network setup signal could not be sent."));
        };
        pc.onconnectionstatechange = () => {
          if (!alive) return;
          if (pc.connectionState === "connected") setStatus("Connected — media link established");
          else if (pc.connectionState === "connecting") setStatus("Connecting audio and video…");
          else if (pc.connectionState === "failed") setStatus("Media connection failed. This network may require a TURN relay.");
          else if (pc.connectionState === "disconnected") setStatus("Media connection interrupted…");
        };
        pc.oniceconnectionstatechange = () => {
          if (!alive) return;
          if (pc.iceConnectionState === "checking") setStatus("Checking network route…");
          else if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") setStatus("Network route found — starting media…");
          else if (pc.iceConnectionState === "failed") setStatus("Could not connect the two devices. A TURN relay is likely required on this network.");
          else if (pc.iceConnectionState === "disconnected") setStatus("Network route interrupted — reconnecting…");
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

        signalChannel = supabase.channel("strimmer-call-signals-" + session.id)
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "strimmer_call_signals", filter: "call_id=eq." + session.id }, (payload) => {
            const signal = payload.new as CallSignal;
            processing = processing.then(() => handleSignal(signal)).catch((cause) => setError(cause instanceof Error ? cause.message : "Call signaling failed."));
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
        setError(cause instanceof Error ? cause.message : "The call could not be started.");
      }
    };
    void run();
    return () => {
      alive = false;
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
  if (error && !call) return <main className="calls-page"><section className="calls-panel"><button className="calls-control" onClick={onBack} aria-label="Back"><ArrowLeft /></button><p className="calls-error">{error}</p></section></main>;
  return <main className="calls-page"><section className="calls-panel">
    <header className="calls-top"><span className="calls-brand">STRIMMER CALLS</span><span className="calls-status">{status}</span></header>
    <div className="calls-video-stage">
      {call?.call_type === "video" ? <><video ref={remoteVideo} className="calls-remote" autoPlay playsInline muted /><video ref={localVideo} className="calls-local" autoPlay playsInline muted /></> : <div className="calls-avatar"><Volume2 size={52} /><p style={{fontSize:16}}>Voice call</p></div>}
      <audio ref={remoteAudio} autoPlay playsInline />
      {!remoteReady && <p className="calls-empty">Waiting for the other person to connect…</p>}
    </div>
    {error && <p className="calls-error" role="alert">{error}</p>}
    <div className="calls-controls">
      <button type="button" className={muted ? "calls-control is-off" : "calls-control"} onClick={toggleMute} aria-label={muted ? "Unmute microphone" : "Mute microphone"}>{muted ? <MicOff /> : <Mic />}</button>
      {call?.call_type === "video" && <button type="button" className={cameraOff ? "calls-control is-off" : "calls-control"} onClick={toggleCamera} aria-label={cameraOff ? "Turn camera on" : "Turn camera off"}>{cameraOff ? <VideoOff /> : <Video />}</button>}
      <button type="button" className="calls-control is-end" onClick={() => void hangup()} aria-label="End call"><PhoneOff /></button>
    </div>
    <p className="calls-status" style={{textAlign:"center",marginTop:16}}>Calls use your device microphone and camera. Keep this page open while connected.</p>
  </section></main>;
}
