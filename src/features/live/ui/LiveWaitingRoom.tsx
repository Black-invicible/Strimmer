import { useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { MessageCircle, Send, Users, LogIn, DoorOpen } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";

type WaitingMessage = { id: string; user_id: string; body: string; created_at: string };
type Props = { sessionId: string; user: User | null; isHost: boolean; onSignIn: () => void };

export function LiveWaitingRoom({ sessionId, user, isHost, onSignIn }: Props) {
  const [joined, setJoined] = useState(false);
  const [attendees, setAttendees] = useState<string[]>([]);
  const [attendeeProfiles, setAttendeeProfiles] = useState<Array<{id:string;display_name:string|null;avatar_url:string|null}>>([]);
  const [messages, setMessages] = useState<WaitingMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setJoined(false);
    setMessages([]);
    setAttendees([]);
  }, [sessionId]);

  useEffect(() => {
    const channel = supabase.channel("strimmer-live-waiting-" + sessionId, {
      config: { presence: { key: user?.id || "guest-" + Math.random().toString(36).slice(2) } },
    });
    const sync = () => {
      const state = channel.presenceState<Record<string, any>>();
      const ids = Object.values(state).flat().map((item: any) => String(item.user_id || "")).filter(Boolean);
      setAttendees([...new Set(ids)]);
    };
    channel.on("presence", { event: "sync" }, sync);
    channel.on("presence", { event: "join" }, sync);
    channel.on("presence", { event: "leave" }, sync);
    channel.subscribe(async status => {
      if (status === "SUBSCRIBED") {
        sync();
        if (joined && user) {
          await channel.track({ user_id: user.id, joined_at: new Date().toISOString() });
        }
      }
    });
    return () => { void channel.untrack(); void supabase.removeChannel(channel); };
  }, [sessionId, user?.id, joined]);

  useEffect(() => {
    if (!user) { setMessages([]); return; }
    let active = true;
    const load = async () => {
      const { data, error: queryError } = await (supabase as any)
        .from("strimmer_live_waiting_room_messages")
        .select("id,user_id,body,created_at")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: true })
        .limit(60);
      if (active && !queryError) setMessages((data || []) as WaitingMessage[]);
      if (active && queryError) setError(queryError.message);
    };
    void load();
    const chat = supabase.channel("strimmer-live-waiting-chat-" + sessionId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "strimmer_live_waiting_room_messages", filter: "session_id=eq." + sessionId }, payload => {
        const next = payload.new as WaitingMessage;
        setMessages(previous => previous.some(item => item.id === next.id) ? previous : [...previous, next].slice(-60));
      }).subscribe();
    return () => { active = false; void supabase.removeChannel(chat); };
  }, [sessionId, user?.id]);

  useEffect(() => {
    let active = true;
    if (!attendees.length) { setAttendeeProfiles([]); return () => { active = false; }; }
    void supabase.from("profiles").select("id,display_name,avatar_url").in("id", attendees).then(({ data }) => {
      if (active) setAttendeeProfiles((data || []) as Array<{id:string;display_name:string|null;avatar_url:string|null}>);
    });
    return () => { active = false; };
  }, [attendees.join(",")]);

  const onlineCount = useMemo(() => attendees.length, [attendees]);

  async function sendMessage() {
    if (!user) { onSignIn(); return; }
    const body = draft.trim();
    if (!joined || !body || sending) return;
    setSending(true);
    setError("");
    const { error: insertError } = await (supabase as any).from("strimmer_live_waiting_room_messages")
      .insert({ session_id: sessionId, user_id: user.id, body: body.slice(0, 500) });
    if (insertError) setError(insertError.message);
    else setDraft("");
    setSending(false);
  }

  return <section className="live-waiting-room" aria-label="Live event waiting room">
    <header className="live-waiting-head">
      <span className="live-waiting-icon"><Users /></span>
      <div><strong>{isHost ? "Your event lobby" : "Event waiting room"}</strong><small>Meet the audience before the broadcast starts.</small></div>
      <span className="live-waiting-count">{onlineCount} here</span>
    </header>
    <div className="live-waiting-audience">
      <div className="live-waiting-avatar-stack">
        {attendees.slice(0, 5).map((id, index) => { const profile = attendeeProfiles.find(item => item.id === id); return <span key={id} title={id === user?.id ? "You" : profile?.display_name || "Attendee"}>{profile?.avatar_url ? <img src={profile.avatar_url} alt=""/> : (profile?.display_name || (id === user?.id ? "You" : "M")).slice(0,1).toUpperCase()}</span>; })}
        {onlineCount > 5 && <span>+{onlineCount - 5}</span>}
      </div>
      <p>{onlineCount === 0 ? "Be the first to enter the lobby." : onlineCount === 1 && attendees.includes(user?.id || "") ? "You're in the lobby. Others will appear here as they arrive." : onlineCount + " member" + (onlineCount === 1 ? "" : "s") + " in the lobby."}</p>
    </div>
    {!joined ? <button className="live-waiting-join" type="button" onClick={() => user ? setJoined(true) : onSignIn()}>
      {user ? <><DoorOpen /> Enter waiting room</> : <><LogIn /> Sign in to enter</>}
    </button> : <div className="live-waiting-joined"><span><i /> You're in the waiting room</span><button type="button" onClick={() => setJoined(false)}>Leave</button></div>}
    <div className="live-waiting-chat">
      <h3><MessageCircle /> Pre-live chat</h3>
      <div className="live-waiting-messages" aria-live="polite">
        {messages.length ? messages.map(item => <p key={item.id}><strong>{item.user_id === user?.id ? "You" : "Member"}</strong><span>{item.body}</span></p>) : <small>No messages yet. Say hello while everyone arrives.</small>}
      </div>
      <form onSubmit={event => { event.preventDefault(); void sendMessage(); }}>
        <input value={draft} onChange={event => setDraft(event.target.value)} maxLength={500} placeholder={joined ? "Send a message…" : "Enter the waiting room to chat"} disabled={!joined} />
        <button type="submit" aria-label="Send waiting room message" disabled={!joined || !draft.trim() || sending}><Send /></button>
      </form>
    </div>
    {error && <p className="live-waiting-error" role="alert">{error}</p>}
  </section>;
}
