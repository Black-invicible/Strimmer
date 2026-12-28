import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Room, RoomEvent, Track } from "livekit-client";
import { supabase } from "../../../core/lib/supabase";
import { Check, Eye, Gamepad2, Gift, GraduationCap, ImagePlus, LockKeyhole, MessageCircle, Music2, Pencil, Globe, Video, VideoOff, X, Share2, Radio, Square, CalendarClock, CalendarCheck, SlidersHorizontal, Film, Send, Wallet, Info, Clock, Mic, MicOff, MonitorUp, MessageSquare, ChevronDown } from "lucide-react";
import "./live-studio.css";
import "./live-go.css";
import "../../../shared/ui/gold-black.css";
import { publishPost } from "../../social/data/social-service";
import { LiveAttendeeRing } from "./LiveAttendeeRing";
import { LiveHostTools } from "./LiveHostTools";

type Props = { user: User | null; onBack: () => void; onSignIn: () => void };
type Category = "Music" | "Just Chatting" | "Gaming" | "Education";

export function LiveStudioPage({ user, onBack, onSignIn }: Props) {
  const [category, setCategory] = useState<Category>("Music");
  const [audience, setAudience] = useState<"public" | "followers">("public");
  const [allowGifts, setAllowGifts] = useState(true);
  const [allowComments, setAllowComments] = useState(true);
  const [replayStatus, setReplayStatus] = useState<"idle" | "recording" | "saving" | "ready" | "failed" | "published">("idle");
  const [replayPath, setReplayPath] = useState<string | null>(null);
  const [replaySessionId, setReplaySessionId] = useState<string | null>(null);
  const [replayPreviewUrl, setReplayPreviewUrl] = useState<string | null>(null);
  const [replayError, setReplayError] = useState("");
  const [publishingReplay, setPublishingReplay] = useState(false);
  const [title, setTitle] = useState("Dream bigger. Create more. Strimmer is here for you!");
  const [scheduleAt, setScheduleAt] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [scheduledSession, setScheduledSession] = useState<any>(null);
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [cover, setCover] = useState<File | null>(null);
  const [music, setMusic] = useState<File | null>(null);
  const [cameraError, setCameraError] = useState("");
  const [providerNotice, setProviderNotice] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const [broadcasting, setBroadcasting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [viewerCount, setViewerCount] = useState(0);
  const [activeRoom, setActiveRoom] = useState<Room | null>(null);
  const [liveSessionId, setLiveSessionId] = useState<string | null>(null);
  const [giftCount, setGiftCount] = useState(0);
  const [giftTotal, setGiftTotal] = useState(0);
  const [liveReaction, setLiveReaction] = useState("");
  const [liveReactionCount, setLiveReactionCount] = useState(0);
  const [liveComments, setLiveComments] = useState<Array<{id:string;user_id:string;body:string;created_at:string}>>([]);
  const [liveMessage, setLiveMessage] = useState("");
  const [showLiveChat, setShowLiveChat] = useState(false);
  const [sendingLiveMessage, setSendingLiveMessage] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const liveChatRef = useRef<HTMLDivElement>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const roomRef = useRef<Room | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const musicInput = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const replayChunksRef = useRef<Blob[]>([]);
  const replayStartedAtRef = useRef(0);
  const endingRef = useRef(false);

  useEffect(() => () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    void roomRef.current?.disconnect();
    streamRef.current?.getTracks().forEach(track => track.stop());
  }, []);
  useEffect(() => () => { if (replayPreviewUrl) URL.revokeObjectURL(replayPreviewUrl); }, [replayPreviewUrl]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void (supabase as any).from("strimmer_live_sessions").select("id,title,replay_path,replay_status")
      .eq("host_id", user.id).eq("status", "ended").eq("replay_status", "ready")
      .not("replay_path", "is", null).order("ended_at", { ascending: false }).limit(1).maybeSingle()
      .then(async ({ data }: { data: any }) => {
        if (!active || !data?.replay_path) return;
        setReplaySessionId(data.id);
        setReplayPath(data.replay_path);
        setReplayStatus("ready");
        if (data.title) setTitle(data.title);
        const { data: blob } = await supabase.storage.from("strimmer-live-replays").download(data.replay_path);
        if (active && blob) setReplayPreviewUrl(URL.createObjectURL(blob));
      });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    if (!user) { setScheduledSession(null); return; }
    let active = true;
    void (supabase as any).from("strimmer_live_sessions").select("*").eq("host_id", user.id).eq("status", "scheduled")
      .gt("scheduled_at", new Date().toISOString()).order("scheduled_at", { ascending: true }).limit(1).maybeSingle()
      .then(({ data }: { data: any }) => { if (active) { setScheduledSession(data ?? null); if (data?.scheduled_at) { const local = new Date(new Date(data.scheduled_at).getTime() - new Date(data.scheduled_at).getTimezoneOffset() * 60000).toISOString().slice(0,16); setScheduleAt(local); setTitle(data.title || ""); setEventDescription(data.event_description || ""); } } });
    return () => { active = false; };
  }, [user?.id]);
  useEffect(() => {
    if (!liveSessionId || !user) { setGiftCount(0); setGiftTotal(0); return; }
    let active = true;
    const refreshGifts = async () => {
      const { data } = await supabase.from("stream_gifts").select("creator_net,currency").eq("live_session_id", liveSessionId).eq("payment_status", "paid");
      if (!active) return;
      const gifts = data ?? [];
      setGiftCount(gifts.length);
      setGiftTotal(gifts.filter(gift => gift.currency === "NGN").reduce((sum, gift) => sum + Number(gift.creator_net || 0), 0));
    };
    void refreshGifts();
    const channel = supabase.channel("live-gifts-" + liveSessionId).on("postgres_changes", { event: "*", schema: "public", table: "stream_gifts", filter: "live_session_id=eq." + liveSessionId }, () => { void refreshGifts(); }).subscribe();
    return () => { active = false; void supabase.removeChannel(channel); };
  }, [liveSessionId, user]);

  useEffect(() => { if (!liveReaction) return; const timer = window.setTimeout(() => setLiveReaction(""), 1400); return () => window.clearTimeout(timer); }, [liveReaction]);

  useEffect(() => {
    if (!liveSessionId || !broadcasting) { setLiveComments([]); return; }
    let active = true;
    void (supabase as any).from("strimmer_live_comments").select("id,user_id,body,created_at").eq("session_id", liveSessionId).order("created_at", { ascending: true }).limit(100)
      .then(({ data, error }: { data: any; error: any }) => { if (active && !error) setLiveComments(data ?? []); });
    const channel = supabase.channel("live-host-chat-" + liveSessionId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "strimmer_live_comments", filter: "session_id=eq." + liveSessionId }, payload => {
        const comment = payload.new as {id:string;user_id:string;body:string;created_at:string};
        setLiveComments(previous => previous.some(item => item.id === comment.id) ? previous : [...previous, comment].slice(-100));
      }).subscribe();
    return () => { active = false; void supabase.removeChannel(channel); };
  }, [liveSessionId, broadcasting]);
  useEffect(() => { liveChatRef.current?.scrollTo({ top: liveChatRef.current.scrollHeight, behavior: "smooth" }); }, [liveComments]);

  async function sendLiveMessage() {
    const body = liveMessage.trim();
    if (!user) { onSignIn(); return; }
    if (!liveSessionId) {
      setCameraError("Your live room is still connecting. Please wait a moment and try again.");
      return;
    }
    if (!body || sendingLiveMessage) return;
    if (!allowComments) {
      setCameraError("Live chat is turned off for this broadcast.");
      return;
    }
    setSendingLiveMessage(true);
    setCameraError("");
    try {
      const { error } = await (supabase as any)
        .from("strimmer_live_comments")
        .insert({ session_id: liveSessionId, user_id: user.id, body });
      if (error) {
        setCameraError("Your message was not sent: " + error.message);
        return;
      }
      setLiveMessage("");
      setShowLiveChat(true);
    } catch (error) {
      setCameraError("Live chat could not reach Strimmer. Your message is still here; please try again. " + (error instanceof Error ? error.message : ""));
    } finally {
      setSendingLiveMessage(false);
    }
  }

  async function toggleLiveMicrophone() {
    const room = roomRef.current;
    if (!room || room.state !== "connected") return;
    try { await room.localParticipant.setMicrophoneEnabled(micMuted); setMicMuted(!micMuted); }
    catch (error) { setCameraError(error instanceof Error ? error.message : "Could not change microphone state."); }
  }

  async function toggleScreenShare() {
    const room = roomRef.current;
    if (!room || room.state !== "connected") return;
    try { await room.localParticipant.setScreenShareEnabled(!screenSharing); setScreenSharing(!screenSharing); }
    catch (error) { setCameraError(error instanceof Error ? error.message : "Screen sharing is unavailable on this device or browser."); }
  }

  async function toggleCamera() {
    if (cameraOn) {
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setCameraOn(false);
      return;
    }
    setCameraError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: true });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraOn(true);
    } catch (error) {
      setCameraError(error instanceof Error ? error.message : "Camera or microphone permission was denied.");
    }
  }

  function beginReplayRecording(room: Room) {
    if (typeof MediaRecorder === "undefined") throw new Error("This browser cannot record live replays. Update your browser before starting a live broadcast.");
    const camera = room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack?.mediaStreamTrack;
    const microphone = room.localParticipant.getTrackPublication(Track.Source.Microphone)?.audioTrack?.mediaStreamTrack;
    if (!camera) throw new Error("Strimmer could not access the live camera track for replay recording.");
    const mediaStream = new MediaStream([camera, ...(microphone ? [microphone] : [])]);
    const supported = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find(type => MediaRecorder.isTypeSupported(type));
    const recorder = supported ? new MediaRecorder(mediaStream, { mimeType: supported }) : new MediaRecorder(mediaStream);
    replayChunksRef.current = [];
    replayStartedAtRef.current = Date.now();
    recorder.ondataavailable = event => { if (event.data.size > 0) replayChunksRef.current.push(event.data); };
    recorder.onerror = () => setReplayError("Replay recording encountered a browser error. The live broadcast can still continue.");
    recorder.start(1000);
    recorderRef.current = recorder;
    setReplayError("");
    setReplayStatus("recording");
  }

  async function finishReplayRecording(sessionId: string): Promise<boolean> {
    const recorder = recorderRef.current;
    if (!recorder) return replayStatus === "ready" || replayStatus === "published";
    if (recorder.state !== "inactive") {
      await new Promise<void>((resolve, reject) => {
        recorder.addEventListener("stop", () => resolve(), { once: true });
        recorder.addEventListener("error", () => reject(new Error("The browser could not finish recording this live replay.")), { once: true });
        recorder.stop();
      });
    }
    recorderRef.current = null;
    const mimeType = recorder.mimeType || replayChunksRef.current[0]?.type || "video/webm";
    const blob = new Blob(replayChunksRef.current, { type: mimeType });
    replayChunksRef.current = [];
    if (!blob.size) throw new Error("The live replay is empty, so it could not be saved.");
    const extension = mimeType.includes("mp4") ? "mp4" : "webm";
    const contentType = mimeType.toLowerCase().includes("mp4") ? "video/mp4" : "video/webm";
    const file = new File([blob], `strimmer-live-${sessionId}.${extension}`, { type: contentType });
    const path = `${user!.id}/${sessionId}.${extension}`;
    const duration = Math.max(1, Math.round((Date.now() - replayStartedAtRef.current) / 1000));
    setReplayStatus("saving");
    const { error: uploadError } = await supabase.storage.from("strimmer-live-replays").upload(path, file, { contentType, upsert: true });
    if (uploadError) throw new Error("Live ended, but the private replay could not be uploaded: " + uploadError.message);
    const { error: updateError } = await (supabase as any).from("strimmer_live_sessions").update({ replay_path: path, replay_status: "ready", replay_mime_type: contentType, replay_size_bytes: file.size, replay_duration_seconds: duration }).eq("id", sessionId).eq("host_id", user!.id);
    if (updateError) throw new Error("The replay uploaded, but Strimmer could not save its replay record: " + updateError.message);
    setReplayPath(path);
    setReplayPreviewUrl(URL.createObjectURL(blob));
    setReplaySessionId(sessionId);
    setReplayStatus("ready");
    return true;
  }

  async function endLive() {
    if (!user || !liveSessionId || endingRef.current) return;
    endingRef.current = true;
    setConnecting(true);
    setReplayError("");
    let replaySaved = false;
    let replayFailure = "";
    try {
      try { replaySaved = await finishReplayRecording(liveSessionId); }
      catch (error) { replayFailure = error instanceof Error ? error.message : "The replay could not be saved."; setReplayStatus("failed"); setReplayError(replayFailure); }
      const { data, error } = await supabase.functions.invoke("strimmer-live-control", { body: { action: "end", session_id: liveSessionId } });
      if (error) throw error;
      if (data?.error || !data?.ended) throw new Error(data?.error || "Strimmer could not confirm that your live broadcast ended.");
      await roomRef.current?.disconnect();
      roomRef.current = null;
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setReplaySessionId(liveSessionId);
      setLiveSessionId(null);
      setActiveRoom(null);
      setBroadcasting(false);
      setCameraOn(false);
      setViewerCount(0);
      setProviderNotice(replaySaved ? "Your live ended. The replay is saved privately; you can post it to your feed whenever you're ready." : "Your live broadcast has ended. " + (replayFailure || "The replay could not be saved."));
    } catch (error) {
      setCameraError(error instanceof Error ? error.message : "Could not end your live broadcast. Please try again.");
    } finally {
      endingRef.current = false;
      setConnecting(false);
    }
  }

  async function publishReplay() {
    if (!user || !replayPath || !replaySessionId || publishingReplay) return;
    setPublishingReplay(true);
    setReplayError("");
    try {
      const { data: blob, error } = await supabase.storage.from("strimmer-live-replays").download(replayPath);
      if (error || !blob) throw new Error(error?.message || "Could not load your saved live replay.");
      const mimeType = blob.type || "video/webm";
      const file = new File([blob], `strimmer-live-replay-${replaySessionId}.${mimeType.includes("mp4") ? "mp4" : "webm"}`, { type: mimeType });
      const post = await publishPost(user.id, `Live replay: ${title.trim() || "My Strimmer Live broadcast"}`, file);
      const { error: updateError } = await (supabase as any).from("strimmer_live_sessions").update({ replay_status: "published", replay_post_id: post.id }).eq("id", replaySessionId).eq("host_id", user.id);
      if (updateError) throw new Error("Your replay was posted, but its live replay status could not be updated: " + updateError.message);
      setReplayStatus("published");
      setProviderNotice("Your live replay has been published to your Strimmer feed.");
    } catch (error) {
      setReplayError(error instanceof Error ? error.message : "Could not publish your live replay.");
    } finally {
      setPublishingReplay(false);
    }
  }

  async function shareEventLink(sessionId: string, eventTitle: string) {
    if (liveSessionId === sessionId && user) void (supabase as any).from("strimmer_live_analytics_events").insert({ session_id: sessionId, actor_id: user.id, event_type: "share" });
    const url = window.location.origin + "/live/" + sessionId;
    const shareData = { title: eventTitle || "Strimmer Live", text: "Join me on Strimmer Live: " + (eventTitle || "Live event"), url };
    try {
      if (navigator.share) await navigator.share(shareData);
      else { await navigator.clipboard.writeText(url); setProviderNotice("Event link copied. Share it on WhatsApp, Facebook, Telegram, X or anywhere."); }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      try { await navigator.clipboard.writeText(url); setProviderNotice("Event link copied. Share it anywhere."); }
      catch { setProviderNotice("Copy this event link from your browser: " + url); }
    }
  }

  async function scheduleLive() {
    if (!user) { onSignIn(); return; }
    if (scheduleBusy) return;
    if (!title.trim()) { setCameraError("Add a clear title before scheduling your live event."); return; }
    const scheduledAt = new Date(scheduleAt);
    if (!scheduleAt || Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() < Date.now() + 60000) {
      setCameraError("Choose a future date and time at least one minute from now."); return;
    }
    setScheduleBusy(true); setCameraError(""); setProviderNotice("");
    try {
      const eventFields = { title: title.trim(), category, audience, allow_gifts: allowGifts, allow_comments: allowComments, save_replay: true, scheduled_at: scheduledAt.toISOString(), scheduled_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", event_description: eventDescription.trim().slice(0, 1000) };
      let data: any = null;
      let error: any = null;
      if (scheduledSession?.id) {
        const result = await (supabase as any).from("strimmer_live_sessions").update(eventFields).eq("id", scheduledSession.id).eq("host_id", user.id).eq("status", "scheduled").select("*").single();
        data = result.data; error = result.error;
      } else {
        const roomName = "strimmer-" + user.id.slice(0, 12) + "-" + crypto.randomUUID().slice(0, 8);
        const result = await (supabase as any).from("strimmer_live_sessions").insert({ ...eventFields, host_id: user.id, room_name: roomName, status: "scheduled" }).select("*").single();
        data = result.data; error = result.error;
      }
      if (error || !data) throw error || new Error("Strimmer could not create your scheduled live event.");
      setScheduledSession(data);
      setProviderNotice("Your live event is scheduled. Its public countdown link is ready to share.");
      await shareEventLink(data.id, data.title);
    } catch (error) {
      setCameraError(error instanceof Error ? error.message : "Could not schedule this live event.");
    } finally { setScheduleBusy(false); }
  }
  async function startLive() {
    if (!user) { onSignIn(); return; }
    if (broadcasting) { await endLive(); return; }
    setCameraError("");
    setProviderNotice("");
    setConnecting(true);
    let createdSessionId: string | null = null;
    const wasScheduledEvent = Boolean(scheduledSession?.id);
    let scheduledEventActivated = false;
    try {
      const roomName = scheduledSession?.room_name || `strimmer-${user.id.slice(0, 12)}-${Date.now().toString(36)}`;
      let sessionId: string;
      if (scheduledSession?.id) {
        sessionId = scheduledSession.id;
      } else {
        const { data: session, error: sessionError } = await (supabase as any).from("strimmer_live_sessions").insert({ host_id: user.id, room_name: roomName, title, category, audience, allow_gifts: allowGifts, allow_comments: allowComments, save_replay: true }).select("id").single();
        if (sessionError || !session) throw new Error(sessionError?.message || "Could not create your live session.");
        sessionId = session.id;
      }
      createdSessionId = sessionId;
      setLiveSessionId(sessionId);
      const { data, error } = await supabase.functions.invoke("strimmer-livekit-token", { body: { roomName, role: "host" } });
      if (error) throw new Error(error.message || "Could not request a live room token.");
      if (!data?.url || !data?.token) throw new Error(data?.error || "LiveKit credentials are missing. Check Supabase Edge Function secrets.");
      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;
      room.on(RoomEvent.ParticipantConnected, () => setViewerCount(Math.max(0, room.numParticipants - 1)));
      room.on(RoomEvent.ParticipantDisconnected, () => setViewerCount(Math.max(0, room.numParticipants - 1)));
      room.on(RoomEvent.Disconnected, () => { if (!endingRef.current) { setCameraError("Your connection to LiveKit was interrupted. Reconnect or end this broadcast to close the live session."); setBroadcasting(true); } setViewerCount(0); });
      room.on(RoomEvent.DataReceived, payload => { try { const packet = JSON.parse(new TextDecoder().decode(payload)); if (packet?.type === "reaction" && typeof packet.emoji === "string") { setLiveReaction(packet.emoji); setLiveReactionCount(count => count + 1); } } catch { /* Ignore non-reaction data packets. */ } });
      await room.connect(data.url, data.token);

      // Release the local preview stream before LiveKit opens the camera.
      // Keeping both streams alive can make Android/Chrome report
      // "Could not start video source" because the camera is already in use.
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setCameraOn(false);

      await room.localParticipant.enableCameraAndMicrophone();
      if (wasScheduledEvent && scheduledSession?.id) {
        const { error: activateError } = await (supabase as any).from("strimmer_live_sessions")
          .update({ status: "live", started_at: new Date().toISOString(), title: title.trim(), category, audience, allow_gifts: allowGifts, allow_comments: allowComments })
          .eq("id", scheduledSession.id).eq("host_id", user.id).eq("status", "scheduled");
        if (activateError) throw new Error(activateError.message || "Could not activate your scheduled event.");
        scheduledEventActivated = true;
        setScheduledSession(null);
      }
      const cameraTrack = room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack;
      if (cameraTrack && videoRef.current) {
        videoRef.current.srcObject = null;
        cameraTrack.attach(videoRef.current);
      }
      setCameraOn(true);
      beginReplayRecording(room);
      setReplaySessionId(sessionId);
      setReplayPath(null);
      setReplayPreviewUrl(null);
      setReplayStatus("recording");
      setReplayError("");
      setViewerCount(Math.max(0, room.numParticipants - 1));
      setBroadcasting(true);
      setActiveRoom(room);
      setProviderNotice("You're live on Strimmer. Your broadcast room is active.");
    } catch (error) {
      await roomRef.current?.disconnect();
      roomRef.current = null;
      if (createdSessionId && (!wasScheduledEvent || scheduledEventActivated)) await (supabase as any).from("strimmer_live_sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", createdSessionId);
      setLiveSessionId(null);
      setActiveRoom(null);
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setCameraOn(false);
      const message = error instanceof Error ? error.message : "Could not start your live broadcast.";
      setCameraError(/video source|camera|device in use|not readable/i.test(message)
        ? "Strimmer could not open your camera. Close other apps using the camera, allow camera and microphone access for this site, then try Go Live again."
        : message);
    } finally {
      setConnecting(false);
    }
  }

  const categories: { name: Category; icon: typeof Music2 }[] = [
    { name: "Music", icon: Music2 }, { name: "Just Chatting", icon: MessageCircle },
    { name: "Gaming", icon: Gamepad2 }, { name: "Education", icon: GraduationCap },
  ];

  const categoryIcon = categories.find(item => item.name === category)?.icon ?? Music2;
  const CategoryIcon = categoryIcon;
  const earned = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(giftTotal);
  const replayReady = Boolean(replaySessionId) && (replayStatus === "ready" || replayStatus === "published" || replayStatus === "failed");

  return <main className="live-studio-page gl-page gb-surface">
    <header className="gl-top">
      <div className="gl-brand"><span className="gl-brand-mark">S</span><span>Strimmer</span></div>
      <div className="gl-top-actions">
        <button className="gl-icon" type="button" onClick={() => setShowSetup(value => !value)} aria-expanded={showSetup} aria-controls="gl-setup" aria-label="Stream settings"><SlidersHorizontal size={20} aria-hidden="true" /></button>
        <button className="gl-icon" type="button" onClick={onBack} aria-label="Close"><X size={20} aria-hidden="true" /></button>
      </div>
    </header>

    <section className="gl-stage" aria-label="Camera preview">
      <video ref={videoRef} className={cameraOn ? "live-camera-preview is-on" : "live-camera-preview"} autoPlay muted playsInline />
      {!cameraOn && <div className="gl-placeholder">
        <button className="gl-pill" type="button" onClick={() => void toggleCamera()} aria-label="Turn on camera"><Video size={30} aria-hidden="true" /></button>
      </div>}
      {broadcasting && <span className="gl-live-badge"><i aria-hidden="true" />LIVE</span>}
      <span className="gl-viewers" aria-label={viewerCount + " viewers"}><Eye size={16} aria-hidden="true" />{viewerCount}</span>
      <span className="gl-cat-tag" aria-label={category}><CategoryIcon size={15} aria-hidden="true" /></span>
      {broadcasting && activeRoom && <LiveAttendeeRing room={activeRoom} hostUserId={user?.id ?? ""} />}
      {liveReaction && <div className="live-reaction-burst" key={liveReactionCount}>{liveReaction}</div>}
      {cameraOn && <button className="gl-flip" type="button" onClick={() => void toggleCamera()} aria-label="Turn camera off"><VideoOff size={18} aria-hidden="true" /></button>}
    </section>

    <section className="gl-info">
      <div className="gl-title-row">
        {editingTitle
          ? <textarea className="gl-title-input" value={title} onChange={event => setTitle(event.target.value)} maxLength={120} autoFocus aria-label="Live title" />
          : <p className="gl-title">{title || "Add a title"}</p>}
        <button className="gl-small" type="button" aria-label={editingTitle ? "Save title" : "Edit title"} onClick={() => setEditingTitle(value => !value)}>
          {editingTitle ? <Check size={18} aria-hidden="true" /> : <Pencil size={18} aria-hidden="true" />}
        </button>
      </div>
      <div className="gl-stats">
        <span title="Viewers"><Eye size={17} aria-hidden="true" />{viewerCount}</span>
        <span title="Gifts"><Gift size={17} aria-hidden="true" />{giftCount}</span>
        <span title="Earnings"><Wallet size={17} aria-hidden="true" />{earned}</span>
      </div>
    </section>

    <nav className="gl-bar" aria-label="Live controls">
      <button className="gl-btn" type="button" onClick={() => { if (broadcasting) void roomRef.current?.localParticipant.setCameraEnabled(!cameraOn).then(() => setCameraOn(!cameraOn)).catch(error => setCameraError(error instanceof Error ? error.message : "Could not change camera.")); else void toggleCamera(); }} aria-label={cameraOn ? "Turn camera off" : "Turn camera on"} aria-pressed={cameraOn}>
        {cameraOn ? <Video size={22} aria-hidden="true" /> : <VideoOff size={22} aria-hidden="true" />}
      </button>
      <button className={showLiveChat ? "gl-btn is-on" : "gl-btn"} type="button" onClick={() => setShowLiveChat(value => !value)} aria-label="Live chat" aria-expanded={showLiveChat} aria-controls="gl-live-chat"><MessageSquare size={22} aria-hidden="true" /><span className="gl-tool-count">{liveComments.length}</span></button>
      <button className={showSchedule ? "gl-btn is-on" : "gl-btn"} type="button" onClick={() => setShowSchedule(value => !value)} aria-label="Schedule" aria-expanded={showSchedule} aria-controls="gl-schedule">
        <CalendarClock size={22} aria-hidden="true" />
      </button>
      <button className={broadcasting ? "gl-go is-end" : "gl-go"} type="button" onClick={() => void startLive()} disabled={connecting} aria-label={broadcasting ? "End live" : "Go live"}>
        {broadcasting ? <Square size={24} fill="currentColor" aria-hidden="true" /> : <Radio size={30} aria-hidden="true" />}
      </button>
      <button className="gl-btn" type="button" onClick={() => void toggleLiveMicrophone()} disabled={!broadcasting} aria-label={micMuted ? "Unmute microphone" : "Mute microphone"} aria-pressed={micMuted}>{micMuted ? <MicOff size={22} aria-hidden="true" /> : <Mic size={22} aria-hidden="true" />}</button>
      <button className="gl-btn" type="button" onClick={() => void toggleScreenShare()} disabled={!broadcasting} aria-label={screenSharing ? "Stop screen sharing" : "Share screen"} aria-pressed={screenSharing}><MonitorUp size={22} aria-hidden="true" /></button>
      <button className="gl-btn" type="button" onClick={() => { if (broadcasting && liveSessionId) void shareEventLink(liveSessionId, title); }} disabled={!broadcasting || !liveSessionId} aria-label="Share live">
        <Share2 size={22} aria-hidden="true" />
      </button>
      <button className={showSetup ? "gl-btn is-on" : "gl-btn"} type="button" onClick={() => setShowSetup(value => !value)} aria-label="Setup" aria-expanded={showSetup} aria-controls="gl-setup">
        <SlidersHorizontal size={22} aria-hidden="true" />
      </button>
    </nav>

    {showSetup && <section id="gl-setup" className="gl-sheet" aria-label="Stream setup">
      <div className="gl-row" role="group" aria-label="Category">
        {categories.map(({ name, icon: Icon }) => <button key={name} type="button" className={category === name ? "gl-chip-btn is-on" : "gl-chip-btn"} onClick={() => setCategory(name)} aria-label={name} aria-pressed={category === name} title={name}><Icon size={22} aria-hidden="true" /></button>)}
      </div>
      <div className="gl-row" role="group" aria-label="Who can watch">
        <button type="button" className={audience === "public" ? "gl-chip-btn is-on" : "gl-chip-btn"} onClick={() => setAudience("public")} aria-label="Public" aria-pressed={audience === "public"} title="Public"><Globe size={22} aria-hidden="true" /></button>
        <button type="button" className={audience === "followers" ? "gl-chip-btn is-on" : "gl-chip-btn"} onClick={() => setAudience("followers")} aria-label="Followers only" aria-pressed={audience === "followers"} title="Followers only"><LockKeyhole size={22} aria-hidden="true" /></button>
      </div>
      <div className="gl-row" role="group" aria-label="Features">
        <button type="button" className={allowGifts ? "gl-chip-btn is-on" : "gl-chip-btn"} onClick={() => setAllowGifts(value => !value)} aria-label="Gifts" aria-pressed={allowGifts} title="Gifts"><Gift size={22} aria-hidden="true" /></button>
        <button type="button" className={allowComments ? "gl-chip-btn is-on" : "gl-chip-btn"} onClick={() => setAllowComments(value => !value)} aria-label="Comments" aria-pressed={allowComments} title="Comments"><MessageCircle size={22} aria-hidden="true" /></button>
        <span className="gl-chip-btn is-on is-locked" role="img" aria-label="Replay always on" title="Replay always on"><Film size={22} aria-hidden="true" /></span>
      </div>
      <div className="gl-row" role="group" aria-label="Media">
        <label className={cover ? "gl-chip-btn is-on" : "gl-chip-btn"} title="Cover image">
          <input type="file" accept="image/*" hidden onChange={event => setCover(event.target.files?.[0] ?? null)} aria-label="Cover image" />
          <ImagePlus size={22} aria-hidden="true" />{cover && <span className="gl-tick"><Check size={12} aria-hidden="true" /></span>}
        </label>
        <label className={music ? "gl-chip-btn is-on" : "gl-chip-btn"} title="Music">
          <input type="file" accept="audio/*" hidden onChange={event => setMusic(event.target.files?.[0] ?? null)} aria-label="Music" />
          <Music2 size={22} aria-hidden="true" />{music && <span className="gl-tick"><Check size={12} aria-hidden="true" /></span>}
        </label>
      </div>
    </section>}

    {showLiveChat && <section id="gl-live-chat" className="gl-live-chat" aria-label="Live chat"><header><strong><MessageCircle size={18} aria-hidden="true" /> Live chat</strong><span>{liveComments.length} messages</span><button type="button" onClick={() => setShowLiveChat(false)} aria-label="Close chat"><ChevronDown size={18} /></button></header><div className="gl-live-chat-list" ref={liveChatRef} aria-live="polite">{liveComments.length === 0 ? <p className="gl-chat-empty">Your live chat will appear here when viewers join the conversation.</p> : liveComments.map(comment => <p key={comment.id}><strong>{comment.user_id === user?.id ? "You" : "Viewer"}</strong><span>{comment.body}</span></p>)}</div>{allowComments && <form className="gl-live-chat-compose" onSubmit={event => { event.preventDefault(); void sendLiveMessage(); }}><input value={liveMessage} onChange={event => setLiveMessage(event.target.value)} maxLength={500} placeholder="Reply to your viewers…" aria-label="Live chat message" /><button type="submit" disabled={!liveMessage.trim() || sendingLiveMessage} aria-label="Send message"><Send size={18} /></button></form>}{!allowComments && <p className="gl-chat-disabled">Comments are turned off for this broadcast.</p>}</section>}

    {broadcasting && liveSessionId && user && <LiveHostTools sessionId={liveSessionId} hostId={user.id} userId={user.id} comments={liveComments} viewerCount={viewerCount} />}

    {showSchedule && <section id="gl-schedule" className="gl-sheet" aria-label="Schedule">
      <input className="gl-field" type="datetime-local" aria-label="Start time" value={scheduleAt} min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000 + 60000).toISOString().slice(0, 16)} onChange={event => setScheduleAt(event.target.value)} />
      <textarea className="gl-field" rows={2} maxLength={1000} value={eventDescription} onChange={event => setEventDescription(event.target.value)} placeholder="About this live" aria-label="About this live" />
      <button type="button" className="gl-action" disabled={scheduleBusy || !scheduleAt} onClick={() => void scheduleLive()} aria-label="Schedule and share">
        <CalendarCheck size={20} aria-hidden="true" />{scheduleBusy ? "…" : "Schedule"}
      </button>
      {scheduledSession && <div className="gl-scheduled">
        <CalendarClock size={20} aria-hidden="true" />
        <div><strong>{scheduledSession.title}</strong><small>{new Date(scheduledSession.scheduled_at).toLocaleString()}</small></div>
        <button className="gl-small" type="button" aria-label="Share event" onClick={() => void shareEventLink(scheduledSession.id, scheduledSession.title)}><Share2 size={18} aria-hidden="true" /></button>
      </div>}
    </section>}

    {(cameraError || providerNotice) && <div className="gl-notice" role="alert">
      <Info size={20} aria-hidden="true" /><span>{cameraError || providerNotice}</span>
      <button className="gl-small" type="button" aria-label="Dismiss" onClick={() => { setCameraError(""); setProviderNotice(""); }}><X size={16} aria-hidden="true" /></button>
    </div>}

    {replayStatus === "recording" && <div className="gl-note" role="status"><i className="gl-dot" aria-hidden="true" /><Film size={16} aria-hidden="true" />Recording</div>}
    {replayStatus === "saving" && <div className="gl-note" role="status"><Clock size={16} aria-hidden="true" />Saving replay</div>}

    {replayReady && <section className="gl-replay" aria-label="Replay">
      <div className="gl-row" style={{ justifyContent: "space-between" }}>
        <strong>{replayStatus === "published" ? "Posted" : replayStatus === "ready" ? "Replay saved" : "Replay failed"}</strong>
        {replayStatus === "ready" && <button type="button" className="gl-action" onClick={() => void publishReplay()} disabled={publishingReplay} aria-label="Post replay to feed"><Send size={18} aria-hidden="true" />{publishingReplay ? "…" : "Post"}</button>}
      </div>
      {replayPreviewUrl && <video src={replayPreviewUrl} controls playsInline />}
      {replayError && <p style={{ margin: 0, color: "var(--gb-muted)" }}>{replayError}</p>}
    </section>}

    {broadcasting && <div className="gl-gifts"><span><Gift size={18} aria-hidden="true" />{giftCount}</span><span><Wallet size={18} aria-hidden="true" />{earned}</span></div>}
  </main>;
}

function HeartIcon() { return <span className="live-heart">♥</span>; }
