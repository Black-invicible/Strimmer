import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlarmClock, Bell, BookOpen, CalendarClock, CheckCircle2, Clock3, Plus, Target, Trash2, HeartHandshake } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import "./AnalyzerAlarmPanel.css";

type Alarm = { id: string; title: string; reminder_type: "post" | "prayer" | "bible" | "goal" | "custom"; scheduled_for: string; repeat_daily: boolean; enabled: boolean; last_triggered_at: string | null };
const TYPES = [
  { id: "post", label: "Create a post", icon: Plus, hint: "Remember to share something on Strimmer." },
  { id: "prayer", label: "Prayer time", icon: HeartHandshake, hint: "Pause, pray and reconnect with your faith." },
  { id: "bible", label: "Bible verse", icon: BookOpen, hint: "Take a moment for Scripture and reflection." },
  { id: "goal", label: "Goal check-in", icon: Target, hint: "Review the next step toward your goal." },
  { id: "custom", label: "Custom reminder", icon: Bell, hint: "Create a reminder for anything important." }
] as const;

export function AnalyzerAlarmPanel({ userId }: { userId: string }) {
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<Alarm["reminder_type"]>("post");
  const [when, setWhen] = useState("");
  const [daily, setDaily] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const { data, error: readError } = await (supabase as any).from("strimmer_analyzer_alarms").select("*").eq("user_id", userId).order("scheduled_for", { ascending: true });
    if (readError) setError(readError.message); else setAlarms((data || []) as Alarm[]);
    setLoading(false);
  }, [userId]);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    let active = true;
    const check = async () => {
      if (!active) return;
      const now = new Date().toISOString();
      const { data, error: dueError } = await (supabase as any).from("strimmer_analyzer_alarms").select("*").eq("user_id", userId).eq("enabled", true).lte("scheduled_for", now).order("scheduled_for", { ascending: true }).limit(10);
      if (dueError || !data?.length) return;
      for (const alarm of data as Alarm[]) {
        if (!active) return;
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          const type = TYPES.find((item) => item.id === alarm.reminder_type);
          const message = type?.hint || "Your Strimmer Analyzer reminder is due.";
          if ("serviceWorker" in navigator) {
            const registration = await navigator.serviceWorker.getRegistration();
            if (registration?.showNotification) await registration.showNotification(alarm.title, { body: message, icon: "/assets/images/strimmer-logo.png", tag: "analyzer-" + alarm.id }).catch(() => new Notification(alarm.title, { body: message }));
            else new Notification(alarm.title, { body: message });
          } else new Notification(alarm.title, { body: message });
        }
        const next = alarm.repeat_daily ? new Date(new Date(alarm.scheduled_for).getTime() + 86400000).toISOString() : alarm.scheduled_for;
        await (supabase as any).from("strimmer_analyzer_alarms").update({ scheduled_for: next, enabled: alarm.repeat_daily, last_triggered_at: now, updated_at: now }).eq("id", alarm.id).eq("user_id", userId);
      }
      await refresh();
    };
    void check();
    const timer = window.setInterval(() => { void check(); }, 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [userId, refresh]);

  async function createAlarm(event: FormEvent) {
    event.preventDefault(); setError(""); setNotice("");
    if (!title.trim() || !when) { setError("Add a reminder title and time."); return; }
    const scheduled = new Date(when);
    if (Number.isNaN(scheduled.getTime()) || scheduled.getTime() <= Date.now()) { setError("Choose a future time for your reminder."); return; }
    setSaving(true);
    try {
      if (typeof Notification !== "undefined" && Notification.permission === "default") await Notification.requestPermission();
      const { error: insertError } = await (supabase as any).from("strimmer_analyzer_alarms").insert({ user_id: userId, title: title.trim(), reminder_type: kind, scheduled_for: scheduled.toISOString(), repeat_daily: daily });
      if (insertError) throw insertError;
      setTitle(""); setWhen(""); setDaily(false); setNotice("Your reminder has been saved.");
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save this reminder."); }
    finally { setSaving(false); }
  }

  async function removeAlarm(id: string) {
    const { error: deleteError } = await (supabase as any).from("strimmer_analyzer_alarms").delete().eq("id", id).eq("user_id", userId);
    if (deleteError) setError(deleteError.message); else await refresh();
  }

  return <section className="analyzer-alarms">
    <header className="analyzer-alarms-head"><div className="analyzer-alarms-icon"><AlarmClock size={25}/></div><div><span>STAY ON TRACK</span><h2>Analyzer alarms</h2><p>Set reminders for your posts, prayer, Scripture and goals.</p></div></header>
    <form className="analyzer-alarm-form" onSubmit={createAlarm}>
      <label className="analyzer-alarm-label"><span><CalendarClock size={16}/> Reminder type</span><div className="analyzer-alarm-types">{TYPES.map((item) => { const Icon = item.icon; return <button key={item.id} type="button" className={kind === item.id ? "active" : ""} onClick={() => { setKind(item.id); if (!title.trim()) setTitle(item.label); }}><Icon size={18}/><small>{item.label}</small></button>; })}</div></label>
      <label className="analyzer-alarm-label"><span><Bell size={16}/> Reminder name</span><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="What should Analyzer remind you about?" required/></label>
      <div className="analyzer-alarm-row"><label className="analyzer-alarm-label"><span><Clock3 size={16}/> Date & time</span><input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required/></label><label className="analyzer-daily-toggle"><input type="checkbox" checked={daily} onChange={(e) => setDaily(e.target.checked)}/><span>Repeat daily</span></label></div>
      <button className="analyzer-alarm-save" type="submit" disabled={saving}><Plus size={17}/>{saving ? "Saving reminder…" : "Save alarm"}</button>
      <p className="analyzer-alarm-note">Allow notifications when prompted. Reminders are checked while Strimmer is open; background delivery when the app is fully closed needs push scheduling.</p>
    </form>
    {error && <p className="analyzer-alarm-error" role="alert">{error}</p>}{notice && <p className="analyzer-alarm-success" role="status"><CheckCircle2 size={15}/>{notice}</p>}
    <div className="analyzer-alarm-list-head"><h3><AlarmClock size={17}/> Your reminders</h3><span>{alarms.filter((alarm) => alarm.enabled).length} active</span></div>
    {loading ? <p className="analyzer-alarm-empty">Loading reminders…</p> : alarms.length ? <div className="analyzer-alarm-list">{alarms.map((alarm) => { const item = TYPES.find((type) => type.id === alarm.reminder_type); const Icon = item?.icon || Bell; return <article key={alarm.id}><div className="analyzer-alarm-item-icon"><Icon size={18}/></div><div><strong>{alarm.title}</strong><small>{new Date(alarm.scheduled_for).toLocaleString()} · {alarm.repeat_daily ? "Daily" : alarm.enabled ? "One time" : "Completed"}</small></div><button type="button" onClick={() => void removeAlarm(alarm.id)} aria-label={"Delete " + alarm.title}><Trash2 size={16}/></button></article>; })}</div> : <p className="analyzer-alarm-empty">No alarms yet. Create your first reminder above.</p>}
  </section>;
}
