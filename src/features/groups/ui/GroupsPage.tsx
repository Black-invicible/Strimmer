import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { useNavigate, useParams } from "react-router-dom";
import { Users, Plus, Search, MessageCircle, Send, Crown, X, Hash, UserRound, RefreshCw, Pin, Megaphone, ShieldCheck, UserMinus, ArrowLeft } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import "./GroupsPage.css";

type Group = { id: string; name: string; description: string; created_by: string; created_at: string; is_public: boolean; group_type: string; members?: number; joined?: boolean; creator_name?: string };
type GroupMessage = { id: string; group_id: string; sender_id: string; body: string; created_at: string; sender_name?: string; message_type?: string; pinned_at?: string | null };
type GroupMember = { user_id: string; role: string; display_name: string; username: string };

export function GroupsPage({ user }: { user: User }) {
  const navigate = useNavigate();
  const { groupId } = useParams();
  const chatMode = Boolean(groupId);
  const [groups, setGroups] = useState<Group[]>([]);
  const [active, setActive] = useState<Group | null>(null);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [activeTab, setActiveTab] = useState<"chat" | "pinned" | "members">("chat");
  const [announcementMode, setAnnouncementMode] = useState(false);
  const [myRole, setMyRole] = useState("member");
  const [groupCount, setGroupCount] = useState(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const db = supabase as any;
      const [{ data: rows, error: groupError }, { data: mine, error: memberError }, { count, error: countError }] = await Promise.all([
        db.from("strimmer_groups").select("id,name,description,created_by,created_at,is_public,group_type").eq("is_public", true).order("created_at", { ascending: false }).limit(100),
        db.from("strimmer_group_members").select("group_id,role").eq("user_id", user.id),
        db.from("strimmer_groups").select("id", { count: "exact", head: true }).eq("created_by", user.id)
      ]);
      if (groupError) throw groupError; if (memberError) throw memberError; if (countError) throw countError;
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
      setGroupCount(Number(count || 0));
      setGroups(list.map((item) => ({ ...item, creator_name: profileMap.get(item.created_by) || "Strimmer member", members: counts.get(item.id) || 0, joined: joined.has(item.id) })));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load groups."); }
    finally { setLoading(false); }
  }, [user.id]);

  const loadMessages = useCallback(async (groupId: string) => {
    const db = supabase as any;
    const { data, error: messageError } = await db.from("strimmer_group_messages").select("id,group_id,sender_id,body,created_at,message_type,pinned_at").eq("group_id", groupId).order("created_at", { ascending: true }).limit(100);
    if (messageError) { setError(messageError.message); return; }
    const rows = (data || []) as GroupMessage[];
    const senders = [...new Set(rows.map((row) => row.sender_id))];
    const { data: profiles } = senders.length ? await db.from("profiles").select("id,display_name,username").in("id", senders) : { data: [] };
    const map = new Map<string, string>((profiles || []).map((p: any): [string, string] => [String(p.id), String(p.display_name || p.username || "Member")]));
    setMessages(rows.map((row) => ({ ...row, sender_name: map.get(row.sender_id) || "Member" })));
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!groupId || !groups.length) { if (!groupId) setActive(null); return; }
    const target = groups.find((group) => group.id === groupId);
    if (!target) { setError("This group is unavailable or you are not a member."); navigate("/groups", { replace: true }); return; }
    if (!target.joined) { setError("Join this group before opening its messages."); navigate("/groups", { replace: true }); return; }
    setActive(target);
    const own = (await (supabase as any).from("strimmer_group_members").select("role").eq("group_id", target.id).eq("user_id", user.id).maybeSingle()).data;
    setMyRole(own?.role || "member");
  }, [groupId, groups, navigate, user.id]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);
  const loadMembers = useCallback(async (id: string) => {
    const db = supabase as any;
    const { data, error: rosterError } = await db.from("strimmer_group_members").select("user_id,role").eq("group_id", id).order("joined_at", { ascending: true });
    if (rosterError) { setError(rosterError.message); return; }
    const ids = (data || []).map((row: any) => row.user_id);
    const { data: profiles } = ids.length ? await db.from("profiles").select("id,display_name,username").in("id", ids) : { data: [] };
    const byId = new Map<string, any>((profiles || []).map((p: any) => [String(p.id), p]));
    setMembers((data || []).map((row: any) => ({ user_id: row.user_id, role: row.role, display_name: byId.get(row.user_id)?.display_name || "Strimmer member", username: byId.get(row.user_id)?.username || "" })));
  }, []);
  useEffect(() => { if (active && activeTab === "members") void loadMembers(active.id); }, [active?.id, activeTab, loadMembers]);
  useEffect(() => {
    if (!active) return;
    const channel = (supabase as any).channel("groups-page-" + active.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "strimmer_group_messages", filter: "group_id=eq." + active.id }, () => { void loadMessages(active.id); })
      .subscribe();
    void loadMessages(active.id);
    return () => { void (supabase as any).removeChannel(channel); };
  }, [active?.id, loadMessages]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? groups.filter((item) => (item.name + " " + item.description).toLowerCase().includes(needle)) : groups;
  }, [groups, query]);

  async function createGroup(event: FormEvent) {
    event.preventDefault();
    if (groupCount >= 50) { setError("You have reached your limit of 50 groups."); return; }
    if (name.trim().length < 3) { setError("Group names must contain at least 3 characters."); return; }
    setSending(true); setError("");
    try {
      const db = supabase as any;
      const { data, error: createError } = await db.from("strimmer_groups").insert({ name: name.trim(), description: description.trim(), created_by: user.id, is_public: true, group_type: "community" }).select("id,name,description,created_by,created_at,is_public,group_type").single();
      if (createError) throw createError;
      const { error: ownerError } = await db.from("strimmer_group_members").insert({ group_id: data.id, user_id: user.id, role: "owner" });
      if (ownerError) throw ownerError;
      setName(""); setDescription(""); setShowCreate(false);
      await refresh();
      navigate(`/groups/${data.id}/messages`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not create your group."); }
    finally { setSending(false); }
  }

  async function joinGroup(group: Group) {
    setError("");
    const { error: joinError } = await (supabase as any).from("strimmer_group_members").insert({ group_id: group.id, user_id: user.id, role: "member" });
    if (joinError && joinError.code !== "23505") { setError(joinError.message); return; }
    await refresh();
    navigate(`/groups/${group.id}/messages`);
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

  async function togglePin(message: GroupMessage) {
    if (!active || !["owner", "admin"].includes(myRole)) return;
    const { error: pinError } = await (supabase as any).from("strimmer_group_messages").update({ pinned_at: message.pinned_at ? null : new Date().toISOString() }).eq("id", message.id).eq("group_id", active.id);
    if (pinError) { setError(pinError.message); return; }
    await loadMessages(active.id);
  }

  async function changeMemberRole(member: GroupMember, role: "admin" | "member") {
    if (!active || myRole !== "owner" || member.user_id === user.id) return;
    const { error: roleError } = await (supabase as any).from("strimmer_group_members").update({ role }).eq("group_id", active.id).eq("user_id", member.user_id);
    if (roleError) { setError(roleError.message); return; }
    await loadMembers(active.id);
  }

  async function removeMember(member: GroupMember) {
    if (!active || !["owner", "admin"].includes(myRole) || member.user_id === user.id) return;
    if (!window.confirm(`Remove ${member.display_name} from ${active.name}?`)) return;
    const { error: removeError } = await (supabase as any).from("strimmer_group_members").delete().eq("group_id", active.id).eq("user_id", member.user_id);
    if (removeError) { setError(removeError.message); return; }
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
        <label className="groups-search"><Search size={17}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search groups"/></label>
        {loading ? <p className="groups-empty">Loading communities…</p> : visible.length ? <div className="groups-cards">{visible.map((group) => <article className={"groups-card" + (active?.id === group.id ? " selected" : "")} key={group.id}>
          <div className="groups-card-icon"><Users size={21}/></div><div className="groups-card-copy"><strong>{group.name}</strong><p>{group.description || "A Strimmer community group."}</p><small><UserRound size={12}/> {group.members || 0} members · {group.creator_name}</small></div>
          {group.joined ? <button type="button" className="groups-action secondary" onClick={() => navigate(`/groups/${group.id}/messages`)}><MessageCircle size={15}/> Open</button> : <button type="button" className="groups-action" onClick={() => void joinGroup(group)}><Plus size={15}/> Join</button>}
        </article>)}</div> : <p className="groups-empty">No groups found. Start the first community.</p>}
      </section>
      <section className="groups-chat-panel">
        {!active ? <div className="groups-chat-empty"><div><MessageCircle size={34}/></div><h2>Your group space</h2><p>Join a community or create your own to start a conversation.</p></div> : <>
          <div className="groups-chat-head"><button type="button" onClick={() => navigate("/groups")} aria-label="Back to groups"><ArrowLeft size={18}/></button><div className="groups-card-icon"><Users size={19}/></div><div><strong>{active.name}</strong><small>{active.members || 1} members · {myRole}</small></div><button type="button" onClick={() => setActiveTab("members")} aria-label="Group members"><Users size={18}/></button></div>
          <nav className="groups-workspace-tabs" aria-label="Group workspace"><button className={activeTab === "chat" ? "active" : ""} onClick={() => setActiveTab("chat")} type="button"><MessageCircle size={15}/> Chat</button><button className={activeTab === "pinned" ? "active" : ""} onClick={() => setActiveTab("pinned")} type="button"><Pin size={15}/> Pinned</button><button className={activeTab === "members" ? "active" : ""} onClick={() => setActiveTab("members")} type="button"><Users size={15}/> Members</button></nav>
          {activeTab === "members" ? <section className="groups-member-roster">{members.map((member) => <article key={member.user_id}><div className="groups-member-avatar"><UserRound size={17}/></div><div className="groups-member-copy"><strong>{member.display_name}</strong><small>{member.username ? "@"+member.username+" · " : ""}{member.role}</small></div>{member.role === "owner" ? <Crown size={17}/> : myRole === "owner" && member.user_id !== user.id ? <select aria-label={"Role for "+member.display_name} value={member.role} onChange={(e) => void changeMemberRole(member, e.target.value === "admin" ? "admin" : "member")}><option value="member">Member</option><option value="admin">Admin</option></select> : null}{["owner","admin"].includes(myRole) && member.user_id !== user.id && member.role !== "owner" ? <button type="button" className="groups-remove-member" onClick={() => void removeMember(member)} aria-label={"Remove "+member.display_name}><UserMinus size={16}/></button> : null}</article>)}</section> : <><div className="groups-chat-messages">{(activeTab === "pinned" ? messages.filter((m) => m.pinned_at) : messages).map((message) => <article key={message.id} className={(message.sender_id === user.id ? "mine " : "") + (message.message_type === "announcement" ? "announcement" : "")}><strong>{message.message_type === "announcement" ? <><Megaphone size={13}/> Announcement · </> : null}{message.sender_id === user.id ? "You" : message.sender_name}</strong><p>{message.body}</p><time>{new Date(message.created_at).toLocaleString()}</time>{["owner","admin"].includes(myRole) ? <button className="groups-pin-message" type="button" onClick={() => void togglePin(message)}><Pin size={13}/>{message.pinned_at ? "Unpin" : "Pin"}</button> : null}</article>)}{activeTab === "chat" && !messages.length && <p className="groups-empty">Say hello to your group.</p>}{activeTab === "pinned" && !messages.some((m) => m.pinned_at) && <p className="groups-empty">Pinned messages and announcements will appear here.</p>}<div ref={bottomRef}/></div>
          {activeTab === "chat" ? <form className="groups-composer" onSubmit={sendMessage}>{["owner","admin"].includes(myRole) ? <button className={"groups-announcement-toggle"+(announcementMode?" active":"")} type="button" onClick={() => setAnnouncementMode((v) => !v)} title="Send as announcement"><Megaphone size={17}/></button> : null}<input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={4000} placeholder={announcementMode ? "Write a group announcement…" : "Message " + active.name + "…"} aria-label="Group message"/><button type="submit" disabled={!draft.trim() || sending} aria-label="Send message"><Send size={18}/></button></form> : null}</>}
        </>}
      </section>
    </div>
    {error && <p className="groups-error" role="alert">{error}</p>}
    {showCreate && <div className="groups-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowCreate(false); }}><form className="groups-create-modal" onSubmit={createGroup}>
      <button className="groups-modal-close" type="button" onClick={() => setShowCreate(false)} aria-label="Close"><X size={19}/></button>
      <span className="groups-eyebrow">✦ YOUR COMMUNITY</span><h2>Create a group</h2><p>Every member can create up to 50 groups.</p>
      <label><span><Users size={16}/> Group name</span><input value={name} onChange={(e) => setName(e.target.value)} minLength={3} maxLength={60} required placeholder="e.g. African Storytellers"/></label>
      <label><span><MessageCircle size={16}/> Description</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={500} placeholder="What will members share here?"/></label>
      <div className="groups-limit-note"><Crown size={17}/><span><strong>{50 - groupCount} of 50 slots available</strong><small>No admin approval required.</small></span></div>
      <button className="groups-create-submit" type="submit" disabled={sending || groupCount >= 50}>{sending ? "Creating…" : "Create group"}</button>
    </form></div>}
  </main>;
}
