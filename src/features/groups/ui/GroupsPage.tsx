import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Users, Plus, Search, MessageCircle, Send, Crown, X, Hash, UserRound, RefreshCw, Pin, Megaphone, ShieldCheck, UserMinus, ArrowLeft, CalendarDays, Vote, MapPin, Clock, Paperclip, Download, Trash2, FileText, Image as ImageIcon, Film, Settings, LogOut, Flag } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import "./GroupsPage.css";

type Group = { id: string; name: string; description: string; created_by: string; created_at: string; is_public: boolean; group_type: string; category: string; members?: number; joined?: boolean; creator_name?: string; join_request_status?: string };
type GroupMessage = { id: string; group_id: string; sender_id: string; body: string; created_at: string; sender_name?: string; message_type?: string; pinned_at?: string | null; reactions?: { user_id: string; reaction: string }[] };
type GroupMember = { user_id: string; role: string; display_name: string; username: string; posting_restricted_until: string | null };
type GroupEvent = { id: string; title: string; details: string; starts_at: string; location: string; created_by: string };
type GroupPoll = { id: string; question: string; options: string[]; closes_at: string | null; created_by: string; votes?: { option_index: number; user_id: string }[] };
type GroupFile = { id: string; group_id: string; uploaded_by: string; file_name: string; mime_type: string; file_size: number; storage_path: string; created_at: string };
type GroupReport = { id: string; message_id: string; reported_user_id: string; reporter_id: string; reason: string; details: string | null; status: string; created_at: string; reporter_name?: string; reported_name?: string };
type GroupActivity = { id: string; actor_id: string; action: string; target_user_id: string | null; details: Record<string, any>; created_at: string; actor_name?: string; target_name?: string };
type GroupJoinRequest = { id: string; group_id: string; user_id: string; message: string | null; status: string; created_at: string; display_name?: string; username?: string };

