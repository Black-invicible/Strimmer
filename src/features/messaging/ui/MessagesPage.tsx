import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { ArrowLeft, Search, RefreshCw, Send, MessageCircle, Phone, Video, Paperclip, Camera, Mic, Square, FileText, Copy, Pin, Trash2, MoreHorizontal, X, Reply, Link2, SearchCheck, Download, Bookmark, Bell, BellOff, LifeBuoy, ChevronRight, ArrowDown, Check, CheckCheck, } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import { searchPublicProfiles } from "../../identity/data/public-profile-service";
import { addCallMessage, createDirectCall, type CallKind } from "../../calls/data/calls-service";
import "./messages-premium.css";
import { VoiceMessage } from "./voice/VoiceMessage";

type Conversation = import("../../../core/database.types").Database["public"]["Tables"]["direct_conversations"]["Row"];
type Message = import("../../../core/database.types").Database["public"]["Tables"]["direct_messages"]["Row"];
type MessageReaction = import("../../../core/database.types").Database["public"]["Tables"]["direct_message_reactions"]["Row"];
const QUICK_REACTIONS = ["❤️", "😂", "👍", "🙏"];
const STRIMMER_SUPPORT_ACCOUNT_ID = "c94170e5-7f70-4212-8d15-1bf460f6f2ae";
type Member = { id: string; username: string | null; display_name: string; avatar_url: string | null };
type CommunityEmoji = { id: string; title: string; preview_url: string };
type CommunitySticker = { id: string; title: string; preview_url: string };

interface MessagesPageProps { user: User; onBack: () => void; }

