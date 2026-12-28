import { Plus, Star, Music, Eye, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../../core/lib/supabase";

type StatusRow = { id: string; user_id: string; media_path: string; media_type: "image" | "video"; caption: string; created_at: string; expires_at: string };
type StatusPerson = { id: string; username: string | null; display_name: string; avatar_url: string | null };
type StatusItem = StatusRow & { person: StatusPerson };

export function StatusStrip({ user }: { user: User | null }) {
  const [items, setItems] = useState<StatusItem[]>([]);
  const [people, setPeople] = useState<StatusPerson[]>([]);
  const [viewer, setViewer] = useState<{ item: StatusItem; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const db = supabase as any;

  async function refresh() {
    if (!user) { setItems([]); setPeople([]); return; }
    setError("");
    const { data, error: queryError } = await db.from("strimmer_statuses")
      .select("id,user_id,media_path,media_type,caption,created_at,expires_at")
      .gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(100);
    if (queryError) { setError(queryError.message); return; }
    const rows = (data ?? []) as StatusRow[];
    const ids = [...new Set(rows.map((row) => row.user_id))];
    if (!ids.length) { setItems([]); setPeople([]); return; }
    const { data: profiles, error: profileError } = await db.from("profiles")
      .select("id,username,display_name,avatar_url").in("id", ids);
    if (profileError) { setError(profileError.message); return; }
    const byId = new Map<string, StatusPerson>((profiles ?? []).map((p: StatusPerson) => [p.id, p]));
    const next = rows.flatMap((row) => {
      const person = byId.get(row.user_id);
      return person ? [{ ...row, person }] : [];
    });
    setItems(next);
    setPeople([...new Map(next.map((item) => [item.person.id, item.person])).values()]);
  }

  useEffect(() => { void refresh(); }, [user?.id]);

  async function openStatus(item: StatusItem) {
    const seconds = Math.max(60, Math.floor((new Date(item.expires_at).getTime() - Date.now()) / 1000));
    const { data, error: signedError } = await db.storage.from("strimmer-statuses").createSignedUrl(item.media_path, Math.min(seconds, 1800));
    if (signedError) { setError(signedError.message); return; }
    setViewer({ item, url: data.signedUrl });
  }

  async function publishStatus(file?: File) {
    if (!user || !file || busy) return;
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) { setError("Choose an image or video."); return; }
    if (file.size > 50 * 1024 * 1024) { setError("Status files must be 50 MB or smaller."); return; }
    setBusy(true); setError("");
    const path = user.id + "/" + crypto.randomUUID() + "." + (file.name.split(".").pop() || "jpg");
    try {
      const { error: uploadError } = await db.storage.from("strimmer-statuses").upload(path, file, { contentType: file.type });
      if (uploadError) throw uploadError;
      const { error: insertError } = await db.from("strimmer_statuses").insert({
        user_id: user.id, media_path: path, media_type: file.type.startsWith("video/") ? "video" : "image", caption: "",
      });
      if (insertError) {
        await db.storage.from("strimmer-statuses").remove([path]);
        throw insertError;
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your status could not be published.");
    } finally { setBusy(false); }
  }

  const myStatus = items.find((item) => item.user_id === user?.id);
  return <section className="strimmer-status-strip" aria-label="Member statuses">
    <div className="status-strip-heading"><div><p className="eyebrow">MOMENTS</p><h2>Statuses</h2></div>{user && <label className="status-add-button"><Plus size={16} aria-hidden="true" /> Add status<input type="file" accept="image/*,video/*" disabled={busy} onChange={(event) => { void publishStatus(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>}</div>
    {!user ? <p className="status-hint">Sign in to see member statuses and share your own.</p> : <div className="status-people-row">
      <button type="button" className="status-person-card" onClick={() => myStatus && void openStatus(myStatus)} disabled={!myStatus}>
        <span className={myStatus ? "status-avatar-ring has-status" : "status-avatar-ring"}>{user.user_metadata?.avatar_url ? <img src={user.user_metadata.avatar_url} alt="" /> : (user.email?.[0] || "Y").toUpperCase()}</span><strong>Your status</strong><small>{myStatus ? "View update" : "Add a moment"}</small>
      </button>
      {people.filter((person) => person.id !== user.id).map((person) => {
        const latest = items.find((item) => item.user_id === person.id);
        return latest ? <button type="button" className="status-person-card" key={person.id} onClick={() => void openStatus(latest)}>
          <span className="status-avatar-ring has-status">{person.avatar_url ? <img src={person.avatar_url} alt="" /> : (person.display_name || "S").slice(0,1).toUpperCase()}</span><strong>{person.display_name || person.username || "Member"}</strong><small>@{person.username || "member"}</small>
        </button> : null;
      })}
      {!items.length && <p className="status-hint">No active statuses yet. Share the first moment.</p>}
    </div>}
    {error && <p className="status-error" role="alert">{error}</p>}
    {viewer && <div className="status-viewer-backdrop" role="presentation" onClick={() => setViewer(null)}><section className="status-viewer-card" role="dialog" aria-modal="true" aria-label="View status" onClick={(event) => event.stopPropagation()}><button className="status-viewer-close" type="button" onClick={() => setViewer(null)} aria-label="Close status"><X size={18} aria-hidden="true" /></button><div className="status-viewer-author"><strong>{viewer.item.person.display_name || "Strimmer member"}</strong><small>Expires {new Date(viewer.item.expires_at).toLocaleString()}</small></div>{viewer.item.media_type === "video" ? <video src={viewer.url} controls autoPlay playsInline /> : <img src={viewer.url} alt={viewer.item.caption || "Member status"} />}{viewer.item.caption && <p>{viewer.item.caption}</p>}</section></div>}
  </section>;
}
