import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Room, RoomEvent, Track } from "livekit-client";
import { supabase } from "../../../core/lib/supabase";
import { ArrowLeft, Camera, Check, Eye, Gamepad2, Gift, GraduationCap, ImagePlus, LockKeyhole, MessageCircle, Music2, Pencil, Play, Plus, Settings, Globe, Video, X, Share2 } from "lucide-react";
import "./live-studio.css";
import "./live-go.css";
import { publishPost } from "../../social/data/social-service";
import { LiveAttendeeRing } from "./LiveAttendeeRing";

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
  const [showSetup, setShowSetup] = useState(false);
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
    void supabase.from("strimmer_live_sessions").select("id,title,replay_path,replay_status")
      .eq("host_id", user.id).eq("status", "ended").eq("replay_status", "ready")
      .not("replay_path", "is", null).order("ended_at", { ascending: false }).limit(1).maybeSingle()
      .then(async ({ data }) => {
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
    void supabase.from("strimmer_live_sessions").select("*").eq("host_id", user.id).eq("status", "scheduled")
      .gt("scheduled_at", new Date().toISOString()).order("scheduled_at", { ascending: true }).limit(1).maybeSingle()
      .then(({ data }) => { if (active) { setScheduledSession(data ?? null); if (data?.scheduled_at) { const local = new Date(new Date(data.scheduled_at).getTime() - new Date(data.scheduled_at).getTimezoneOffset() * 60000).toISOString().slice(0,16); setScheduleAt(local); setTitle(data.title || ""); setEventDescription(data.event_description || ""); } } });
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
    const { error: updateError } = await supabase.from("strimmer_live_sessions").update({ replay_path: path, replay_status: "ready", replay_mime_type: contentType, replay_size_bytes: file.size, replay_duration_seconds: duration }).eq("id", sessionId).eq("host_id", user!.id);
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
      const { error: updateError } = await supabase.from("strimmer_live_sessions").update({ replay_status: "published", replay_post_id: post.id }).eq("id", replaySessionId).eq("host_id", user.id);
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
        const result = await supabase.from("strimmer_live_sessions").update(eventFields).eq("id", scheduledSession.id).eq("host_id", user.id).eq("status", "scheduled").select("*").single();
        data = result.data; error = result.error;
      } else {
        const roomName = "strimmer-" + user.id.slice(0, 12) + "-" + crypto.randomUUID().slice(0, 8);
        const result = await supabase.from("strimmer_live_sessions").insert({ ...eventFields, host_id: user.id, room_name: roomName, status: "scheduled" }).select("*").single();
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
        const { data: session, error: sessionError } = await supabase.from("strimmer_live_sessions").insert({ host_id: user.id, room_name: roomName, title, category, audience, allow_gifts: allowGifts, allow_comments: allowComments, save_replay: true }).select("id").single();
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
        const { error: activateError } = await supabase.from("strimmer_live_sessions")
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
      if (createdSessionId && (!wasScheduledEvent || scheduledEventActivated)) await supabase.from("strimmer_live_sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", createdSessionId);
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

  return <main className="live-studio-page gl-page">
    <header className="gl-top">
      <button className="gl-icon" onClick={onBack} aria-label="Close live studio"><ArrowLeft size={20} /></button>
      <div className="gl-brand"><span className="gl-brand-mark">S</span><span>Go Live</span></div>
      <button className="gl-icon" onClick={() => setShowSetup(value => !value)} aria-expanded={showSetup} aria-controls="gl-setup" aria-label="Stream settings"><Settings size={20} /></button>
    </header>

    <section className="gl-stage">
      <video ref={videoRef} className={cameraOn ? "live-camera-preview is-on" : "live-camera-preview"} autoPlay muted playsInline />
      {!cameraOn && <div className="gl-placeholder">
        <Video size={44} aria-hidden="true" />
        <strong>Camera is off</strong>
        <span>Turn on your camera to preview your stream</span>
        <button className="gl-pill" type="button" onClick={() => void toggleCamera()}>Turn on camera</button>
      </div>}
      {broadcasting && <span className="gl-live-badge"><i aria-hidden="true" />LIVE</span>}
      <span className="gl-viewers"><Eye size={15} aria-hidden="true" /> {viewerCount}</span>
      {broadcasting && activeRoom && <LiveAttendeeRing room={activeRoom} hostUserId={user?.id ?? ""} />}
      {liveReaction && <div className="live-reaction-burst" key={liveReactionCount}>{liveReaction}</div>}
      {cameraOn && <button className="gl-flip" type="button" onClick={() => void toggleCamera()} aria-label="Turn camera off"><Video size={18} aria-hidden="true" /></button>}
    </section>

    <section className="gl-title-row">
      {editingTitle
        ? <textarea className="gl-title-input" value={title} onChange={event => setTitle(event.target.value)} maxLength={120} autoFocus aria-label="Live title" />
        : <p className="gl-title">{title || "Add a title for your live"}</p>}
      <button className="gl-icon" type="button" aria-label={editingTitle ? "Save title" : "Edit live title"} onClick={() => setEditingTitle(value => !value)}>
        {editingTitle ? <Check size={18} /> : <Pencil size={18} />}
      </button>
    </section>

    <section className="gl-meta" aria-label="Live settings summary">
      <span className="gl-chip">{category}</span>
      <span className="gl-chip">{audience === "public" ? "Public" : "Followers only"}</span>
      {allowGifts && <span className="gl-chip">Gifts on</span>}
      {allowComments && <span className="gl-chip">Comments on</span>}
    </section>

    <button className="gl-go" type="button" onClick={() => void startLive()} disabled={connecting}>
      {connecting ? "Connecting…" : broadcasting ? "End live" : "Go live"}
    </button>

    {showSetup && <section id="gl-setup" className="gl-setup">
      <div className="gl-group">
        <h2>Category</h2>
        <div className="gl-chip-row">
          {categories.map(({ name, icon: Icon }) => <button key={name} type="button" className={category === name ? "gl-choice is-selected" : "gl-choice"} onClick={() => setCategory(name)}><Icon size={16} aria-hidden="true" /> {name}</button>)}
        </div>
      </div>
      <div className="gl-group">
        <h2>Who can watch</h2>
        <div className="gl-seg">
          <button type="button" className={audience === "public" ? "gl-choice is-selected" : "gl-choice"} onClick={() => setAudience("public")}><Globe size={16} aria-hidden="true" /> Public</button>
          <button type="button" className={audience === "followers" ? "gl-choice is-selected" : "gl-choice"} onClick={() => setAudience("followers")}><LockKeyhole size={16} aria-hidden="true" /> Followers</button>
        </div>
      </div>
    <section className="live-form-section live-schedule-section">
      <div className="live-schedule-heading"><div><h2>Schedule your broadcast</h2><p>Publish an event page now, then share one link everywhere.</p></div><span className="live-schedule-icon">◷</span></div>
      <label className="live-schedule-field">Date and start time
        <input type="datetime-local" value={scheduleAt} min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000 + 60000).toISOString().slice(0,16)} onChange={event => setScheduleAt(event.target.value)} />
      </label>
      <label className="live-schedule-field">What should viewers expect?
        <textarea value={eventDescription} maxLength={1000} rows={3} onChange={event => setEventDescription(event.target.value)} placeholder="Tell people what you will discuss, perform or teach…" />
      </label>
      <button type="button" className="live-schedule-button" disabled={scheduleBusy || !scheduleAt} onClick={() => void scheduleLive()}>{scheduleBusy ? "Creating event…" : "Schedule live & create share link"}</button>
      {scheduledSession && <div className="live-scheduled-event-card"><div><span className="live-scheduled-kicker">UPCOMING LIVE</span><strong>{scheduledSession.title}</strong><small>{new Date(scheduledSession.scheduled_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</small></div><button type="button" onClick={() => void shareEventLink(scheduledSession.id, scheduledSession.title)}><Share2 size={16}/> Share invite</button></div>}
    </section>
    <section className="live-form-section">
      <h2>Features</h2>
      <div className="live-feature-list">
        <label><Gift/><span>Allow Gifts</span><input type="checkbox" checked={allowGifts} onChange={e => setAllowGifts(e.target.checked)}/><i/></label>
        <label><MessageCircle/><span>Allow Comments</span><input type="checkbox" checked={allowComments} onChange={e => setAllowComments(e.target.checked)}/><i/></label>
        <label className="live-replay-always"><Video/><span>Record replay automatically</span><strong>ALWAYS ON</strong></label>
      </div>
    </section>

    <div className="live-asset-actions">
      <button onClick={() => setEditingTitle(true)}>Add Title <Plus/></button>
      <button onClick={() => coverInput.current?.click()}><ImagePlus/> {cover ? "Cover added" : "Add Cover"}</button>
      <button onClick={() => musicInput.current?.click()}><Music2/> {music ? "Music added" : "Add Music"}</button>
      <input ref={coverInput} type="file" accept="image/*" hidden onChange={e => setCover(e.target.files?.[0] ?? null)}/>
      <input ref={musicInput} type="file" accept="audio/*" hidden onChange={e => setMusic(e.target.files?.[0] ?? null)}/>
    </div>

    </section>}

    {(cameraError || providerNotice) && <div className="live-notice" role="alert"><span>{cameraError || providerNotice}</span><button onClick={() => {setCameraError("");setProviderNotice("");}} aria-label="Dismiss"><X/></button></div>}
    {replayStatus === "recording" && <div className="live-replay-status"><span className="live-replay-dot"/> Recording this live automatically. Your replay will be saved privately when you end the broadcast.</div>}
    {replayStatus === "saving" && <div className="live-replay-status">Saving your live replay securely…</div>}
    {replaySessionId && (replayStatus === "ready" || replayStatus === "published" || replayStatus === "failed") && <section className="live-replay-panel"><div><p className="eyebrow">YOUR LIVE REPLAY</p><h2>{replayStatus === "published" ? "Replay published" : replayStatus === "ready" ? "Replay saved privately" : "Replay needs attention"}</h2><p>{replayStatus === "published" ? "Your broadcast replay is now on your Strimmer feed." : replayStatus === "ready" ? "Only you can access this replay until you choose to publish it." : replayError || "The replay was not saved."}</p></div>{replayPreviewUrl && <video className="live-replay-preview" src={replayPreviewUrl} controls playsInline/>}{replayStatus === "ready" && <button className="live-share-link" onClick={() => void publishReplay()} disabled={publishingReplay}>{publishingReplay ? "Publishing replay…" : "Post replay to my feed"}</button>}{replayError && replayStatus !== "failed" && <p className="live-replay-error">{replayError}</p>}</section>}

    {broadcasting && liveSessionId && <div className="live-share-actions"><p>Bring your audience in. Share your live room through WhatsApp, Facebook, Telegram, X, Instagram and any app on your device.</p><button className="live-share-link" onClick={() => void shareEventLink(liveSessionId, title)}><Share2 size={18}/> Share live stream</button></div>}

    <section className="live-ready-row"><div className="live-gift-summary"><Gift/><HeartIcon/> <strong>+{giftCount} Gifts</strong><small>{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(giftTotal)} earned</small></div><div className="live-chat-preview"><MessageCircle/><span>{user?.user_metadata?.display_name || user?.email?.split("@")[0] || "Your account"} is ready to go live…</span></div></section>

  </main>;
}

function HeartIcon() { return <span className="live-heart">♥</span>; }
