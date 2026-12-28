import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Room, RoomEvent, Track } from "livekit-client";
import { supabase } from "../../../core/lib/supabase";
import { ArrowLeft, Check, Eye, Gamepad2, Gift, GraduationCap, ImagePlus, LockKeyhole, MessageCircle, Music2, Pencil, Globe, Video, VideoOff, X, Share2, Radio, Square, CalendarClock, CalendarCheck, SlidersHorizontal, Film, Send, Wallet, Info, Clock } from "lucide-react";
import "./live-studio.css";
import "./live-go.css";
import "../../../shared/ui/gold-black.css";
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
  const [showSchedule, setShowSchedule] = useState(false);
  const [hostComments, setHostComments] = useState<{ id: string; body: string; user_id: string; created_at: string; display_name?: string }[]>([]);
  const [hostMessage, setHostMessage] = useState("");
  const hostChatRef = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    if (!liveSessionId || !broadcasting) { setHostComments([]); return; }
    let active = true;
    const loadNames = async (rows: { id: string; body: string; user_id: string; created_at: string }[]) => {
      const ids = [...new Set(rows.map(r => r.user_id))];
      if (!ids.length) return rows;
      const { data: profiles } = await supabase.from("profiles").select("id,display_name,username").in("id", ids);
      const map = new Map((profiles ?? []).map((p: any) => [p.id, p.display_name || (p.username ? "@" + p.username : "Member")]));
      return rows.map(r => ({ ...r, display_name: map.get(r.user_id) || "Member" }));
    };
    void supabase.from("strimmer_live_comments").select("id,body,user_id,created_at").eq("session_id", liveSessionId).order("created_at", { ascending: true }).limit(100)
      .then(async ({ data }) => { if (!active) return; setHostComments(await loadNames(data ?? [])); });
    const channel = supabase.channel("host-live-comments-" + liveSessionId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "strimmer_live_comments", filter: "session_id=eq." + liveSessionId }, async (payload) => {
        if (!active) return;
        const row = payload.new as { id: string; body: string; user_id: string; created_at: string };
        const named = (await loadNames([row]))[0];
        setHostComments(prev => [...prev, named].slice(-100));
      }).subscribe();
    return () => { active = false; void supabase.removeChannel(channel); };
  }, [liveSessionId, broadcasting]);

  useEffect(() => { hostChatRef.current?.scrollTo({ top: hostChatRef.current.scrollHeight, behavior: "smooth" }); }, [hostComments]);

  async function sendHostComment() {
    if (!user || !liveSessionId) return;
    const body = hostMessage.trim();
    if (!body) return;
    setHostMessage("");
    const { error } = await supabase.from("strimmer_live_comments").insert({ session_id: liveSessionId, user_id: user.id, body });
    if (error) { setHostMessage(body); setCameraError(error.message); }
  }

  function hostReact(emoji: string) {
    setLiveReaction(emoji);
    setLiveReactionCount(c => c + 1);
    const room = roomRef.current;
    if (room?.state === "connected") {
      void room.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({ type: "reaction", emoji })), { reliable: false }).catch(() => {});
    }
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

  // PLACEHOLDER_REST_OF_FILE - will complete in next update
}