export function MessagesPage({ user, onBack }: MessagesPageProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [unreadByConversation, setUnreadByConversation] = useState<Record<string, number>>({});
  const [pinnedConversationIds, setPinnedConversationIds] = useState<string[]>([]);
  const [inboxFilter, setInboxFilter] = useState<"all" | "unread" | "pinned">("all");
  const [inboxSearch, setInboxSearch] = useState("");
  const [members, setMembers] = useState<Record<string, Member>>({});
  const [onlineMembers, setOnlineMembers] = useState<Record<string, boolean>>({});
  const [statusRingByMember, setStatusRingByMember] = useState<Record<string, "unseen" | "seen">>({});
  const [messages, setMessages] = useState<Message[]>([]);
  const [reactions, setReactions] = useState<MessageReaction[]>([]);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [search, setSearch] = useState("");
  const [people, setPeople] = useState<Member[]>([]);
  const [draft, setDraft] = useState("");
  const [communityEmojis, setCommunityEmojis] = useState<CommunityEmoji[]>([]);
  const [communityStickers, setCommunityStickers] = useState<CommunitySticker[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [chatToolsOpen, setChatToolsOpen] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const [chatViewFilter, setChatViewFilter] = useState<"all" | "media" | "files" | "links" | "pinned" | "saved">("all");
  const [savedMessageIds, setSavedMessageIds] = useState<string[]>([]);
  const [conversationMuted, setConversationMuted] = useState(false);
  const [bubbleStyle, setBubbleStyle] = useState<"classic" | "rounded" | "soft" | "outline" | "compact">("classic");
  const timelineRef = useRef<HTMLDivElement>(null);
  const shouldStickToLatestRef = useRef(true);
  const [showLatestButton, setShowLatestButton] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [recording, setRecording] = useState(false);
  const [voiceAccessMode, setVoiceAccessMode] = useState<"listen_once" | "replayable">("replayable");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [activeMessageMenu, setActiveMessageMenu] = useState<string | null>(null);
  const [messageMenuPosition, setMessageMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const messageTouchStartRef = useRef<{ x: number; y: number } | null>(null);

  const peerId = selected ? (selected.user_a === user.id ? selected.user_b : selected.user_a) : "";
  const peer = peerId ? members[peerId] : undefined;
  const refreshUnreadCounts = useCallback(async () => {
    const { data, error: unreadError } = await supabase.from("direct_messages")
      .select("conversation_id").neq("sender_id", user.id).is("read_at", null).limit(5000);
    if (unreadError) return;
    const counts: Record<string, number> = {};
    for (const row of data ?? []) counts[row.conversation_id] = (counts[row.conversation_id] || 0) + 1;
    setUnreadByConversation(counts);
  }, [user.id]);

  useEffect(() => {
    void refreshUnreadCounts();
    const channel = supabase.channel("strimmer-unread-messages-" + user.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_messages" }, () => { void refreshUnreadCounts(); })
      .subscribe();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refreshUnreadCounts(); }, 25000);
    const onVisible = () => { if (document.visibilityState === "visible") void refreshUnreadCounts(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); void supabase.removeChannel(channel); };
  }, [refreshUnreadCounts, user.id]);

  const filteredConversations = conversations.filter((conversation) => {
    const id = conversation.user_a === user.id ? conversation.user_b : conversation.user_a;
    const person = members[id];
    const query = inboxSearch.trim().toLowerCase();
    const matchesSearch = !query || (person?.display_name || "").toLowerCase().includes(query) || (person?.username || "").toLowerCase().includes(query);
    const matchesFilter = inboxFilter === "all" || (inboxFilter === "unread" && (unreadByConversation[conversation.id] || 0) > 0) || (inboxFilter === "pinned" && pinnedConversationIds.includes(conversation.id));
    return matchesSearch && matchesFilter;
  });

  const visibleMessages = messages.filter((message) => {
    if (chatViewFilter === "media") return ["image", "video", "voice"].includes(message.message_type);
    if (chatViewFilter === "files") return message.message_type === "file";
    if (chatViewFilter === "links") return /https?:\/\//i.test(message.body || "");
    if (chatViewFilter === "pinned") return Boolean(message.pinned_at);
    if (chatViewFilter === "saved") return savedMessageIds.includes(message.id);
    return true;
  });

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [a, b] = await Promise.all([
        supabase.from("direct_conversations").select("*").eq("user_a", user.id),
        supabase.from("direct_conversations").select("*").eq("user_b", user.id),
      ]);
      if (a.error) throw a.error;
      if (b.error) throw b.error;
      const baseRows = [...new Map([...(a.data ?? []), ...(b.data ?? [])].map((item) => [item.id, item])).values()];
      const { data: preferenceRows, error: preferenceError } = await (supabase as any).from("strimmer_conversation_preferences").select("conversation_id,is_pinned").eq("user_id", user.id);
      if (preferenceError) throw preferenceError;
      const pinnedIds = (preferenceRows || []).filter((item: any) => item.is_pinned).map((item: any) => item.conversation_id as string);
      setPinnedConversationIds(pinnedIds);
      const pinnedSet = new Set(pinnedIds);
      const rows = baseRows.sort((left, right) => Number(pinnedSet.has(right.id)) - Number(pinnedSet.has(left.id)) || new Date(right.last_message_at).getTime() - new Date(left.last_message_at).getTime());
      setConversations(rows);
      const ids = [...new Set(rows.map((row) => row.user_a === user.id ? row.user_b : row.user_a))];
      if (ids.length) {
        const { data, error: profileError } = await supabase.from("profiles")
          .select("id,username,display_name,avatar_url").in("id", ids);
        if (profileError) throw profileError;
        setMembers(Object.fromEntries((data ?? []).map((item) => [item.id, item as Member])));
      } else setMembers({});
      if (selected && !rows.some((row) => row.id === selected.id)) setSelected(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your inbox could not be loaded.");
    } finally { setLoading(false); }
  }, [user.id, selected?.id]);

  const loadMessages = useCallback(async () => {
    if (!selected) { setMessages([]); return; }
    const { data, error: queryError } = await supabase.from("direct_messages")
      .select("*").eq("conversation_id", selected.id).order("created_at", { ascending: false }).limit(150);
    if (queryError) { setError(queryError.message); return; }
    const rows = [...(data ?? [])].reverse();
    if (rows.length) {
      const { data: savedRows, error: savedError } = await (supabase as any).from("direct_message_saves").select("message_id").eq("user_id", user.id).in("message_id", rows.map((message) => message.id));
      if (savedError) { setError(savedError.message); return; }
      setSavedMessageIds((savedRows || []).map((item: { message_id: string }) => item.message_id));
    } else setSavedMessageIds([]);
    const stickerIds = rows.filter((message) => message.message_type === "sticker" && message.body.startsWith("asset:")).map((message) => message.body.slice(6));
    let stickerUrls = new Map<string, string>();
    if (stickerIds.length) {
      const { data: assets } = await (supabase as any).from("strimmer_community_assets").select("id,storage_path").in("id", [...new Set(stickerIds)]).eq("asset_type", "sticker").eq("is_published", true);
      for (const asset of assets || []) {
        const { data: signed } = await supabase.storage.from("strimmer-community-assets").createSignedUrl(asset.storage_path, 3600);
        if (signed?.signedUrl) stickerUrls.set(asset.id, signed.signedUrl);
      }
    }
    const mediaRows = rows.filter((message: any) => message.attachment_path);
    const mediaRowsToSign = mediaRows.filter((message: any) => !(message.message_type === "voice" && message.voice_access_mode === "listen_once" && message.sender_id !== user.id));
    const signedRows = await Promise.all(mediaRowsToSign.map(async (message: any) => {
      const { data: signed } = await supabase.storage.from("strimmer-chat-media").createSignedUrl(message.attachment_path, 3600);
      return signed?.signedUrl ? [message.id, signed.signedUrl] as const : null;
    }));
    setMediaUrls(Object.fromEntries(signedRows.filter((entry): entry is readonly [string, string] => Boolean(entry))));
    setMessages(rows.map((message) => message.message_type === "sticker" && message.body.startsWith("asset:")
      ? { ...message, body: stickerUrls.get(message.body.slice(6)) || "Sticker unavailable" }
      : message));
    if (rows.length) {
      const { data: reactionRows, error: reactionError } = await supabase.from("direct_message_reactions")
        .select("*").in("message_id", rows.map((message) => message.id));
      if (reactionError) { setError(reactionError.message); return; }
      setReactions(reactionRows ?? []);
    } else setReactions([]);
  }, [selected?.id, user.id]);

  useEffect(() => {
    const ids = [...new Set(conversations.map((row) => row.user_a === user.id ? row.user_b : row.user_a))];
    if (!ids.length) { setStatusRingByMember({}); return; }
    let active = true;
    const refreshStatusRings = async () => {
      const { data: activeStatuses, error: statusError } = await supabase
        .from("strimmer_statuses")
        .select("id,user_id")
        .in("user_id", ids)
        .gt("expires_at", new Date().toISOString());
      if (!active || statusError) return;
      const rows = activeStatuses ?? [];
      if (!rows.length) { setStatusRingByMember({}); return; }
      const statusIds = rows.map((status) => status.id);
      const { data: receipts, error: receiptError } = await supabase
        .from("strimmer_status_views")
        .select("status_id")
        .eq("viewer_id", user.id)
        .in("status_id", statusIds);
      if (!active || receiptError) return;
      const viewed = new Set((receipts ?? []).map((receipt) => receipt.status_id));
      const nextRings: Record<string, "unseen" | "seen"> = {};
      for (const status of rows) {
        const state = viewed.has(status.id) ? "seen" : "unseen";
        if (nextRings[status.user_id] !== "unseen") nextRings[status.user_id] = state;
      }
      setStatusRingByMember(nextRings);
    };
    void refreshStatusRings();
    const timer = window.setInterval(() => { void refreshStatusRings(); }, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [conversations, user.id]);

  useEffect(() => {
    const ids = [...new Set(conversations.map((row) => row.user_a === user.id ? row.user_b : row.user_a))];
    if (!ids.length) { setOnlineMembers({}); return; }
    let active = true;
    const refreshPresence = async () => {
      const cutoff = new Date(Date.now() - 90000).toISOString();
      const { data, error: presenceError } = await (supabase as any).from("strimmer_presence")
        .select("user_id,last_seen_at").in("user_id", ids).gte("last_seen_at", cutoff);
      if (!active || presenceError) return;
      setOnlineMembers(Object.fromEntries(ids.map((id) => [id, (data || []).some((row: any) => row.user_id === id)])));
    };
    void refreshPresence();
    const timer = window.setInterval(() => { void refreshPresence(); }, 20000);
    const channel = supabase.channel("strimmer-presence-inbox-" + user.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "strimmer_presence" }, () => { void refreshPresence(); })
      .subscribe();
    return () => { active = false; window.clearInterval(timer); void supabase.removeChannel(channel); };
  }, [conversations, user.id]);

  useEffect(() => { void loadInbox(); }, [loadInbox]);

  useEffect(() => {
    const channel = supabase.channel("strimmer-inbox-conversations-" + user.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_conversations", filter: "user_a=eq." + user.id }, () => { void loadInbox(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_conversations", filter: "user_b=eq." + user.id }, () => { void loadInbox(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [loadInbox, user.id]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data, error: assetError } = await (supabase as any).from("strimmer_community_assets")
        .select("id,asset_type,title,storage_path").in("asset_type", ["emoji", "sticker"]).eq("is_published", true).order("created_at", { ascending: false }).limit(80);
      if (assetError || !active) return;
      const rows = await Promise.all((data || []).map(async (asset: any) => {
        const { data: signed } = await supabase.storage.from("strimmer-community-assets").createSignedUrl(asset.storage_path, 3600);
        return signed?.signedUrl ? { id: asset.id, title: asset.title, preview_url: signed.signedUrl, asset_type: asset.asset_type } : null;
      }));
      if (!active) return;
      setCommunityEmojis(rows.filter((asset: any) => asset?.asset_type === "emoji"));
      setCommunityStickers(rows.filter((asset: any) => asset?.asset_type === "sticker"));
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const conversationId = searchParams.get("conversation");
    if (!conversationId || conversations.length === 0) return;
    const match = conversations.find((item) => item.id === conversationId);
    if (match) {
      setSelected(match);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, conversations, setSearchParams]);
  useEffect(() => {
    if (searchParams.get("voice") !== "1" || !selected) return;
    setNotice("Choose Listen Once or Replayable, then tap the microphone to record and send to this contact.");
    setSearchParams({}, { replace: true });
  }, [searchParams, selected?.id, setSearchParams]);
  useEffect(() => { void loadMessages(); }, [loadMessages]);

  async function toggleConversationPin() {
    if (!selected) return;
    const nextPinned = !pinnedConversationIds.includes(selected.id);
    try {
      const { error: saveError } = await (supabase as any).from("strimmer_conversation_preferences").upsert({ user_id: user.id, conversation_id: selected.id, bubble_style: bubbleStyle, is_pinned: nextPinned, updated_at: new Date().toISOString() }, { onConflict: "user_id,conversation_id" });
      if (saveError) throw saveError;
      setPinnedConversationIds((current) => nextPinned ? [...current, selected.id] : current.filter((id) => id !== selected.id));
      setNotice(nextPinned ? "Chat pinned to the top of your inbox." : "Chat unpinned.");
      await loadInbox();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update pinned chat."); }
  }

  useEffect(() => {
    let active = true;
    setBubbleStyle("classic");
    if (!selected) return () => { active = false; };
    void (async () => {
      const { data, error: preferenceError } = await (supabase as any).from("strimmer_conversation_preferences")
        .select("bubble_style").eq("user_id", user.id).eq("conversation_id", selected.id).maybeSingle();
      if (!active) return;
      if (preferenceError) { setError(preferenceError.message); return; }
      if (data?.bubble_style) setBubbleStyle(data.bubble_style);
    })();
    return () => { active = false; };
  }, [selected?.id, user.id]);

  async function changeBubbleStyle(nextStyle: "classic" | "rounded" | "soft" | "outline" | "compact") {
    if (!selected) return;
    try {
      const { error: saveError } = await (supabase as any).from("strimmer_conversation_preferences")
        .upsert({ user_id: user.id, conversation_id: selected.id, bubble_style: nextStyle, updated_at: new Date().toISOString() }, { onConflict: "user_id,conversation_id" });
      if (saveError) throw saveError;
      setBubbleStyle(nextStyle);
      setNotice("Chat bubble style saved for this conversation.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this chat bubble style.");
    }
  }

  useEffect(() => {
    if (!selected) return;
    let active = true;
    void (async () => {
      const { error: readError } = await supabase.from("direct_messages").update({ read_at: new Date().toISOString() })
        .eq("conversation_id", selected.id).neq("sender_id", user.id).is("read_at", null);
      if (active && readError) setError(readError.message);
      if (active && !readError) await refreshUnreadCounts();
    })();
    return () => { active = false; };
  }, [selected?.id, user.id, refreshUnreadCounts]);

  useEffect(() => {
    let active = true;
    setConversationMuted(false);
    if (!selected) return () => { active = false; };
    void (async () => {
      const { data, error: muteError } = await (supabase as any).from("strimmer_conversation_mutes")
        .select("conversation_id").eq("conversation_id", selected.id).eq("user_id", user.id).maybeSingle();
      if (!active) return;
      if (muteError) { setError(muteError.message); return; }
      setConversationMuted(Boolean(data));
    })();
    return () => { active = false; };
  }, [selected?.id, user.id]);

  useEffect(() => {
    shouldStickToLatestRef.current = true;
    setShowLatestButton(false);
  }, [selected?.id]);

  useEffect(() => {
    const timeline = timelineRef.current;
    if (!timeline) return;
    if (shouldStickToLatestRef.current) {
      timeline.scrollTo({ top: timeline.scrollHeight, behavior: "smooth" });
      setShowLatestButton(false);
    } else {
      setShowLatestButton(true);
    }
  }, [messages]);

  useEffect(() => {
    if (!selected) return;
    const channel = supabase.channel("strimmer-messages-" + selected.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_messages", filter: "conversation_id=eq." + selected.id }, () => { void loadMessages(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_message_reactions" }, () => { void loadMessages(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [selected?.id, loadMessages]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void searchPublicProfiles(search).then((result) => {
        if (active) setPeople(result.profiles.filter((item) => item.id !== user.id) as Member[]);
      }).catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Member search failed.");
      });
    }, search.trim().length >= 2 ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [search, user.id]);

  async function openConversation(otherId: string) {
    setError(""); setNotice(""); setReplyTo(null);
    try {
      const [user_a, user_b] = [user.id, otherId].sort();
      const existing = await supabase.from("direct_conversations").select("*")
        .eq("user_a", user_a).eq("user_b", user_b).maybeSingle();
      if (existing.error) throw existing.error;
      let conversation = existing.data;
      if (!conversation) {
        const created = await supabase.from("direct_conversations").insert({ user_a, user_b }).select("*").single();
        if (created.error && created.error.code !== "23505") throw created.error;
        if (created.error) {
          const retry = await supabase.from("direct_conversations").select("*").eq("user_a", user_a).eq("user_b", user_b).single();
          if (retry.error) throw retry.error;
          conversation = retry.data;
        } else conversation = created.data;
      }
      if (!conversation) throw new Error("The conversation could not be opened.");
      let person = people.find((item) => item.id === otherId);
      if (!person) {
        const { data: found, error: personError } = await supabase.from("profiles")
          .select("id,username,display_name,avatar_url").eq("id", otherId).maybeSingle();
        if (personError) throw personError;
        if (found) person = found as Member;
      }
      if (person) setMembers((current) => ({ ...current, [otherId]: person! }));
      setSelected(conversation);
      setSearch("");
      await loadInbox();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not start this conversation."); }
  }

  useEffect(() => {
    const targetId = searchParams.get("to");
    if (!targetId || targetId === user.id) return;
    let active = true;
    void supabase.from("profiles").select("id,username,display_name,avatar_url").eq("id", targetId).maybeSingle()
      .then(({ data, error: profileError }) => {
        if (!active) return;
        if (profileError) { setError(profileError.message); return; }
        if (!data) { setError("This Strimmer profile could not be found."); return; }
        setMembers((current) => ({ ...current, [targetId]: data as Member }));
        void openConversation(targetId);
        setSearchParams({}, { replace: true });
      });
    return () => { active = false; };
  }, [searchParams, user.id]);

  async function startCall(callType: CallKind) {
    if (!selected || !peerId) return;
    setError(""); setNotice("");
    try {
      const call = await createDirectCall(selected.id, user.id, peerId, callType);
      let invitationSaved = true;
      try { await addCallMessage(selected.id, user.id, call.id, callType); } catch { invitationSaved = false; }
      setNotice(invitationSaved ? `${callType === "video" ? "Video" : "Audio"} call invitation sent.` : "Call started. The invitation could not be added to the chat, but the incoming call alert is active.");
      navigate("/calls/" + call.id);
    } catch (cause) { setError(cause instanceof Error ? cause.message : String((cause as any)?.message || (cause as any)?.details || "The call could not be started. Please check your connection and try again.")); }
  }

  async function toggleSaveMessage(message: Message) {
    const isSaved = savedMessageIds.includes(message.id);
    try {
      if (isSaved) {
        const { error: removeError } = await (supabase as any).from("direct_message_saves").delete().eq("message_id", message.id).eq("user_id", user.id);
        if (removeError) throw removeError;
        setSavedMessageIds((current) => current.filter((id) => id !== message.id));
        setNotice("Message removed from Saved.");
      } else {
        const { error: saveError } = await (supabase as any).from("direct_message_saves").insert({ message_id: message.id, user_id: user.id });
        if (saveError) throw saveError;
        setSavedMessageIds((current) => [...current, message.id]);
        setNotice("Message saved.");
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update Saved messages."); }
  }

  async function toggleConversationMute() {
    if (!selected) return;
    try {
      if (conversationMuted) {
        const { error: muteError } = await (supabase as any).from("strimmer_conversation_mutes").delete()
          .eq("conversation_id", selected.id).eq("user_id", user.id);
        if (muteError) throw muteError;
        setConversationMuted(false);
        setNotice("Conversation notifications unmuted.");
      } else {
        const { error: muteError } = await (supabase as any).from("strimmer_conversation_mutes").insert({ conversation_id: selected.id, user_id: user.id });
        if (muteError) throw muteError;
        setConversationMuted(true);
        setNotice("Conversation muted. You can still open and read messages.");
      }
      setChatToolsOpen(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update conversation notifications."); }
  }

  function copyConversationLink() {
    if (!selected) return;
    const url = window.location.origin + "/messages?conversation=" + selected.id;
    void navigator.clipboard.writeText(url).then(() => setNotice("Conversation link copied.")).catch(() => setError("Could not copy the conversation link on this device."));
  }
  function jumpToPinnedMessage() {
    const pinned = [...messages].reverse().find((message) => Boolean(message.pinned_at));
    if (!pinned) { setNotice("There are no pinned messages in this conversation yet."); return; }
    document.getElementById("message-" + pinned.id)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setChatToolsOpen(false);
  }
  function exportConversation() {
    if (!selected) return;
    const transcript = messages.map((message) => {
      const sender = message.sender_id === user.id ? "You" : (peer?.display_name || "Member");
      const content = message.deleted_at ? "[Message deleted]" : (message.body || message.attachment_name || (message.message_type === "voice" ? "[Voice message]" : "[Attachment]"));
      return "[" + new Date(message.created_at).toLocaleString() + "] " + sender + ": " + content;
    }).join("\\n");
    const blob = new Blob([transcript], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "strimmer-chat-" + selected.id.slice(0, 8) + ".txt"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Conversation transcript exported."); setChatToolsOpen(false);
  }
  function findInConversation() {
    const query = chatSearch.trim().toLocaleLowerCase();
    if (!query) { setError("Enter a word or phrase to search this conversation."); return; }
    const match = messages.find((message) => (message.body + " " + (message.attachment_name || "")).toLocaleLowerCase().includes(query));
    if (!match) { setNotice("No matching message found."); return; }
    document.getElementById("message-" + match.id)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setChatToolsOpen(false);
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !draft.trim() || sending) return;
    setSending(true); setError("");
    const body = draft.trim();
    const clientId = crypto.randomUUID();
    try {
      const { error: sendError } = await supabase.from("direct_messages").upsert({
        conversation_id: selected.id, sender_id: user.id, body, message_type: "text", client_message_id: clientId,
        reply_to_message_id: replyTo?.id ?? null,
      }, { onConflict: "client_message_id", ignoreDuplicates: true });
      if (sendError) throw sendError;
      // The database trigger updates last_message_at after a successful message insert.
      setDraft(""); setReplyTo(null);
      await Promise.all([loadMessages(), loadInbox()]);
      setNotice("Message sent.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your message could not be sent."); }
    finally { setSending(false); }
  }

  async function sendAttachment(file: File) {
    if (!selected || uploadingMedia) return;
    const extension = file.name.split(".").pop()?.toLowerCase() || "";
    const mimeByExtension: Record<string, string> = {
      jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",gif:"image/gif",heic:"image/heic",heif:"image/heif",
      mp4:"video/mp4",webm:"video/webm",mov:"video/quicktime","3gp":"video/3gpp",
      pdf:"application/pdf",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ppt:"application/vnd.ms-powerpoint",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",
      xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",csv:"text/csv",txt:"text/plain",rtf:"application/rtf",
      mp3:"audio/mpeg",m4a:"audio/mp4",aac:"audio/aac",wav:"audio/wav",ogg:"audio/ogg",opus:"audio/ogg","3ga":"audio/3gpp",amr:"audio/3gpp"
    };
    const rawMime = file.type && file.type !== "application/octet-stream" ? file.type : (mimeByExtension[extension] || file.type || "application/octet-stream");
    const mimeAliases: Record<string, string> = { "audio/x-m4a": "audio/mp4", "audio/m4a": "audio/mp4", "audio/amr": "audio/3gpp", "audio/x-wav": "audio/wav", "audio/x-pn-wav": "audio/wav", "video/3gpp2": "video/3gpp" };
    const mime = mimeAliases[rawMime.toLowerCase()] || rawMime;
    const allowed = [
      "image/jpeg","image/png","image/webp","image/gif","image/heic","image/heif",
      "video/mp4","video/webm","video/quicktime","video/3gpp",
      "application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-powerpoint","application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "text/plain","text/csv","application/rtf","text/rtf","application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "audio/webm","audio/mp4","audio/ogg","audio/mpeg","audio/wav","audio/aac","audio/3gpp"
    ];
    if (!allowed.includes(mime)) { setError("This file type is not supported. Choose a photo, video, audio recording, PDF or Office document."); return; }
    if (!file.size || file.size > 25 * 1024 * 1024) { setError("Files must be between 1 byte and 25 MB."); return; }
    const kind = mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : mime.startsWith("audio/") ? "voice" : "file";
    setUploadingMedia(true); setError("");
    const safeName = file.name.replaceAll("/", "_").replaceAll("\\", "_").slice(0, 100) || "attachment";
    const path = user.id + "/" + selected.id + "/" + crypto.randomUUID() + "-" + safeName;
    try {
            const { error: uploadError } = await supabase.storage.from("strimmer-chat-media").upload(path, file, { contentType: mime, cacheControl: "3600" });
      if (uploadError) throw new Error("Upload failed: " + uploadError.message);
      const { error: insertError } = await (supabase as any).from("direct_messages").insert({ conversation_id: selected.id, sender_id: user.id, body: "", message_type: kind, attachment_path: path, attachment_type: mime, attachment_name: safeName, client_message_id: crypto.randomUUID(), reply_to_message_id: replyTo?.id ?? null });
      if (insertError) {
        await supabase.storage.from("strimmer-chat-media").remove([path]);
        throw new Error("The file uploaded but could not be added to the chat: " + insertError.message);
      }
      setReplyTo(null); await Promise.all([loadMessages(), loadInbox()]); setNotice(kind === "voice" ? "Audio message sent." : "Attachment sent.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Attachment could not be sent."); }
    finally { setUploadingMedia(false); }
  }

  async function toggleVoiceRecording() {
    if (recording) { recorderRef.current?.stop(); return; }
    if (!selected || uploadingMedia) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Voice recording is not supported in this browser. Update Chrome or allow microphone access.");
      return;
    }
    let stream: MediaStream | null = null;
    try {
      setError(""); setNotice("");
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const supported = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"]
        .find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, supported ? { mimeType: supported, audioBitsPerSecond: 64000 } : undefined);
      const conversationId = selected.id;
      recordingChunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size > 0) recordingChunksRef.current.push(event.data); };
      recorder.onerror = (event) => {
        stream?.getTracks().forEach((track) => track.stop());
        setRecording(false); setUploadingMedia(false);
        const detail = (event as Event & { error?: DOMException }).error?.message;
        setError(detail ? "Recording failed: " + detail : "The microphone recording failed. Please try again.");
      };
      const recordingStartedAt = Date.now();
      recorder.onstop = async () => {
        stream?.getTracks().forEach((track) => track.stop());
        const actualMime = (recorder.mimeType || supported || "audio/webm").split(";")[0].toLowerCase();
        const extension = actualMime === "audio/mp4" ? "m4a" : actualMime === "audio/ogg" ? "ogg" : "webm";
        const blob = new Blob(recordingChunksRef.current, { type: actualMime });
        if (!blob.size) {
          setRecording(false);
          setError("No audio was captured. Check microphone permission and try recording again.");
          return;
        }
        if (blob.size > 25 * 1024 * 1024) {
          setRecording(false);
          setError("This voice note is too large. Record a shorter message.");
          return;
        }
        setUploadingMedia(true); setError(""); setNotice("Sending voice message…");
        const path = user.id + "/" + conversationId + "/" + crypto.randomUUID() + "-voice." + extension;
        try {
          const { error: uploadError } = await supabase.storage.from("strimmer-chat-media")
            .upload(path, blob, { contentType: actualMime, cacheControl: "3600" });
          if (uploadError) throw new Error("Audio upload failed: " + uploadError.message);
          const { error: insertError } = await (supabase as any).from("direct_messages").insert({
            conversation_id: conversationId, sender_id: user.id, body: "", message_type: "voice",
            attachment_path: path, attachment_type: actualMime, attachment_name: "Voice message", voice_access_mode: voiceAccessMode, attachment_duration_seconds: Math.max(1, Math.round((Date.now() - recordingStartedAt) / 1000)),
            client_message_id: crypto.randomUUID(), reply_to_message_id: replyTo?.id ?? null,
          });
          if (insertError) {
            await supabase.storage.from("strimmer-chat-media").remove([path]);
            throw new Error("Voice note was uploaded but could not be added to the chat: " + insertError.message);
          }
          setReplyTo(null);
          await Promise.all([loadMessages(), loadInbox()]);
          setNotice("Voice message sent.");
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Voice message could not be sent. Please try again.");
          setNotice("");
        } finally { setUploadingMedia(false); setRecording(false); }
      };
      recorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      setNotice("Recording… tap the microphone again to send.");
    } catch (cause) {
      stream?.getTracks().forEach((track) => track.stop());
      setRecording(false);
      setError(cause instanceof Error ? cause.message : "Microphone permission was denied. Allow microphone access and try again.");
    }
  }
  async function sendCommunitySticker(sticker: CommunitySticker) {
    if (!selected || sending) return;
    setSending(true); setError(""); setNotice("");
    try {
      const { error: sendError } = await (supabase as any).from("direct_messages").upsert({
        conversation_id: selected.id, sender_id: user.id, body: "asset:" + sticker.id, message_type: "sticker", client_message_id: crypto.randomUUID(), reply_to_message_id: replyTo?.id ?? null,
      }, { onConflict: "client_message_id", ignoreDuplicates: true });
      if (sendError) throw sendError;
      setReplyTo(null);
      await Promise.all([loadMessages(), loadInbox()]);
      setNotice("Sticker sent.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The sticker could not be sent."); }
    finally { setSending(false); }
  }

  useEffect(() => {
    const onKeyboardAsset = (event: Event) => {
      const detail = (event as CustomEvent<{id:string;title:string;assetType:string;mimeType:string;storagePath:string}>).detail;
      if (!detail?.id || !detail.storagePath || !selected) {
        setNotice("Open a conversation before sending a sticker or GIF.");
        return;
      }
      if (detail.mimeType === "image/gif") {
        void (async () => {
          try {
            setError("");
            const { data: blob, error: downloadError } = await supabase.storage.from("strimmer-community-assets").download(detail.storagePath);
            if (downloadError || !blob) throw new Error(downloadError?.message || "The published GIF could not be downloaded.");
            const safeName = (detail.title || "Strimmer-GIF").replace(/[^a-z0-9-_]+/gi, "-").slice(0, 70) || "Strimmer-GIF";
            const file = new File([blob], safeName + ".gif", { type: "image/gif" });
            await sendAttachment(file);
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "The GIF could not be sent.");
          }
        })();
        return;
      }
      if (detail.assetType === "sticker") {
        void sendCommunitySticker({ id: detail.id, title: detail.title, preview_url: "" });
      }
    };
    window.addEventListener("strimmer:send-community-asset", onKeyboardAsset);
    return () => window.removeEventListener("strimmer:send-community-asset", onKeyboardAsset);
  }, [selected?.id, uploadingMedia, sending]);

  async function toggleMessageReaction(messageId: string, emoji: string) {
    const existing = reactions.find((item) => item.message_id === messageId && item.user_id === user.id);
    try {
      if (existing?.reaction === emoji) {
        const { error: removeError } = await supabase.from("direct_message_reactions").delete().eq("id", existing.id);
        if (removeError) throw removeError;
      } else if (existing) {
        const { error: updateError } = await supabase.from("direct_message_reactions").update({ reaction: emoji }).eq("id", existing.id);
        if (updateError) throw updateError;
      } else {
        const { error: addError } = await supabase.from("direct_message_reactions").insert({ message_id: messageId, user_id: user.id, reaction: emoji });
        if (addError) throw addError;
      }
      await loadMessages();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Reaction could not be saved.");
    }
  }

  function clearMessageLongPress() {
    if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = null;
  }

  function openMessageMenu(messageId: string, element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    const menuHeight = 270;
    const menuWidth = 224;
    const top = Math.max(12, Math.min(rect.top - menuHeight - 10, window.innerHeight - menuHeight - 12));
    const left = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));
    setMessageMenuPosition({ top, left });
    setActiveMessageMenu(messageId);
  }

  function startMessageLongPress(messageId: string, element: HTMLElement) {
    clearMessageLongPress();
    longPressTimerRef.current = window.setTimeout(() => openMessageMenu(messageId, element), 480);
  }

  async function copyMessage(message: Message) {
    const value = message.body || message.attachment_name || "";
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Message copied.");
    } catch {
      setError("Clipboard access is unavailable in this browser.");
    }
    setActiveMessageMenu(null); setMessageMenuPosition(null);
  }

  async function togglePinMessage(message: Message) {
    try {
      const pinned = Boolean(message.pinned_at);
      const { error: pinError } = await supabase.from("direct_messages").update({ pinned_at: pinned ? null : new Date().toISOString() }).eq("id", message.id);
      if (pinError) throw pinError;
      setNotice(pinned ? "Message unpinned." : "Message pinned.");
      setActiveMessageMenu(null);
      await loadMessages();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update pinned message."); }
  }

  async function deleteMessageForEveryone(message: Message) {
    if (message.sender_id !== user.id) return;
    if (!window.confirm("Delete this message for everyone?")) return;
    try {
      const { error: deleteError } = await supabase.from("direct_messages").update({
        deleted_at: new Date().toISOString(), body: "This message was deleted.",
        attachment_path: null, attachment_type: null, attachment_name: null,
      }).eq("id", message.id);
      if (deleteError) throw deleteError;
      if (message.attachment_path) {
        const { error: cleanupError } = await supabase.storage.from("strimmer-chat-media").remove([message.attachment_path]);
        if (cleanupError) console.warn("Deleted message media cleanup failed:", cleanupError.message);
      }
      setNotice("Message deleted for everyone.");
      setActiveMessageMenu(null);
      await loadMessages();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Message could not be deleted."); }
  }

  function beginReply(message: Message) {
    setReplyTo(message);
    setDraft((current) => current);
    window.setTimeout(() => document.querySelector<HTMLTextAreaElement>(".messages-composer textarea")?.focus(), 0);
  }

  return <main id="messages" className={selected ? "messages-page container-fluid chat-open" : "messages-page container-fluid"}>
    <div className="messages-page-heading messages-page-heading-compact">
      <div className="messages-brand-lockup"><span className="messages-brand-symbol">S</span><span className="messages-brand-wordmark"><strong>Strimmer</strong><small>STREAM · SHARE · EARN</small></span></div>
      <div className="messages-heading-actions"><h1>Messages</h1><button className="icon-button" type="button" onClick={() => document.querySelector<HTMLInputElement>(".messages-search input")?.focus()} aria-label="Search messages and members" title="Search"><Search size={21}/></button><button className="icon-button messages-compose-shortcut" type="button" onClick={() => document.querySelector<HTMLInputElement>(".messages-search input")?.focus()} aria-label="Start a new chat" title="New message"><MessageCircle size={21}/></button></div>
      <button className="messages-exit" type="button" onClick={onBack} aria-label="Back to Strimmer"><ArrowLeft size={18}/></button>
    </div>
    {error && <p className="global-error" role="alert">{error}</p>}
    {notice && <p className="social-notice" role="status">{notice}</p>}
    <div className={selected ? "messages-workspace has-active-chat" : "messages-workspace"}>
      <aside className="messages-sidebar">
        <label className="messages-search"><span><Search size={16} /> Find a member</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or username…" /></label>
        <button className="messages-support-entry" type="button" onClick={() => void openConversation(STRIMMER_SUPPORT_ACCOUNT_ID)}><span className="messages-support-icon"><LifeBuoy size={21}/></span><span className="messages-support-copy"><strong>Chat with Strimmer</strong><small>Official help · Ask questions or report a problem</small></span><span className="messages-support-arrow"><ChevronRight size={18} aria-hidden="true" /></span></button>
        {search.trim().length >= 2 && <div className="messages-search-results">{people.map((person) => <button type="button" key={person.id} onClick={() => void openConversation(person.id)}><span className={`messages-avatar ${statusRingByMember[person.id] ? "has-status-ring status-" + statusRingByMember[person.id] : ""}`}>{person.avatar_url ? <img src={person.avatar_url} alt="" /> : (person.display_name || "S").slice(0,1)}</span><span><strong>{person.display_name || "Strimmer member"}</strong><small>@{person.username || "member"}</small></span></button>)}</div>}
        {conversations.length > 0 && <section className="messages-quick-contacts"><div className="messages-quick-heading"><span>RECENT PEOPLE</span><small>{conversations.length} chats</small></div><div className="messages-quick-row">{conversations.slice(0,8).map((conversation) => { const id = conversation.user_a === user.id ? conversation.user_b : conversation.user_a; const person = members[id]; return <button type="button" key={conversation.id} onClick={() => setSelected(conversation)} aria-label={"Open chat with " + (person?.display_name || "member")}><span className={`messages-quick-avatar ${onlineMembers[id] ? "is-online " : ""}${statusRingByMember[id] ? "has-status-ring status-" + statusRingByMember[id] : ""}`}>{person?.avatar_url ? <img src={person.avatar_url} alt=""/> : (person?.display_name || "S").slice(0,1)}{onlineMembers[id] && <i aria-label="Online now"/>}</span><strong>{(person?.display_name || person?.username || "Member").split(" ")[0]}</strong></button>; })}</div></section>}
        <div className="messages-inbox-title"><h2>Inbox</h2>{Object.values(unreadByConversation).reduce((sum, count) => sum + count, 0) > 0 && <span className="messages-inbox-unread-total">{Object.values(unreadByConversation).reduce((sum, count) => sum + count, 0)} unread</span>}<button className="icon-button" type="button" onClick={() => void loadInbox()} aria-label="Refresh inbox" title="Refresh inbox"><RefreshCw size={16} /></button></div>
        <div className="messages-inbox-controls"><div className="messages-inbox-filters">{([{id:"all",label:"All"},{id:"unread",label:"Unread"},{id:"pinned",label:"Pinned"}] as const).map((filter) => <button key={filter.id} type="button" className={inboxFilter === filter.id ? "is-active" : ""} onClick={() => setInboxFilter(filter.id)}>{filter.label}{filter.id === "unread" && Object.values(unreadByConversation).reduce((sum, count) => sum + count, 0) > 0 ? " · " + Object.values(unreadByConversation).reduce((sum, count) => sum + count, 0) : ""}</button>)}</div><input className="messages-inbox-search" value={inboxSearch} onChange={(event) => setInboxSearch(event.target.value)} placeholder="Search conversations…" aria-label="Search conversations"/></div>
        {loading ? <p className="identity-muted">Loading conversations…</p> : conversations.length === 0 ? <p className="identity-muted">No conversations yet. Search for a Strimmer member to start one.</p> : filteredConversations.length === 0 ? <p className="identity-muted">No conversations match this filter.</p> : filteredConversations.map((conversation) => {
          const id = conversation.user_a === user.id ? conversation.user_b : conversation.user_a;
          const person = members[id];
          return <button className={selected?.id === conversation.id ? "messages-conversation is-selected" : "messages-conversation"} type="button" key={conversation.id} onClick={() => setSelected(conversation)}>
            <span className={onlineMembers[id] ? "messages-avatar is-online" : "messages-avatar"}>{person?.avatar_url ? <img src={person.avatar_url} alt="" /> : (person?.display_name || "S").slice(0,1)}{onlineMembers[id] && <i aria-label="Online now"/>}</span>
            <span className="messages-conversation-copy"><strong>{person?.display_name || person?.username || "Strimmer member"}</strong><small>{onlineMembers[id] ? "Online now" : new Date(conversation.last_message_at).toLocaleDateString()}</small></span>{(unreadByConversation[conversation.id] || 0) > 0 && <span className="messages-unread-count" aria-label={(unreadByConversation[conversation.id] || 0) + " unread messages"}>{unreadByConversation[conversation.id] > 99 ? "99+" : unreadByConversation[conversation.id]}</span>}
          </button>;
        })}
      </aside>
      <section className={selected ? "messages-thread is-active" : "messages-thread is-empty"}>
        {selected ? <>
          <header className="messages-thread-header"><button className="messages-thread-back" type="button" onClick={() => { setSelected(null); setReplyTo(null); setError(""); setNotice(""); }} aria-label="Back to conversations" title="Back to conversations"><ArrowLeft size={22} /></button><span className={onlineMembers[peerId] ? "messages-avatar is-online" : "messages-avatar"}>{peer?.avatar_url ? <img src={peer.avatar_url} alt="" /> : (peer?.display_name || "S").slice(0,1)}{onlineMembers[peerId] && <i aria-label="Online now"/>}</span><div><strong>{peer?.display_name || peer?.username || "Strimmer member"}</strong><small>{onlineMembers[peerId] ? "Online now" : "Last active recently"}</small></div><div className="messages-call-actions"><button className="icon-button" type="button" onClick={() => { if (selected) window.dispatchEvent(new CustomEvent("strimmer:float-chat", { detail: { conversationId: selected.id, name: peer?.display_name || peer?.username || "Strimmer member", avatarUrl: peer?.avatar_url || null } })); }} aria-label="Pop out chat bubble" title="Open as floating chat bubble"><MessageCircle size={18}/></button><button className="icon-button messages-tools-trigger" type="button" onClick={() => setChatToolsOpen((open) => !open)} aria-expanded={chatToolsOpen} aria-label="Open conversation tools" title="Conversation tools"><MoreHorizontal size={21}/></button><button className="icon-button" type="button" onClick={() => void startCall("audio")} aria-label="Start audio call" title="Audio call"><Phone size={18} /></button><button className="icon-button" type="button" onClick={() => void startCall("video")} aria-label="Start video call" title="Video call"><Video size={18} /></button></div>{chatToolsOpen && <section className="messages-symbol-tools" aria-label="Conversation tools"><div className="messages-symbol-tools-heading"><strong>Conversation tools</strong><button type="button" onClick={() => setChatToolsOpen(false)} aria-label="Close tools"><X size={16}/></button></div><section className="messages-bubble-style-picker" aria-label="Chat bubble style"><div><strong>Chat bubbles</strong><small>Choose how messages look in this chat</small></div><div className="messages-bubble-style-options">{([{id:"classic",label:"Classic"},{id:"rounded",label:"Rounded"},{id:"soft",label:"Soft"},{id:"outline",label:"Outline"},{id:"compact",label:"Compact"}] as const).map((style) => <button key={style.id} type="button" className={bubbleStyle === style.id ? "is-active" : ""} onClick={() => void changeBubbleStyle(style.id)} aria-pressed={bubbleStyle === style.id}><span className={"bubble-style-preview bubble-style-preview-" + style.id}><i/><i/></span><b>{style.label}</b></button>)}</div></section><label className="messages-tool-search"><span><SearchCheck size={15}/> Find in this chat</span><div><input value={chatSearch} onChange={(event) => setChatSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") findInConversation(); }} placeholder="Search messages…"/><button type="button" onClick={findInConversation}>Find</button></div></label><div className="messages-symbol-tool-grid"><button type="button" onClick={() => void toggleConversationPin()}><span><Pin size={19}/></span><b>{pinnedConversationIds.includes(selected.id) ? "Unpin chat" : "Pin chat"}</b><small>{pinnedConversationIds.includes(selected.id) ? "Remove from the top of your inbox" : "Keep this conversation at the top"}</small></button><button type="button" onClick={() => void toggleConversationMute()}><span>{conversationMuted ? <Bell size={19}/> : <BellOff size={19}/>}</span><b>{conversationMuted ? "Unmute chat" : "Mute chat"}</b><small>{conversationMuted ? "Turn chat alerts back on" : "Silence this conversation"}</small></button><button type="button" onClick={copyConversationLink}><span><Link2 size={19}/></span><b>Copy chat link</b><small>Share this conversation</small></button><button type="button" onClick={jumpToPinnedMessage}><span><Pin size={19}/></span><b>Pinned message</b><small>Jump to the latest pin</small></button><button type="button" onClick={() => { fileInputRef.current?.click(); setChatToolsOpen(false); }}><span><Paperclip size={19}/></span><b>Send attachment</b><small>Photo, video, audio or file</small></button><button type="button" onClick={exportConversation}><span><Download size={19}/></span><b>Export chat</b><small>Save a text transcript</small></button><button type="button" onClick={() => { document.querySelector<HTMLTextAreaElement>(".messages-composer textarea")?.focus(); setChatToolsOpen(false); }}><span><FileText size={19}/></span><b>Write a message</b><small>Focus the message composer</small></button></div><div className="messages-tool-subheading">Shared content</div><div className="messages-tool-filters">{([{id:"all",label:"All"},{id:"media",label:"Media"},{id:"files",label:"Files"},{id:"links",label:"Links"},{id:"pinned",label:"Pinned"},{id:"saved",label:"Saved"}] as const).map((item) => <button type="button" key={item.id} className={chatViewFilter === item.id ? "is-active" : ""} onClick={() => { setChatViewFilter(item.id); setChatToolsOpen(false); }} aria-pressed={chatViewFilter === item.id}>{item.label}</button>)}</div></section>}</header>
          <div className="messages-timeline" aria-live="polite" ref={timelineRef} onScroll={(event) => { const node = event.currentTarget; const distanceFromLatest = node.scrollHeight - node.scrollTop - node.clientHeight; const nearLatest = distanceFromLatest <= 100; shouldStickToLatestRef.current = nearLatest; setShowLatestButton(!nearLatest); }}>{messages.length === 0 ? <div className="messages-empty"><h3>Start the conversation.</h3><p>Send a message to {peer?.display_name || "this member"}.</p></div> : visibleMessages.length === 0 ? <div className="messages-empty"><h3>No matching items.</h3><p>There are no {chatViewFilter === "pinned" ? "pinned messages" : chatViewFilter} in this conversation yet.</p><button type="button" onClick={() => setChatViewFilter("all")}>Show all messages</button></div> : visibleMessages.map((message) => {
            const callId = message.body.split("/calls/")[1]?.slice(0, 36);
            const quoted = messages.find((item) => item.id === message.reply_to_message_id);
            const messageReactions = reactions.filter((item) => item.message_id === message.id);
            const groupedReactions = [...new Set(messageReactions.map((item) => item.reaction))];
            return <article className={(message.sender_id === user.id ? "message-bubble is-mine" : "message-bubble") + " bubble-style-" + bubbleStyle + (activeMessageMenu === message.id ? " message-menu-open" : "")} key={message.id} id={"message-" + message.id} onPointerDown={(event) => startMessageLongPress(message.id, event.currentTarget)} onPointerMove={clearMessageLongPress} onPointerUp={clearMessageLongPress} onPointerLeave={clearMessageLongPress} onPointerCancel={clearMessageLongPress} onTouchStart={(event) => { const touch = event.touches[0]; if (touch) messageTouchStartRef.current = { x: touch.clientX, y: touch.clientY }; }} onTouchEnd={(event) => { const start = messageTouchStartRef.current; const touch = event.changedTouches[0]; messageTouchStartRef.current = null; if (!start || !touch) return; const dx = touch.clientX - start.x; const dy = touch.clientY - start.y; if (message.message_type !== "voice" && dx > 64 && Math.abs(dx) > Math.abs(dy) * 1.25) { clearMessageLongPress(); beginReply(message); } }} onContextMenu={(event) => { event.preventDefault(); openMessageMenu(message.id, event.currentTarget); }}>
              {quoted && <button className="message-reply-preview" type="button" onClick={() => document.getElementById("message-" + quoted.id)?.scrollIntoView({ behavior: "smooth", block: "center" })}><strong><Reply size={14} aria-hidden="true" /> Replying to {quoted.sender_id === user.id ? "you" : peer?.display_name || "member"}</strong><span>{quoted.deleted_at ? "Deleted message" : (quoted.body || quoted.attachment_name || (quoted.message_type === "voice" ? "Voice message" : quoted.message_type === "image" ? "Photo" : quoted.message_type === "video" ? "Video" : "Attachment")).slice(0, 120)}</span></button>}
              {!message.deleted_at && message.attachment_path && mediaUrls[message.id] && message.message_type === "image" && <a className="message-media-image" href={mediaUrls[message.id]} target="_blank" rel="noreferrer"><img src={mediaUrls[message.id]} alt={message.attachment_name || "Photo"} loading="lazy" /></a>}
              {!message.deleted_at && message.message_type === "sticker" && (message.body.startsWith("https://") || message.body.startsWith("http://")) && <img className="message-media-sticker" src={message.body} alt="Strimmer sticker" loading="lazy" /> }
              {!message.deleted_at && message.attachment_path && mediaUrls[message.id] && message.message_type === "video" && <video className="message-media-video" src={mediaUrls[message.id]} controls playsInline preload="metadata" />}
              {!message.deleted_at && message.message_type === "voice" && (mediaUrls[message.id] || (message as any).voice_access_mode === "listen_once") && ((message as any).voice_consumed_at ? <p className="message-voice-consumed">{message.sender_id === user.id ? "Your recipient has listened to this one-time voice message." : "This voice message has already been listened to."}</p> : <VoiceMessage id={message.id} src={mediaUrls[message.id]} durationSec={message.attachment_duration_seconds} isOwn={message.sender_id === user.id} listenOnce={(message as any).voice_access_mode === "listen_once" && message.sender_id !== user.id} onRequestPlay={async () => { const { data: path, error: claimError } = await (supabase as any).rpc("strimmer_claim_voice_once", { p_message_id: message.id }); if (claimError || !path) throw new Error(claimError?.message || "This one-time voice message is no longer available."); const { data: signed, error: signError } = await supabase.storage.from("strimmer-chat-media").createSignedUrl(path, 30); if (signError || !signed?.signedUrl) throw new Error(signError?.message || "Could not open this one-time voice message."); return signed.signedUrl; }} onConsumed={async () => { const { data: allowed } = await (supabase as any).rpc("strimmer_finish_voice_once", { p_message_id: message.id }); if (allowed && message.attachment_path) await supabase.storage.from("strimmer-chat-media").remove([message.attachment_path]); setMediaUrls(current => { const next = { ...current }; delete next[message.id]; return next; }); setMessages(current => current.map(item => item.id === message.id ? { ...item, voice_consumed_at: new Date().toISOString() } as any : item)); }} senderName={message.sender_id === user.id ? "You" : peer?.display_name || peer?.username || undefined} avatarUrl={message.sender_id === user.id ? null : peer?.avatar_url} onReply={() => beginReply(message)} />)}
              {!message.deleted_at && message.attachment_path && mediaUrls[message.id] && message.message_type === "file" && <a className="message-media-file" href={mediaUrls[message.id]} target="_blank" rel="noreferrer" download={message.attachment_name || "attachment"}><FileText size={22}/><span>{message.attachment_name || "Download file"}</span></a>}
              {(message.deleted_at || (!message.attachment_path && !(message.message_type === "sticker" && (message.body.startsWith("https://") || message.body.startsWith("http://"))))) && <p>{message.deleted_at ? "This message was deleted." : callId ? "📞 Strimmer call invitation" : message.body}</p>}
              {callId && <button className="button button-gold" type="button" onClick={() => navigate("/calls/" + callId)}>Join call</button>}
              <div className="message-inline-actions"><button type="button" className="message-reply-action" onClick={() => beginReply(message)} aria-label="Reply to message" title="Reply"><Reply size={17}/></button><div className="message-quick-reactions">{QUICK_REACTIONS.map((emoji) => { const mine = messageReactions.some((item) => item.user_id === user.id && item.reaction === emoji); return <button type="button" key={emoji} className={mine ? "message-quick-reaction is-active" : "message-quick-reaction"} onClick={() => void toggleMessageReaction(message.id, emoji)} aria-label={"React " + emoji}>{emoji}</button>; })}</div></div>
              {activeMessageMenu === message.id && <div className="message-context-menu" role="menu" style={messageMenuPosition ? { position: "fixed", top: messageMenuPosition.top, left: messageMenuPosition.left, right: "auto", bottom: "auto" } : undefined} onPointerDown={(event) => event.stopPropagation()}>
                <div className="message-menu-reactions">{QUICK_REACTIONS.map((emoji) => { const mine = messageReactions.some((item) => item.user_id === user.id && item.reaction === emoji); return <button type="button" key={emoji} className={mine ? "is-active" : ""} onClick={() => { void toggleMessageReaction(message.id, emoji); setActiveMessageMenu(null); }} aria-label={"React " + emoji}>{emoji}</button>; })}</div>
                <button type="button" role="menuitem" title="Reply" aria-label="Reply" onClick={() => { beginReply(message); setActiveMessageMenu(null); }}><Reply size={17}/><span>Reply</span></button>
                {message.body && <button type="button" role="menuitem" title="Copy message" onClick={() => void copyMessage(message)}><Copy size={17}/><span>Copy message</span></button>}
                <button type="button" role="menuitem" title={message.pinned_at ? "Unpin message" : "Pin message"} onClick={() => void togglePinMessage(message)}><Pin size={17}/><span>{message.pinned_at ? "Unpin message" : "Pin message"}</span></button>
                 <button type="button" role="menuitem" title={savedMessageIds.includes(message.id) ? "Remove from Saved" : "Save message"} onClick={() => { void toggleSaveMessage(message); setActiveMessageMenu(null); }}><Bookmark size={17}/><span>{savedMessageIds.includes(message.id) ? "Remove from Saved" : "Save message"}</span></button>
                {message.sender_id === user.id && !message.deleted_at && <button type="button" role="menuitem" className="is-danger" title="Delete for everyone" onClick={() => void deleteMessageForEveryone(message)}><Trash2 size={17}/><span>Delete for everyone</span></button>}
                
              </div>}
              {groupedReactions.length > 0 && <div className="message-reaction-summary">{groupedReactions.map((emoji) => <button type="button" key={emoji} className={messageReactions.some((item) => item.user_id === user.id && item.reaction === emoji) ? "message-reaction-count is-active" : "message-reaction-count"} onClick={() => void toggleMessageReaction(message.id, emoji)}>{emoji} {messageReactions.filter((item) => item.reaction === emoji).length}</button>)}</div>}
              <div className="message-meta"><time>{new Date(message.created_at).toLocaleString()}</time>{message.edited_at && <small>Edited</small>}{message.sender_id === user.id && <span className={message.read_at ? "message-receipt is-read" : "message-receipt"} aria-label={message.read_at ? "Read" : "Sent"} title={message.read_at ? "Read" : "Sent"}>{message.read_at ? <CheckCheck size={14} aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}<small>{message.read_at ? "Read" : "Sent"}</small></span>}</div>
            </article>;
          })}</div>
          {showLatestButton && <button className="messages-latest-button" type="button" onClick={() => { shouldStickToLatestRef.current = true; timelineRef.current?.scrollTo({ top: timelineRef.current.scrollHeight, behavior: "smooth" }); setShowLatestButton(false); }}><ArrowDown size={15} aria-hidden="true" /> Latest message</button>}
          {replyTo && <div className="messages-reply-composer"><div><strong>Replying to {replyTo.sender_id === user.id ? "yourself" : peer?.display_name || "member"}</strong><span>{replyTo.deleted_at ? "Deleted message" : (replyTo.body || replyTo.attachment_name || (replyTo.message_type === "voice" ? "Voice message" : replyTo.message_type === "image" ? "Photo" : replyTo.message_type === "video" ? "Video" : "Attachment")).slice(0, 140)}</span></div><button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply"><X size={16} aria-hidden="true" /></button></div>}
          <form className="messages-composer" onSubmit={(event) => void sendMessage(event)}>
            <input ref={fileInputRef} type="file" hidden accept="image/*,video/*,audio/*,.heic,.heif,.3gp,.3ga,.amr,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt,.rtf" onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) void sendAttachment(file); event.currentTarget.value = ""; }} />
            <input ref={cameraInputRef} type="file" hidden accept="image/*" capture="environment" onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) void sendAttachment(file); event.currentTarget.value = ""; }} />
            {communityEmojis.length > 0 && <div className="messages-community-emojis" aria-label="Strimmer custom emojis">{communityEmojis.map((emoji) => <button type="button" key={emoji.id} title={emoji.title} aria-label={"Insert " + emoji.title} onClick={() => setDraft((current) => current + emoji.title)}><img src={emoji.preview_url} alt="" /><span>{emoji.title}</span></button>)}</div>}
            {communityStickers.length > 0 && <div className="messages-community-stickers" aria-label="Strimmer stickers">{communityStickers.map((sticker) => <button type="button" key={sticker.id} title={"Send " + sticker.title} disabled={sending} onClick={() => void sendCommunitySticker(sticker)}><img src={sticker.preview_url} alt={sticker.title} /></button>)}</div>}
            <div className="messages-voice-access" role="group" aria-label="Voice message replay setting"><span>Voice privacy</span><button type="button" className={voiceAccessMode === "listen_once" ? "is-active" : ""} onClick={() => setVoiceAccessMode("listen_once")} aria-pressed={voiceAccessMode === "listen_once"}>🔒 Listen once</button><button type="button" className={voiceAccessMode === "replayable" ? "is-active" : ""} onClick={() => setVoiceAccessMode("replayable")} aria-pressed={voiceAccessMode === "replayable"}>↻ Replayable</button></div><textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={5000} rows={2} placeholder="Write a message…" aria-label="Write a message" onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (draft.trim() && !sending) event.currentTarget.form?.requestSubmit(); } }} />
            <div className="messages-composer-tools"><button type="button" className="icon-button" onClick={() => fileInputRef.current?.click()} disabled={uploadingMedia || sending} aria-label="Attach photo, video or document" title="Attach"><Paperclip size={21}/></button><button type="button" className="icon-button" onClick={() => cameraInputRef.current?.click()} disabled={uploadingMedia || sending} aria-label="Take a photo" title="Camera"><Camera size={21}/></button><button type="button" className={recording ? "icon-button is-recording" : "icon-button"} onClick={() => void toggleVoiceRecording()} disabled={uploadingMedia || sending} aria-label={recording ? "Stop and send voice message" : "Record voice message"} title={recording ? "Stop and send" : "Voice message"}>{recording ? <Square size={18}/> : <Mic size={21}/>}</button><button className="icon-button messages-send-button" type="submit" disabled={sending || uploadingMedia || !draft.trim()} aria-label={sending ? "Sending message" : "Send message"} title="Send message · Enter">{sending || uploadingMedia ? <RefreshCw size={19} className="spin-icon" /> : <Send size={19} />}</button></div>
          </form>
        </> : null}
      </section>
    </div>
  </main>;
}
