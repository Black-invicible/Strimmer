import { useEffect, useState } from "react";
import { Phone, PhoneOff, Video } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../../core/lib/supabase";
import { updateCall, type CallSession } from "../data/calls-service";
import "./calls.css";
import { startRingtone } from "./ringtone";

export function IncomingCalls({ user }: { user: User | null }) {
  const [incoming, setIncoming] = useState<CallSession | null>(null);
  const navigate = useNavigate();
  useEffect(() => {
    if (!user) { setIncoming(null); return; }
    let active = true;
    const load = async () => {
      const { data } = await (supabase as any).from("strimmer_calls").select("*")
        .eq("callee_id", user.id).eq("status", "ringing").order("created_at", { ascending: false }).limit(1);
      if (active && data?.[0]) setIncoming(data[0] as CallSession);
    };
    void load();
    const channel = supabase.channel("strimmer-incoming-calls-" + user.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "strimmer_calls", filter: "callee_id=eq." + user.id }, (payload) => {
        const row = payload.new as CallSession;
        if (row.status === "ringing" && active) setIncoming(row);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "strimmer_calls", filter: "callee_id=eq." + user.id }, (payload) => {
        const row = payload.new as CallSession;
        if (active && row.status !== "ringing") setIncoming((current) => current?.id === row.id ? null : current);
      }).subscribe();
    return () => { active = false; void supabase.removeChannel(channel); };
  }, [user?.id]);
  useEffect(() => {
    if (!incoming) return;
    return startRingtone("incoming");
  }, [incoming?.id]);
  if (!incoming) return null;
  async function answer() {
    try {
      await updateCall(incoming!.id, { status: "accepted", answered_at: new Date().toISOString() });
      setIncoming(null); navigate("/calls/" + incoming!.id);
    } catch { setIncoming(null); }
  }
  async function decline() {
    try { await updateCall(incoming!.id, { status: "declined", ended_at: new Date().toISOString(), ended_by: user?.id }); }
    finally { setIncoming(null); }
  }
  return <aside className="calls-incoming" role="alertdialog" aria-label="Incoming Strimmer call">
    <strong>Incoming {incoming.call_type} call</strong><p style={{margin:"6px 0 0",color:"#c9b98e",fontSize:13}}>Someone is calling you on Strimmer.</p>
    <div className="calls-incoming-actions">
      <button className="calls-answer" type="button" onClick={() => void answer()}>{incoming.call_type === "video" ? <Video size={16} /> : <Phone size={16} />} Answer</button>
      <button className="calls-decline" type="button" onClick={() => void decline()}><PhoneOff size={16} /> Decline</button>
    </div>
  </aside>;
}
