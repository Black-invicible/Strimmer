import { useEffect } from "react";
import { supabase } from "../../../core/lib/supabase";

type DueAlarm = { id: string; title: string; reminder_type: string; scheduled_for: string; repeat_daily: boolean };

export function AnalyzerAlarmRuntime({ userId }: { userId: string | null }) {
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const check = async () => {
      if (!active || typeof Notification === "undefined" || Notification.permission !== "granted") return;
      const now = new Date().toISOString();
      const { data, error } = await (supabase as any).from("strimmer_analyzer_alarms").select("id,title,reminder_type,scheduled_for,repeat_daily").eq("user_id", userId).eq("enabled", true).lte("scheduled_for", now).order("scheduled_for", { ascending: true }).limit(10);
      if (error || !data?.length || !active) return;
      for (const alarm of data as DueAlarm[]) {
        if (!active) return;
        const descriptions: Record<string, string> = {
          post: "Time to create and share something on Strimmer.",
          prayer: "Pause your scrolling for a moment of prayer.",
          bible: "Take a moment to read and reflect on Scripture.",
          goal: "Check your progress and take the next step toward your goal.",
          custom: "Your Strimmer Analyzer reminder is due."
        };
        let registration: ServiceWorkerRegistration | undefined;
        if ("serviceWorker" in navigator) registration = await navigator.serviceWorker.getRegistration();
        if (registration?.showNotification) {
          await registration.showNotification(alarm.title, { body: descriptions[alarm.reminder_type] || descriptions.custom, tag: "analyzer-" + alarm.id }).catch(() => undefined);
        } else {
          try { new Notification(alarm.title, { body: descriptions[alarm.reminder_type] || descriptions.custom }); } catch { /* notifications may be blocked by the browser */ }
        }
        const nowTime = new Date();
        const nextTime = alarm.repeat_daily ? new Date(new Date(alarm.scheduled_for).getTime() + 86400000).toISOString() : alarm.scheduled_for;
        await (supabase as any).from("strimmer_analyzer_alarms").update({ scheduled_for: nextTime, enabled: alarm.repeat_daily, last_triggered_at: nowTime.toISOString(), updated_at: nowTime.toISOString() }).eq("id", alarm.id).eq("user_id", userId);
      }
    };
    void check();
    const timer = window.setInterval(() => { void check(); }, 20000);
    return () => { active = false; window.clearInterval(timer); };
  }, [userId]);
  return null;
}
