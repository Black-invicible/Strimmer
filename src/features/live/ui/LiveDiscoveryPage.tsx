import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Radio, Search, RefreshCw, Users, Video, Plus, Music2, Gamepad2, GraduationCap, MessageCircle, CalendarClock, Share2 } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import "./live-discovery.css";

type Session = {
  id: string; host_id: string; title: string; category: string; audience: string;
  cover_url: string | null; started_at: string; room_name: string; scheduled_at?: string | null; event_description?: string;
};
type Host = { id: string; display_name: string; username: string | null; avatar_url: string | null };

const categories = ["All", "Music", "Just Chatting", "Gaming", "Education"];

export function LiveDiscoveryPage() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [scheduledSessions, setScheduledSessions] = useState<Session[]>([]);
  const [hosts, setHosts] = useState<Record<string, Host>>({});
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const { data, error: queryError } = await supabase.from("strimmer_live_sessions")
      .select("id,host_id,title,category,audience,cover_url,started_at,room_name")
      .eq("status", "live")
      .order("started_at", { ascending: false }).limit(60);
    const { data: upcoming, error: upcomingError } = await supabase.from("strimmer_live_sessions")
      .select("id,host_id,title,category,audience,cover_url,started_at,room_name,scheduled_at,event_description")
      .eq("status", "scheduled").eq("audience", "public").gt("scheduled_at", new Date().toISOString())
      .order("scheduled_at", { ascending: true }).limit(12);
    if (queryError || upcomingError) { setError((queryError || upcomingError)?.message || "Could not load live events."); setSessions([]); setScheduledSessions([]); setLoading(false); return; }
    const rows = (data ?? []) as Session[];
    const upcomingRows = (upcoming ?? []) as Session[];
    setSessions(rows); setScheduledSessions(upcomingRows);
    const ids = [...new Set([...rows, ...upcomingRows].map(row => row.host_id))];
    if (ids.length) {
      const { data: people } = await supabase.from("profiles").select("id,display_name,username,avatar_url").in("id", ids);
      const next: Record<string, Host> = {};
      (people ?? []).forEach(person => { next[person.id] = person as Host; });
      setHosts(next);
    } else setHosts({});
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const channel = supabase.channel("strimmer-live-discovery")
      .on("postgres_changes", { event: "*", schema: "public", table: "strimmer_live_sessions" }, () => { void load(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [load]);

  const visible = useMemo(() => sessions.filter(item => {
    const matchCategory = category === "All" || item.category === category;
    const host = hosts[item.host_id];
    const haystack = [item.title, item.category, host?.display_name, host?.username].join(" ").toLowerCase();
    return matchCategory && haystack.includes(search.toLowerCase());
  }), [sessions, hosts, category, search]);

  const categoryIcon = (value: string) => value === "Music" ? <Music2/> : value === "Gaming" ? <Gamepad2/> : value === "Education" ? <GraduationCap/> : <MessageCircle/>;

  return <main className="live-discovery">
    <header className="live-discovery-header">
      <button className="live-discovery-back" onClick={() => navigate("/")} aria-label="Back"><ArrowLeft/></button>
      <div className="live-discovery-brand"><span><Radio/></span><div><strong>Strimmer Live</strong><small>Watch creators in real time</small></div></div>
      <button className="live-discovery-create" onClick={() => navigate("/live/create")}><Plus/> Go Live</button>
    </header>
    <section className="live-discovery-hero">
      <div className="live-discovery-eyebrow"><i/> LIVE NOW ON STRIMMER</div>
      <h1>Find your people.<br/><em>Join the moment.</em></h1>
      <p>Discover live conversations, music, gaming and lessons from the Strimmer community.</p>
      <div className="live-discovery-search"><Search/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search streams or creators…"/><button onClick={() => void load()} aria-label="Refresh streams"><RefreshCw/></button></div>
    </section>
    <section className="live-discovery-content">
      <div className="live-discovery-section-heading"><div><span>THE LIVE ROOM</span><h2>Broadcasts happening now</h2></div><span className="live-discovery-count"><i/>{sessions.length} live</span></div>
      <div className="live-discovery-categories">{categories.map(item => <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item !== "All" && categoryIcon(item)}{item}</button>)}</div>
      {loading ? <div className="live-discovery-state"><span className="live-discovery-spinner"/><p>Finding live broadcasts…</p></div>
      : error ? <div className="live-discovery-state"><p>{error}</p><button onClick={() => void load()}>Try again</button></div>
      : visible.length === 0 ? <div className="live-discovery-empty"><div><Video/></div><h3>No live broadcasts right now</h3><p>Be the first to start a conversation, share your talent or teach something new.</p><button onClick={() => navigate("/live/create")}><Plus/> Start a live broadcast</button></div>
      : <div className="live-discovery-grid">{visible.map(item => {
        const host = hosts[item.host_id];
        return <button className="live-discovery-card" key={item.id} onClick={() => navigate("/live/" + item.id)}>
          <div className="live-discovery-cover" style={item.cover_url ? {backgroundImage: "linear-gradient(180deg,transparent,rgba(0,0,0,.75)),url(" + item.cover_url + ")"} : undefined}>
            {!item.cover_url && <div className="live-discovery-cover-mark">{categoryIcon(item.category)}</div>}
            <span className="live-discovery-live-pill"><i/> LIVE</span><span className="live-discovery-category">{item.category}</span>
          </div>
          <div className="live-discovery-card-info"><div className="live-discovery-avatar">{host?.avatar_url ? <img src={host.avatar_url} alt=""/> : (host?.display_name || "S").slice(0,1).toUpperCase()}</div><div className="live-discovery-card-copy"><strong>{item.title || "Live on Strimmer"}</strong><span>{host?.display_name || "Strimmer creator"}{host?.username ? " · @" + host.username : ""}</span></div><span className="live-discovery-join"><Users/></span></div>
        </button>;
      })}</div>}
    </section>
    <section className="live-upcoming-section">
      <div className="live-discovery-section-heading"><div><span>PLAN AHEAD</span><h2>Upcoming live events</h2></div><span className="live-discovery-count"><CalendarClock size={15}/>{scheduledSessions.length} scheduled</span></div>
      {scheduledSessions.length === 0 ? <p className="live-upcoming-empty">No public live events are scheduled yet. Schedule yours and invite the world.</p> : <div className="live-upcoming-grid">{scheduledSessions.map(item => { const host = hosts[item.host_id]; return <button type="button" className="live-upcoming-card" key={item.id} onClick={() => navigate("/live/" + item.id)}><span className="live-upcoming-icon"><CalendarClock/></span><span className="live-upcoming-copy"><strong>{item.title || "Upcoming Strimmer Live"}</strong><small>{host?.display_name || "Strimmer creator"}</small><small>{item.scheduled_at ? new Date(item.scheduled_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "Time to be announced"}</small></span><span className="live-upcoming-open">View event ↗</span></button>; })}</div>}
    </section>
  </main>;
}