export function GroupsPage({ user }: { user: User }) {
  const navigate = useNavigate();
  const { groupId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const chatMode = Boolean(groupId);
  const [groups, setGroups] = useState<Group[]>([]);
  const [active, setActive] = useState<Group | null>(null);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [activeTab, setActiveTab] = useState<"chat" | "pinned" | "members" | "events" | "polls" | "files" | "settings" | "reports" | "activity" | "requests">("chat");
  const [reports, setReports] = useState<GroupReport[]>([]);
  const [groupActivity, setGroupActivity] = useState<GroupActivity[]>([]);
  const [joinRequests, setJoinRequests] = useState<GroupJoinRequest[]>([]);
  const [events, setEvents] = useState<GroupEvent[]>([]);
  const [polls, setPolls] = useState<GroupPoll[]>([]);
  const [groupFiles, setGroupFiles] = useState<GroupFile[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [eventTitle, setEventTitle] = useState("");
  const [eventDetails, setEventDetails] = useState("");
  const [eventWhen, setEventWhen] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState("");
  const [creatingWorkspaceItem, setCreatingWorkspaceItem] = useState(false);
  const [announcementMode, setAnnouncementMode] = useState(false);
  const [myRole, setMyRole] = useState("member");
  const [groupCount, setGroupCount] = useState(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [settingsName, setSettingsName] = useState("");
  const [settingsDescription, setSettingsDescription] = useState("");
  const [savingGroupSettings, setSavingGroupSettings] = useState(false);
  const [inviteExpiry, setInviteExpiry] = useState("7");
  const [inviteLink, setInviteLink] = useState("");
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [redeemingInvite, setRedeemingInvite] = useState(false);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sortOrder, setSortOrder] = useState<"popular" | "newest">("popular");
  const [createCategory, setCreateCategory] = useState("General");
  const [createIsPublic, setCreateIsPublic] = useState(true);
  const [notice, setNotice] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const db = supabase as any;
      const [{ data: rows, error: groupError }, { data: mine, error: memberError }, { data: myRequests, error: requestError }, { count, error: countError }] = await Promise.all([
        db.from("strimmer_groups").select("id,name,description,created_by,created_at,is_public,group_type,category").order("created_at", { ascending: false }).limit(100),
        db.from("strimmer_group_members").select("group_id,role").eq("user_id", user.id),
        db.from("strimmer_group_join_requests").select("group_id,status").eq("user_id", user.id).order("created_at", { ascending: true }),
        db.from("strimmer_groups").select("id", { count: "exact", head: true }).eq("created_by", user.id)
      ]);
      if (groupError) throw groupError; if (memberError) throw memberError; if (requestError) throw requestError; if (countError) throw countError;
      const list = (rows || []) as Group[];
      const creatorIds = [...new Set(list.map((item) => item.created_by))];
      const ids = list.map((item) => item.id);
      const [{ data: profiles }, { data: roster }] = await Promise.all([
        creatorIds.length ? db.from("profiles").select("id,display_name,username").in("id", creatorIds) : Promise.resolve({ data: [] }),
        ids.length ? db.from("strimmer_group_members").select("group_id").in("group_id", ids) : Promise.resolve({ data: [] })
      ]);
      const profileMap = new Map<string, string>((profiles || []).map((p: any): [string, string] => [String(p.id), String(p.display_name || p.username || "Strimmer member")]));
      const counts = new Map<string, number>();
      (roster || []).forEach((row: any) => counts.set(row.group_id, (counts.get(row.group_id) || 0) + 1));
      const joined = new Set<string>((mine || []).map((item: any) => String(item.group_id)));
      const requestStatuses = new Map<string,string>((myRequests || []).map((item: any) => [String(item.group_id), String(item.status)]));
      setGroupCount(Number(count || 0));
      setGroups(list.map((item) => ({ ...item, creator_name: profileMap.get(item.created_by) || "Strimmer member", members: counts.get(item.id) || 0, joined: joined.has(item.id), join_request_status: requestStatuses.get(item.id) })));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load groups."); }
    finally { setLoading(false); }
  }, [user.id]);

  const loadMessages = useCallback(async (groupId: string) => {
    const db = supabase as any;
    const { data, error: messageError } = await db.from("strimmer_group_messages").select("id,group_id,sender_id,body,created_at,message_type,pinned_at").eq("group_id", groupId).order("created_at", { ascending: true }).limit(100);
    if (messageError) { setError(messageError.message); return; }
    const rows = (data || []) as GroupMessage[];
    const senders = [...new Set(rows.map((row) => row.sender_id))];
    const [{ data: profiles }, { data: reactions, error: reactionError }] = await Promise.all([
      senders.length ? db.from("profiles").select("id,display_name,username").in("id", senders) : Promise.resolve({ data: [] }),
      rows.length ? db.from("strimmer_group_message_reactions").select("message_id,user_id,reaction").in("message_id", rows.map((row) => row.id)) : Promise.resolve({ data: [], error: null })
    ]);
    if (reactionError) { setError(reactionError.message); return; }
    const map = new Map<string, string>((profiles || []).map((p: any): [string, string] => [String(p.id), String(p.display_name || p.username || "Member")]));
    setMessages(rows.map((row) => ({ ...row, sender_name: map.get(row.sender_id) || "Member", reactions: (reactions || []).filter((reaction: any) => reaction.message_id === row.id) })));
  }, []);

  useEffect(() => {
    const token = searchParams.get("invite");
    if (!token || redeemingInvite) return;
    setRedeemingInvite(true); setError("");
    void (async () => {
      const { data, error: inviteError } = await (supabase as any).rpc("strimmer_redeem_group_invite", { invite_token: token });
      if (inviteError) { setError(inviteError.message || "This group invitation is invalid or expired."); setRedeemingInvite(false); return; }
      const targetId = typeof data === "string" ? data : data?.group_id;
      if (!targetId) { setError("This group invitation could not be used."); setRedeemingInvite(false); return; }
      setSearchParams((current) => { const next = new URLSearchParams(current); next.delete("invite"); return next; }, { replace: true });
      setRedeemingInvite(false);
      navigate("/groups/" + targetId + "/messages", { replace: true });
    })();
  }, [searchParams, setSearchParams, redeemingInvite, navigate]);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!groupId || !groups.length) { if (!groupId) setActive(null); return; }
    const target = groups.find((group) => group.id === groupId);
    if (!target) { setError("This group is unavailable or you are not a member."); navigate("/groups", { replace: true }); return; }
    if (!target.joined) { setError("Join this group before opening its messages."); navigate("/groups", { replace: true }); return; }
    setActive(target);
    setSettingsName(target.name);
    setSettingsDescription(target.description || "");
    void (async () => {
      const { data: own } = await (supabase as any).from("strimmer_group_members").select("role").eq("group_id", target.id).eq("user_id", user.id).maybeSingle();
      setMyRole(own?.role || "member");
    })();
  }, [groupId, groups, navigate, user.id]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);
  const loadMembers = useCallback(async (id: string) => {
    const db = supabase as any;
    const { data, error: rosterError } = await db.from("strimmer_group_members").select("user_id,role,posting_restricted_until").eq("group_id", id).order("joined_at", { ascending: true });
    if (rosterError) { setError(rosterError.message); return; }
    const ids = (data || []).map((row: any) => row.user_id);
    const { data: profiles } = ids.length ? await db.from("profiles").select("id,display_name,username").in("id", ids) : { data: [] };
    const byId = new Map<string, any>((profiles || []).map((p: any) => [String(p.id), p]));
    setMembers((data || []).map((row: any) => ({ user_id: row.user_id, role: row.role, display_name: byId.get(row.user_id)?.display_name || "Strimmer member", username: byId.get(row.user_id)?.username || "", posting_restricted_until: row.posting_restricted_until || null })));
  }, []);
  useEffect(() => { if (active && activeTab === "members") void loadMembers(active.id); }, [active?.id, activeTab, loadMembers]);
  const loadActivity = useCallback(async (id: string) => {
    const db = supabase as any;
    const { data, error: activityError } = await db.from("strimmer_group_activity").select("id,actor_id,action,target_user_id,details,created_at").eq("group_id", id).order("created_at", { ascending: false }).limit(100);
    if (activityError) { setError(activityError.message); return; }
    const ids = [...new Set((data || []).flatMap((row: any) => [row.actor_id, row.target_user_id].filter(Boolean)))];
    const { data: profiles } = ids.length ? await db.from("profiles").select("id,display_name,username").in("id", ids) : { data: [] };
    const names = new Map<string,string>((profiles || []).map((p:any):[string,string] => [String(p.id),String(p.display_name || p.username || "Member")]));
    setGroupActivity((data || []).map((row:any) => ({ ...row, actor_name:names.get(row.actor_id) || "Member", target_name:row.target_user_id ? names.get(row.target_user_id) || "Member" : undefined })));
  }, []);
  const logGroupActivity = async (groupId: string, action: string, targetUserId: string | null, details: Record<string, any> = {}) => {
    const { error: logError } = await (supabase as any).from("strimmer_group_activity").insert({ group_id: groupId, actor_id: user.id, action, target_user_id: targetUserId, details });
    if (logError) console.warn("Group activity log failed:", logError.message);
  };
  useEffect(() => { if (active && activeTab === "activity" && ["owner","admin"].includes(myRole)) void loadActivity(active.id); }, [active?.id, activeTab, myRole, loadActivity]);

  const loadJoinRequests = useCallback(async (id: string) => {
    const db = supabase as any;
    const { data, error: requestError } = await db.from("strimmer_group_join_requests").select("id,group_id,user_id,message,status,created_at").eq("group_id", id).eq("status", "pending").order("created_at", { ascending: true });
    if (requestError) { setError(requestError.message); return; }
    const ids = [...new Set((data || []).map((row:any) => row.user_id))];
    const { data: profiles } = ids.length ? await db.from("profiles").select("id,display_name,username").in("id", ids) : { data: [] };
    const profileMap = new Map<string,any>((profiles || []).map((p:any) => [String(p.id),p]));
    setJoinRequests((data || []).map((row:any) => ({ ...row, display_name:profileMap.get(row.user_id)?.display_name || "Strimmer member", username:profileMap.get(row.user_id)?.username || "" })));
  }, []);
  useEffect(() => { if (active && activeTab === "requests" && ["owner","admin"].includes(myRole)) void loadJoinRequests(active.id); }, [active?.id, activeTab, myRole, loadJoinRequests]);

  const loadReports = useCallback(async (id: string) => {
    const db = supabase as any;
    const { data, error: reportError } = await db.from("strimmer_group_message_reports").select("id,message_id,reported_user_id,reporter_id,reason,details,status,created_at").eq("group_id", id).order("created_at", { ascending: false }).limit(100);
    if (reportError) { setError(reportError.message); return; }
    const ids = [...new Set((data || []).flatMap((row: any) => [row.reporter_id, row.reported_user_id]))];
    const { data: profiles } = ids.length ? await db.from("profiles").select("id,display_name,username").in("id", ids) : { data: [] };
    const names = new Map<string,string>((profiles || []).map((p:any):[string,string] => [String(p.id),String(p.display_name || p.username || "Member")]));
    setReports((data || []).map((row:any) => ({ ...row, reporter_name:names.get(row.reporter_id) || "Member", reported_name:names.get(row.reported_user_id) || "Member" })));
  }, []);
  useEffect(() => { if (active && activeTab === "reports" && ["owner","admin"].includes(myRole)) void loadReports(active.id); }, [active?.id, activeTab, myRole, loadReports]);
  const loadGroupFiles = useCallback(async (id: string) => {
    const { data, error: loadError } = await (supabase as any).from("strimmer_group_files").select("id,group_id,uploaded_by,file_name,mime_type,file_size,storage_path,created_at").eq("group_id", id).order("created_at", { ascending: false });
    if (loadError) { setError(loadError.message); return; }
    setGroupFiles((data || []) as GroupFile[]);
  }, []);
  const loadEvents = useCallback(async (id: string) => {
    const { data, error: loadError } = await (supabase as any).from("strimmer_group_events").select("id,title,details,starts_at,location,created_by").eq("group_id", id).order("starts_at", { ascending: true });
    if (loadError) { setError(loadError.message); return; }
    setEvents((data || []) as GroupEvent[]);
  }, []);
  const loadPolls = useCallback(async (id: string) => {
    const db = supabase as any;
    const { data, error: loadError } = await db.from("strimmer_group_polls").select("id,question,options,closes_at,created_by").eq("group_id", id).order("created_at", { ascending: false });
    if (loadError) { setError(loadError.message); return; }
    const rows = (data || []) as GroupPoll[];
    if (!rows.length) { setPolls([]); return; }
    const { data: votes, error: voteError } = await db.from("strimmer_group_poll_votes").select("poll_id,user_id,option_index").in("poll_id", rows.map((row) => row.id));
    if (voteError) { setError(voteError.message); return; }
    setPolls(rows.map((row) => ({ ...row, votes: (votes || []).filter((vote: any) => vote.poll_id === row.id) })));
  }, []);
  useEffect(() => { if (!active) return; if (activeTab === "events") void loadEvents(active.id); if (activeTab === "polls") void loadPolls(active.id); if (activeTab === "files") void loadGroupFiles(active.id); }, [active?.id, activeTab, loadEvents, loadPolls, loadGroupFiles]);
  useEffect(() => {
    if (!active) return;
    const channel = (supabase as any).channel("groups-page-" + active.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "strimmer_group_messages", filter: "group_id=eq." + active.id }, () => { void loadMessages(active.id); })
      .subscribe();
    void loadMessages(active.id);
    return () => { void (supabase as any).removeChannel(channel); };
  }, [active?.id, loadMessages]);

  const categories = useMemo(() => ["All", ...Array.from(new Set(groups.map((item) => item.category || "General"))).sort((a, b) => a.localeCompare(b))], [groups]);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = groups.filter((item) => {
      const matchesCategory = selectedCategory === "All" || (item.category || "General") === selectedCategory;
      const searchable = [item.name, item.description, item.category, item.creator_name].join(" ").toLowerCase();
      return matchesCategory && (!needle || searchable.includes(needle));
    });
    return filtered.sort((a, b) => sortOrder === "popular" ? (b.members || 0) - (a.members || 0) || Date.parse(b.created_at) - Date.parse(a.created_at) : Date.parse(b.created_at) - Date.parse(a.created_at));
  }, [groups, query, selectedCategory, sortOrder]);

  async function createGroup(event: FormEvent) {
    event.preventDefault();
    if (groupCount >= 50) { setError("You have reached your limit of 50 groups."); return; }
    if (name.trim().length < 3) { setError("Group names must contain at least 3 characters."); return; }
    setSending(true); setError("");
    try {
      const db = supabase as any;
      const { data, error: createError } = await db.from("strimmer_groups").insert({ name: name.trim(), description: description.trim(), created_by: user.id, is_public: createIsPublic, group_type: "community", category: createCategory }).select("id,name,description,created_by,created_at,is_public,group_type,category").single();
      if (createError) throw createError;
      const { error: ownerError } = await db.from("strimmer_group_members").insert({ group_id: data.id, user_id: user.id, role: "owner" });
      if (ownerError) throw ownerError;
      setName(""); setDescription(""); setCreateCategory("General"); setCreateIsPublic(true); setShowCreate(false);
      await refresh();
      navigate(`/groups/${data.id}/messages`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not create your group."); }
    finally { setSending(false); }
  }

  async function joinGroup(group: Group) {
    setError(""); setNotice("");
    if (!group.is_public) {
      const { error: requestError } = await (supabase as any).from("strimmer_group_join_requests").insert({ group_id: group.id, user_id: user.id, status: "pending" });
      if (requestError) { setError(requestError.code === "23505" ? "Your request is already pending." : requestError.message); return; }
      setNotice("Your request was sent. You can enter this private group after an admin approves it.");
      await refresh();
      return;
    }
    const { error: joinError } = await (supabase as any).from("strimmer_group_members").insert({ group_id: group.id, user_id: user.id, role: "member" });
    if (joinError && joinError.code !== "23505") { setError(joinError.message); return; }
    await refresh();
    navigate(`/groups/${group.id}/messages`);
  }

  async function reviewJoinRequest(request: GroupJoinRequest, decision: "approved" | "rejected") {
    if (!active || !["owner","admin"].includes(myRole)) return;
    if (decision === "approved") {
      const { error: memberError } = await (supabase as any).from("strimmer_group_members").insert({ group_id: active.id, user_id: request.user_id, role: "member" });
      if (memberError && memberError.code !== "23505") { setError(memberError.message); return; }
    }
    const { error: updateError } = await (supabase as any).from("strimmer_group_join_requests").update({ status: decision, reviewed_by: user.id, reviewed_at: new Date().toISOString() }).eq("id", request.id).eq("status", "pending");
    if (updateError) { setError(updateError.message); return; }
    await logGroupActivity(active.id, decision === "approved" ? "join_request_approved" : "join_request_rejected", request.user_id, {});
    await loadJoinRequests(active.id);
    await refresh();
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!active || !body || sending) return;
    setSending(true); setError("");
    try {
      const { error: sendError } = await (supabase as any).from("strimmer_group_messages").insert({ group_id: active.id, sender_id: user.id, body, message_type: announcementMode && ["owner", "admin"].includes(myRole) ? "announcement" : "text" });
      if (sendError) throw sendError;
      setDraft(""); setAnnouncementMode(false);
      await loadMessages(active.id);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Message could not be sent."); }
    finally { setSending(false); }
  }

  async function toggleMessageReaction(message: GroupMessage, reaction: string) {
    if (!active) return;
    const current = message.reactions?.find((item) => item.user_id === user.id);
    const db = supabase as any;
    if (current?.reaction === reaction) {
      const { error: removeError } = await db.from("strimmer_group_message_reactions").delete().eq("message_id", message.id).eq("user_id", user.id);
      if (removeError) { setError(removeError.message); return; }
    } else {
      if (current) {
        const { error: clearError } = await db.from("strimmer_group_message_reactions").delete().eq("message_id", message.id).eq("user_id", user.id);
        if (clearError) { setError(clearError.message); return; }
      }
      const { error: addError } = await db.from("strimmer_group_message_reactions").insert({ message_id: message.id, user_id: user.id, reaction });
      if (addError) { setError(addError.message); return; }
    }
    await loadMessages(active.id);
  }

  async function togglePin(message: GroupMessage) {
    if (!active || !["owner", "admin"].includes(myRole)) return;
    const { error: pinError } = await (supabase as any).from("strimmer_group_messages").update({ pinned_at: message.pinned_at ? null : new Date().toISOString() }).eq("id", message.id).eq("group_id", active.id);
    if (pinError) { setError(pinError.message); return; }
    await loadMessages(active.id);
  }

  async function createEvent(event: FormEvent) {
    event.preventDefault();
    if (!active || !["owner", "admin"].includes(myRole) || !eventTitle.trim() || !eventWhen) return;
    setCreatingWorkspaceItem(true); setError("");
    const { error: createError } = await (supabase as any).from("strimmer_group_events").insert({ group_id: active.id, created_by: user.id, title: eventTitle.trim(), details: eventDetails.trim(), starts_at: new Date(eventWhen).toISOString(), location: eventLocation.trim() });
    setCreatingWorkspaceItem(false);
    if (createError) { setError(createError.message); return; }
    setEventTitle(""); setEventDetails(""); setEventWhen(""); setEventLocation("");
    await loadEvents(active.id);
  }

  async function createPoll(event: FormEvent) {
    event.preventDefault();
    if (!active || !["owner", "admin"].includes(myRole) || !pollQuestion.trim()) return;
    const options = [...new Set(pollOptions.split("\n").map((value) => value.trim()).filter(Boolean))];
    if (options.length < 2 || options.length > 8) { setError("A poll needs between 2 and 8 different options."); return; }
    setCreatingWorkspaceItem(true); setError("");
    const { error: createError } = await (supabase as any).from("strimmer_group_polls").insert({ group_id: active.id, created_by: user.id, question: pollQuestion.trim(), options });
    setCreatingWorkspaceItem(false);
    if (createError) { setError(createError.message); return; }
    setPollQuestion(""); setPollOptions("");
    await loadPolls(active.id);
  }

  async function votePoll(poll: GroupPoll, optionIndex: number) {
    if (!active || poll.votes?.some((vote) => vote.user_id === user.id) || (poll.closes_at && new Date(poll.closes_at).getTime() <= Date.now())) return;
    const { error: voteError } = await (supabase as any).from("strimmer_group_poll_votes").insert({ poll_id: poll.id, user_id: user.id, option_index: optionIndex });
    if (voteError) { setError(voteError.code === "23505" ? "You have already voted in this poll." : voteError.message); return; }
    await loadPolls(active.id);
  }

  async function uploadGroupFile(file?: File) {
    if (!active || !file || uploadingFile) return;
    if (file.size > 100 * 1024 * 1024) { setError("Files must be 100 MB or smaller."); return; }
    setUploadingFile(true); setError("");
    const safeName = file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-100) || "shared-file";
    const path = active.id + "/" + crypto.randomUUID() + "-" + safeName;
    try {
      const { error: uploadError } = await supabase.storage.from("strimmer-group-files").upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
      if (uploadError) throw uploadError;
      const { error: recordError } = await (supabase as any).from("strimmer_group_files").insert({ group_id: active.id, uploaded_by: user.id, file_name: file.name, mime_type: file.type || "application/octet-stream", file_size: file.size, storage_path: path });
      if (recordError) { await supabase.storage.from("strimmer-group-files").remove([path]); throw recordError; }
      await loadGroupFiles(active.id);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "File upload failed."); }
    finally { setUploadingFile(false); if (fileInputRef.current) fileInputRef.current.value = ""; }
  }

  async function openGroupFile(item: GroupFile) {
    const { data, error: urlError } = await supabase.storage.from("strimmer-group-files").createSignedUrl(item.storage_path, 60 * 60, { download: item.file_name });
    if (urlError || !data?.signedUrl) { setError(urlError?.message || "Could not open this file."); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function deleteGroupFile(item: GroupFile) {
    if (!active || (item.uploaded_by !== user.id && !["owner", "admin"].includes(myRole))) return;
    if (!window.confirm("Delete " + item.file_name + " from this group?")) return;
    const { error: removeError } = await supabase.storage.from("strimmer-group-files").remove([item.storage_path]);
    if (removeError) { setError(removeError.message); return; }
    const { error: rowError } = await (supabase as any).from("strimmer_group_files").delete().eq("id", item.id).eq("group_id", active.id);
    if (rowError) { setError(rowError.message); return; }
    await loadGroupFiles(active.id);
  }

  async function createGroupInvite() {
    if (!active || !["owner", "admin"].includes(myRole) || creatingInvite) return;
    setCreatingInvite(true); setError("");
    const days = Math.max(1, Math.min(30, Number(inviteExpiry) || 7));
    const token = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
    const { error: createError } = await (supabase as any).from("strimmer_group_invites").insert({ group_id: active.id, created_by: user.id, token, expires_at: expiresAt, max_uses: 100 });
    setCreatingInvite(false);
    if (createError) { setError(createError.message); return; }
    const link = window.location.origin + "/groups?invite=" + encodeURIComponent(token);
    setInviteLink(link);
    try { await navigator.clipboard.writeText(link); } catch { /* link remains available to copy manually */ }
  }

  async function copyGroupInvite() {
    if (!inviteLink) return;
    try { await navigator.clipboard.writeText(inviteLink); } catch { setError("Copy was blocked. Select and copy the invitation link."); }
  }

  async function saveGroupSettings(event: FormEvent) {
    event.preventDefault();
    if (!active || !["owner", "admin"].includes(myRole) || settingsName.trim().length < 3) return;
    setSavingGroupSettings(true); setError("");
    const { data, error: saveError } = await (supabase as any).from("strimmer_groups").update({ name: settingsName.trim(), description: settingsDescription.trim() }).eq("id", active.id).select("id,name,description,created_by,created_at,is_public,group_type,category").single();
    setSavingGroupSettings(false);
    if (saveError) { setError(saveError.message); return; }
    await logGroupActivity(active.id, "group_settings_updated", null, { group_name: data.name });
    setActive((current) => current ? { ...current, ...data } : current);
    await refresh();
  }

  async function leaveGroup() {
    if (!active || myRole === "owner") return;
    if (!window.confirm("Leave " + active.name + "? You will need to join again to access its messages and files.")) return;
    const { error: leaveError } = await (supabase as any).from("strimmer_group_members").delete().eq("group_id", active.id).eq("user_id", user.id);
    if (leaveError) { setError(leaveError.message); return; }
    navigate("/groups", { replace: true });
    await refresh();
  }

  async function changeMemberRole(member: GroupMember, role: "admin" | "member") {
    if (!active || myRole !== "owner" || member.user_id === user.id) return;
    const { error: roleError } = await (supabase as any).from("strimmer_group_members").update({ role }).eq("group_id", active.id).eq("user_id", member.user_id);
    if (roleError) { setError(roleError.message); return; }
    await logGroupActivity(active.id, role === "admin" ? "member_promoted_to_admin" : "member_role_changed", member.user_id, { role });
    await loadMembers(active.id);
  }

  async function setMemberPostingRestriction(member: GroupMember, hours: number | null) {
    if (!active || !["owner", "admin"].includes(myRole) || member.role !== "member" || member.user_id === user.id) return;
    const restrictedUntil = hours === null ? null : new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
    const { error: restrictionError } = await (supabase as any).from("strimmer_group_members").update({ posting_restricted_until: restrictedUntil, posting_restriction_reason: restrictedUntil ? "Group moderation" : null }).eq("group_id", active.id).eq("user_id", member.user_id);
    if (restrictionError) { setError(restrictionError.message); return; }
    await logGroupActivity(active.id, restrictedUntil ? "member_posting_restricted" : "member_posting_restored", member.user_id, { restricted_until: restrictedUntil });
    await loadMembers(active.id);
  }

  async function reportGroupMessage(message: GroupMessage) {
    if (!active || message.sender_id === user.id) return;
    const reason = window.prompt("Why are you reporting this message?\nEnter: Spam, Harassment, Hate speech, Scam, or Other");
    if (!reason?.trim()) return;
    const details = window.prompt("Add any extra details (optional).") || "";
    const { error: reportError } = await (supabase as any).from("strimmer_group_message_reports").insert({ group_id: active.id, message_id: message.id, reporter_id: user.id, reported_user_id: message.sender_id, reason: reason.trim().slice(0,80), details: details.trim().slice(0,1000) || null });
    if (reportError) { setError(reportError.code === "23505" ? "You have already reported this message." : reportError.message); return; }
    setError("Report submitted to the group moderators.");
  }

  async function updateReportStatus(report: GroupReport, status: "reviewed" | "dismissed") {
    if (!active || !["owner","admin"].includes(myRole)) return;
    const { error: updateError } = await (supabase as any).from("strimmer_group_message_reports").update({ status, reviewed_by: user.id, reviewed_at: new Date().toISOString() }).eq("id", report.id).eq("group_id", active.id);
    if (updateError) { setError(updateError.message); return; }
    await logGroupActivity(active.id, status === "reviewed" ? "message_report_reviewed" : "message_report_dismissed", report.reported_user_id, { report_id: report.id, reason: report.reason });
    await loadReports(active.id);
  }

  async function removeMember(member: GroupMember) {
    if (!active || !["owner", "admin"].includes(myRole) || member.user_id === user.id) return;
    if (!window.confirm(`Remove ${member.display_name} from ${active.name}?`)) return;
    const { error: removeError } = await (supabase as any).from("strimmer_group_members").delete().eq("group_id", active.id).eq("user_id", member.user_id);
    if (removeError) { setError(removeError.message); return; }
    await logGroupActivity(active.id, "member_removed", member.user_id, { display_name: member.display_name });
    await loadMembers(active.id); await refresh();
  }

  return <main className={"groups-page" + (chatMode ? " is-chat" : "")}>
    <header className="groups-page-head">
      <div className="groups-page-mark"><Users size={25}/></div>
      <div><span className="groups-eyebrow">BUILD YOUR CIRCLE</span><h1>Strimmer Groups</h1><p>Find your people. Share ideas. Build something together.</p></div>
      <button className="groups-create-button" type="button" disabled={groupCount >= 50} onClick={() => setShowCreate(true)}><Plus size={18}/> Create group <small>{groupCount}/50</small></button>
    </header>
    <div className="groups-page-layout">
      <section className="groups-directory-panel">
        <div className="groups-directory-top"><div><h2><Hash size={18}/> Discover groups</h2><small>{groups.length} communities · {50 - groupCount} creation slots left</small></div><button className="groups-refresh" type="button" onClick={() => void refresh()} aria-label="Refresh groups"><RefreshCw size={17}/></button></div>
        <label className="groups-search"><Search size={17}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by group, topic or creator"/></label>
        <div className="groups-discovery-controls"><div className="groups-category-filters" aria-label="Filter groups by category">{categories.map((category) => <button type="button" key={category} className={selectedCategory === category ? "active" : ""} onClick={() => setSelectedCategory(category)}>{category}</button>)}</div><label className="groups-sort-control"><span>Sort</span><select value={sortOrder} onChange={(e) => setSortOrder(e.target.value === "newest" ? "newest" : "popular")}><option value="popular">Most popular</option><option value="newest">Newest</option></select></label></div>
        {loading ? <p className="groups-empty">Loading communities…</p> : visible.length ? <div className="groups-cards">{visible.map((group) => <article className={"groups-card" + (active?.id === group.id ? " selected" : "")} key={group.id}>
          <div className="groups-card-icon"><Users size={21}/></div><div className="groups-card-copy"><div className="groups-card-meta"><span className="groups-category-tag">{group.category || "General"}</span>{!group.is_public ? <span className="groups-private-tag"><ShieldCheck size={11}/> Private</span> : null}<small>{new Date(group.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</small></div><strong>{group.name}</strong><p>{group.description || "A Strimmer community group."}</p><small className="groups-card-footer"><span><UserRound size={12}/> {group.members || 0} members</span><span>Created by {group.creator_name}</span></small></div>
          {group.joined ? <button type="button" className="groups-action secondary" onClick={() => navigate(`/groups/${group.id}/messages`)}><MessageCircle size={15}/> Open</button> : group.is_public ? <button type="button" className="groups-action" onClick={() => void joinGroup(group)}><Plus size={15}/> Join</button> : <button type="button" className="groups-action" disabled={group.join_request_status === "pending"} onClick={() => void joinGroup(group)}>{group.join_request_status === "pending" ? <><Clock size={15}/> Requested</> : group.join_request_status === "rejected" ? <><RefreshCw size={15}/> Request again</> : <><ShieldCheck size={15}/> Request</>}</button>}
        </article>)}</div> : <p className="groups-empty">No groups found. Start the first community.</p>}
      </section>
      <section className="groups-chat-panel">
        {!active ? <div className="groups-chat-empty"><div><MessageCircle size={34}/></div><h2>Your group space</h2><p>Join a community or create your own to start a conversation.</p></div> : <>
          <div className="groups-chat-head"><button type="button" onClick={() => navigate("/groups")} aria-label="Back to groups"><ArrowLeft size={18}/></button><div className="groups-card-icon"><Users size={19}/></div><div><strong>{active.name}</strong><small>{active.members || 1} members · {myRole}</small></div><button type="button" onClick={() => setActiveTab("members")} aria-label="Group members"><Users size={18}/></button><button type="button" onClick={() => setActiveTab("settings")} aria-label="Group settings"><Settings size={18}/></button></div>
          <nav className="groups-workspace-tabs" aria-label="Group workspace"><button className={activeTab === "chat" ? "active" : ""} onClick={() => setActiveTab("chat")} type="button"><MessageCircle size={15}/> Chat</button><button className={activeTab === "pinned" ? "active" : ""} onClick={() => setActiveTab("pinned")} type="button"><Pin size={15}/> Pinned</button><button className={activeTab === "members" ? "active" : ""} onClick={() => setActiveTab("members")} type="button"><Users size={15}/> Members</button><button className={activeTab === "events" ? "active" : ""} onClick={() => setActiveTab("events")} type="button"><CalendarDays size={15}/> Events</button><button className={activeTab === "polls" ? "active" : ""} onClick={() => setActiveTab("polls")} type="button"><Vote size={15}/> Polls</button><button className={activeTab === "files" ? "active" : ""} onClick={() => setActiveTab("files")} type="button"><Paperclip size={15}/> Files</button>{["owner","admin"].includes(myRole) ? <><button className={activeTab === "requests" ? "active" : ""} onClick={() => setActiveTab("requests")} type="button"><UserRound size={15}/> Requests{joinRequests.length ? " (" + joinRequests.length + ")" : ""}</button><button className={activeTab === "reports" ? "active" : ""} onClick={() => setActiveTab("reports")} type="button"><Flag size={15}/> Reports</button><button className={activeTab === "activity" ? "active" : ""} onClick={() => setActiveTab("activity")} type="button"><Clock size={15}/> Activity</button></> : null}<button className={activeTab === "settings" ? "active" : ""} onClick={() => setActiveTab("settings")} type="button"><Settings size={15}/> Settings</button></nav>
          {activeTab === "requests" && ["owner","admin"].includes(myRole) ? <section className="groups-reports-panel"><div className="groups-settings-heading"><Users size={21}/><div><h3>Join requests</h3><p>Approve or decline people asking to join this private group.</p></div></div>{joinRequests.map((request) => <article className="groups-report-card" key={request.id}><div><strong>{request.display_name}</strong><small>{request.username ? "@" + request.username + " · " : ""}Requested {new Date(request.created_at).toLocaleString()}</small>{request.message ? <p>{request.message}</p> : null}</div><div className="groups-report-actions"><button type="button" onClick={() => void reviewJoinRequest(request,"approved")}>Approve</button><button type="button" onClick={() => void reviewJoinRequest(request,"rejected")}>Decline</button></div></article>)}{!joinRequests.length ? <p className="groups-empty">No pending requests.</p> : null}</section> : activeTab === "activity" && ["owner","admin"].includes(myRole) ? <section className="groups-reports-panel"><div className="groups-settings-heading"><Clock size={21}/><div><h3>Group activity</h3><p>Recent administrative and moderation actions in this group.</p></div></div>{groupActivity.map((item) => <article className="groups-report-card" key={item.id}><div><strong>{item.action.replaceAll("_"," ")}</strong><small>{item.actor_name}{item.target_name ? " · Target: " + item.target_name : ""} · {new Date(item.created_at).toLocaleString()}</small>{item.details?.group_name ? <p>Group renamed to {item.details.group_name}</p> : null}{item.details?.restricted_until ? <p>Restriction ends {new Date(item.details.restricted_until).toLocaleString()}</p> : null}{item.details?.reason ? <p>Reason: {item.details.reason}</p> : null}</div></article>)}{!groupActivity.length ? <p className="groups-empty">No administrative activity recorded yet.</p> : null}</section> : activeTab === "reports" && ["owner","admin"].includes(myRole) ? <section className="groups-reports-panel"><div className="groups-settings-heading"><Flag size={21}/><div><h3>Message reports</h3><p>Review reports submitted by group members.</p></div></div>{reports.map((report) => <article className="groups-report-card" key={report.id}><div><strong>{report.reason}</strong><small>Reported by {report.reporter_name} · About {report.reported_name} · {new Date(report.created_at).toLocaleString()}</small>{report.details ? <p>{report.details}</p> : null}<small>Message ID: {report.message_id}</small></div><div className="groups-report-actions"><span className={"groups-report-status "+report.status}>{report.status}</span>{report.status === "open" ? <><button type="button" onClick={() => void updateReportStatus(report,"reviewed")}>Mark reviewed</button><button type="button" onClick={() => void updateReportStatus(report,"dismissed")}>Dismiss</button></> : null}</div></article>)}{!reports.length ? <p className="groups-empty">No reports have been submitted.</p> : null}</section> : activeTab === "settings" ? <section className="groups-settings-panel">
            <div className="groups-settings-heading"><Settings size={21}/><div><h3>Group settings</h3><p>Manage your community details and membership.</p></div></div>
            {["owner","admin"].includes(myRole) ? <div className="groups-invite-box"><div><strong><Users size={16}/> Invite people</strong><small>Create a private invitation link. It expires automatically after your selected period.</small></div><div className="groups-invite-actions"><select aria-label="Invitation link expiry" value={inviteExpiry} onChange={(e) => setInviteExpiry(e.target.value)}><option value="1">1 day</option><option value="7">7 days</option><option value="14">14 days</option><option value="30">30 days</option></select><button type="button" disabled={creatingInvite} onClick={() => void createGroupInvite()}><Plus size={15}/>{creatingInvite ? "Creating…" : "Create invite link"}</button></div>{inviteLink ? <div className="groups-invite-result"><input readOnly value={inviteLink} aria-label="Group invitation link"/><button type="button" onClick={() => void copyGroupInvite()}>Copy link</button></div> : null}</div> : null}
            {["owner","admin"].includes(myRole) ? <form className="groups-tool-form groups-settings-form" onSubmit={saveGroupSettings}><label>Group name<input value={settingsName} onChange={(e) => setSettingsName(e.target.value)} minLength={3} maxLength={60} required/></label><label>Description<textarea value={settingsDescription} onChange={(e) => setSettingsDescription(e.target.value)} rows={4} maxLength={500}/></label><button type="submit" disabled={savingGroupSettings}>{savingGroupSettings ? "Saving…" : "Save changes"}</button></form> : <p className="groups-settings-readonly">Only group owners and admins can edit group details.</p>}
            <div className="groups-settings-membership"><div><strong>Membership</strong><small>{myRole === "owner" ? "You are the group owner. Transfer ownership before leaving." : "Leave this community at any time."}</small></div>{myRole !== "owner" ? <button type="button" onClick={() => void leaveGroup()}><LogOut size={16}/> Leave group</button> : <span><Crown size={16}/> Owner</span>}</div>
          </section> : activeTab === "files" ? <section className="groups-files-panel">
            <div className="groups-files-toolbar"><div><h3><Paperclip size={18}/> Shared group files</h3><small>Documents, photos, videos and other resources · 100 MB max per file</small></div><button type="button" disabled={uploadingFile} onClick={() => fileInputRef.current?.click()}><Plus size={16}/>{uploadingFile ? "Uploading…" : "Add file"}</button><input ref={fileInputRef} type="file" hidden onChange={(e) => void uploadGroupFile(e.target.files?.[0])}/></div>
            {groupFiles.length ? <div className="groups-file-list">{groupFiles.map((item) => { const image = item.mime_type.startsWith("image/"); const video = item.mime_type.startsWith("video/"); return <article className="groups-file-card" key={item.id}><div className="groups-file-icon">{image ? <ImageIcon size={20}/> : video ? <Film size={20}/> : <FileText size={20}/>}</div><div className="groups-file-copy"><strong>{item.file_name}</strong><small>{(item.file_size / (1024 * 1024)).toFixed(item.file_size < 1024 * 1024 ? 3 : 1)} MB · {new Date(item.created_at).toLocaleDateString()}</small></div><button type="button" onClick={() => void openGroupFile(item)} aria-label={"Download " + item.file_name} title="Download"><Download size={17}/></button>{(item.uploaded_by === user.id || ["owner","admin"].includes(myRole)) ? <button type="button" onClick={() => void deleteGroupFile(item)} aria-label={"Delete " + item.file_name} title="Delete"><Trash2 size={16}/></button> : null}</article>; })}</div> : <div className="groups-files-empty"><Paperclip size={28}/><strong>No shared files yet</strong><p>Upload a document, photo or video so every group member can access it.</p></div>}
          </section> : activeTab === "events" ? <section className="groups-events-panel">{["owner","admin"].includes(myRole) ? <form className="groups-tool-form" onSubmit={createEvent}><h3><CalendarDays size={17}/> Plan a group event</h3><input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="Event title" maxLength={120} required/><input type="datetime-local" value={eventWhen} onChange={(e) => setEventWhen(e.target.value)} required/><input value={eventLocation} onChange={(e) => setEventLocation(e.target.value)} placeholder="Location or meeting link (optional)" maxLength={240}/><textarea value={eventDetails} onChange={(e) => setEventDetails(e.target.value)} placeholder="Event details…" rows={2} maxLength={2000}/><button type="submit" disabled={creatingWorkspaceItem}><Plus size={15}/> Create event</button></form> : null}{events.map((item) => <article className="groups-event-card" key={item.id}><div className="groups-event-date"><strong>{new Date(item.starts_at).toLocaleDateString(undefined,{day:"2-digit"})}</strong><small>{new Date(item.starts_at).toLocaleDateString(undefined,{month:"short"})}</small></div><div><strong>{item.title}</strong><p>{item.details || "Group event"}</p><small><Clock size={13}/> {new Date(item.starts_at).toLocaleString()}</small>{item.location ? <small><MapPin size={13}/> {item.location}</small> : null}</div></article>)}{!events.length ? <p className="groups-empty">No events scheduled yet.</p> : null}</section> : activeTab === "polls" ? <section className="groups-polls-panel">{["owner","admin"].includes(myRole) ? <form className="groups-tool-form" onSubmit={createPoll}><h3><Vote size={17}/> Create a group poll</h3><input value={pollQuestion} onChange={(e) => setPollQuestion(e.target.value)} placeholder="Ask your group a question" maxLength={240} required/><textarea value={pollOptions} onChange={(e) => setPollOptions(e.target.value)} placeholder={"One option per line\nOption 1\nOption 2"} rows={4} required/><small>Choose between 2 and 8 options. Each member can vote once.</small><button type="submit" disabled={creatingWorkspaceItem}><Plus size={15}/> Publish poll</button></form> : null}{polls.map((poll) => { const mine = poll.votes?.find((vote) => vote.user_id === user.id); const total = poll.votes?.length || 0; return <article className="groups-poll-card" key={poll.id}><h3>{poll.question}</h3><small>{total} vote{total === 1 ? "" : "s"} · {poll.closes_at && new Date(poll.closes_at) < new Date() ? "Closed" : "Open"}</small>{poll.options.map((option,index) => { const count = poll.votes?.filter((vote) => vote.option_index === index).length || 0; return <button type="button" className={"groups-poll-option"+(mine?.option_index === index ? " chosen" : "")} disabled={Boolean(mine) || Boolean(poll.closes_at && new Date(poll.closes_at).getTime() <= Date.now())} onClick={() => void votePoll(poll,index)} key={index}><span>{option}</span><strong>{total ? Math.round(count/total*100) : 0}%</strong><i style={{width:(total ? count/total*100 : 0)+"%"}}/></button>; })}{mine ? <small>You voted. Results update as members vote.</small> : null}</article>; })}{!polls.length ? <p className="groups-empty">No polls yet. Create the first group poll.</p> : null}</section> : activeTab === "members" ? <section className="groups-member-roster">{members.map((member) => <article key={member.user_id}><div className="groups-member-avatar"><UserRound size={17}/></div><div className="groups-member-copy"><strong>{member.display_name}</strong><small>{member.username ? "@"+member.username+" · " : ""}{member.role}{member.posting_restricted_until && Date.parse(member.posting_restricted_until) > Date.now() ? " · Posting restricted" : ""}</small></div>{member.role === "owner" ? <Crown size={17}/> : myRole === "owner" && member.user_id !== user.id ? <select aria-label={"Role for "+member.display_name} value={member.role} onChange={(e) => void changeMemberRole(member, e.target.value === "admin" ? "admin" : "member")}><option value="member">Member</option><option value="admin">Admin</option></select> : null}{["owner","admin"].includes(myRole) && member.user_id !== user.id && member.role === "member" ? <select aria-label={"Posting permissions for "+member.display_name} value={member.posting_restricted_until && Date.parse(member.posting_restricted_until) > Date.now() ? "restricted" : "none"} onChange={(e) => void setMemberPostingRestriction(member, e.target.value === "none" ? null : Number(e.target.value))}><option value="none">Posting on</option><option value="24">Mute 24h</option><option value="168">Mute 7d</option><option value="720">Mute 30d</option><option value="restricted" disabled>Restricted</option></select> : null}{["owner","admin"].includes(myRole) && member.user_id !== user.id && member.role !== "owner" ? <button type="button" className="groups-remove-member" onClick={() => void removeMember(member)} aria-label={"Remove "+member.display_name}><UserMinus size={16}/></button> : null}</article>)}</section> : <><div className="groups-chat-messages">{(activeTab === "pinned" ? messages.filter((m) => m.pinned_at) : messages).map((message) => <article key={message.id} className={(message.sender_id === user.id ? "mine " : "") + (message.message_type === "announcement" ? "announcement" : "")}><strong>{message.message_type === "announcement" ? <><Megaphone size={13}/> Announcement · </> : null}{message.sender_id === user.id ? "You" : message.sender_name}</strong><p>{message.body}</p>{<div className="groups-message-reactions">{["👍","❤️","😂","😮","👏","🔥"].map((emoji) => { const count = message.reactions?.filter((item) => item.reaction === emoji).length || 0; const mine = message.reactions?.some((item) => item.user_id === user.id && item.reaction === emoji); return <button key={emoji} type="button" className={mine ? "selected" : ""} onClick={() => void toggleMessageReaction(message, emoji)} aria-label={emoji + " reaction" } title={emoji}>{emoji}{count ? <small>{count}</small> : null}</button>; })}</div>}<time>{new Date(message.created_at).toLocaleString()}</time>{message.sender_id !== user.id ? <button className="groups-pin-message" type="button" onClick={() => void reportGroupMessage(message)}><Flag size={13}/> Report</button> : null}{["owner","admin"].includes(myRole) ? <button className="groups-pin-message" type="button" onClick={() => void togglePin(message)}><Pin size={13}/>{message.pinned_at ? "Unpin" : "Pin"}</button> : null}</article>)}{activeTab === "chat" && !messages.length && <p className="groups-empty">Say hello to your group.</p>}{activeTab === "pinned" && !messages.some((m) => m.pinned_at) && <p className="groups-empty">Pinned messages and announcements will appear here.</p>}<div ref={bottomRef}/></div>
          {activeTab === "chat" ? <form className="groups-composer" onSubmit={sendMessage}>{["owner","admin"].includes(myRole) ? <button className={"groups-announcement-toggle"+(announcementMode?" active":"")} type="button" onClick={() => setAnnouncementMode((v) => !v)} title="Send as announcement"><Megaphone size={17}/></button> : null}<input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={4000} placeholder={announcementMode ? "Write a group announcement…" : "Message " + active.name + "…"} aria-label="Group message"/><button type="submit" disabled={!draft.trim() || sending} aria-label="Send message"><Send size={18}/></button></form> : null}</>}
        </>}
      </section>
    </div>
    {error && <p className="groups-error" role="alert">{error}</p>}
    {notice && <p className="groups-success" role="status">{notice}</p>}
    {showCreate && <div className="groups-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowCreate(false); }}><form className="groups-create-modal" onSubmit={createGroup}>
      <button className="groups-modal-close" type="button" onClick={() => setShowCreate(false)} aria-label="Close"><X size={19}/></button>
      <span className="groups-eyebrow">✦ YOUR COMMUNITY</span><h2>Create a group</h2><p>Every member can create up to 50 groups.</p>
      <label><span><Users size={16}/> Group name</span><input value={name} onChange={(e) => setName(e.target.value)} minLength={3} maxLength={60} required placeholder="e.g. African Storytellers"/></label>
      <label><span><ShieldCheck size={16}/> Group access</span><select value={createIsPublic ? "public" : "private"} onChange={(e) => setCreateIsPublic(e.target.value === "public")}><option value="public">Public · Anyone can join</option><option value="private">Private · Admin approval required</option></select></label>
      <label><span><Hash size={16}/> Category</span><select value={createCategory} onChange={(e) => setCreateCategory(e.target.value)}><option>General</option><option>Technology</option><option>Education</option><option>Business</option><option>Music</option><option>Art & Design</option><option>Fashion</option><option>Entertainment</option><option>Sports</option><option>Gaming</option><option>Faith & Inspiration</option><option>Health & Lifestyle</option><option>Travel</option><option>Community</option></select></label>
       <label><span><MessageCircle size={16}/> Description</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={500} placeholder="What will members share here?"/></label>
      <div className="groups-limit-note"><Crown size={17}/><span><strong>{50 - groupCount} of 50 slots available</strong><small>{createIsPublic ? "Anyone can join instantly." : "People must request access and wait for approval."}</small></span></div>
      <button className="groups-create-submit" type="submit" disabled={sending || groupCount >= 50}>{sending ? "Creating…" : "Create group"}</button>
    </form></div>}
  </main>;
}
