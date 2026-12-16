import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../../core/lib/supabase";

type StatusRow = import("../../../core/database.types").Database["public"]["Tables"]["strimmer_statuses"]["Row"];
type StatusPerson = { id: string; display_name: string; username: string | null; avatar_url: string | null };
type StatusItem = { status: StatusRow; person: StatusPerson };

export function StatusRail({ user, profile }: { user: User | null; profile: { avatar_url?: string | null; display_name?: string | null } | null }) {
  const [items, setItems] = useState<StatusItem[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState<StatusItem | null>(null);
  const [mediaUrl, setMediaUrl] = useState("");
  const [error, setError] = useState("");

  async function refresh() {
    if (!user) { setItems([]); return; }
    const { data, error: statusError } = await supabase.from("strimmer_statuses")
      .select("*").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(100);
    if (statusError) throw statusError;
    const rows = data ?? [];
    const ids = [...new Set(rows.map((row) => row.user_id))];
    if (!ids.length) { setItems([]); return; }
    const { data: profiles, error: profilesError } = await supabase.from("profiles")
      .select("id,display_name,username,avatar_url").in("id", ids);
    if (profilesError) throw profilesError;
    const people = new Map((profiles ?? []).map((person) => [person.id, person as StatusPerson]));
    setItems(rows.flatMap((status) => {
      const person = people.get(status.user_id);
      return person ? [{ status, person }] : [];
    }));
  }
  useEffect(() => { void refresh().catch((cause) => setError(cause instanceof Error ? cause.message : "Statuses could not load.")); }, [user?.id]);

  async function publish() {
    if (!user || !file || busy) return;
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    if (!isImage && !isVideo) { setError("Choose an image or video."); return; }
    if (file.size > 50 * 1024 * 1024) { setError("Status files must be 50 MB or smaller."); return; }
    setBusy(true); setError("");
    const extension = (file.name.split(".").pop() || (isImage ? "jpg" : "mp4")).toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = user.id + "/" + crypto.randomUUID() + "." + extension;
    try {
      const { error: uploadError } = await supabase.storage.from("strimmer-statuses").upload(path, file, { contentType: file.type });
      if (uploadError) throw uploadError;
      const { error: insertError } = await supabase.from("strimmer_statuses").insert({
        user_id: user.id, media_path: path, media_type: isVideo ? "video" : "image", caption: caption.trim(),
      });
      if (insertError) {
        await supabase.storage.from("strimmer-statuses").remove([path]);
        throw insertError;
      }
      setFile(null); setCaption("");
      const picker = document.getElementById("strimmer-status-file") as HTMLInputElement | null;
      if (picker) picker.value = "";
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Status could not be published."); }
    finally { setBusy(false); }
  }

  async function open(item: StatusItem) {
    setError("");
    const seconds = Math.max(60, Math.min(3600, Math.floor((new Date(item.status.expires_at).getTime() - Date.now()) / 1000)));
    const { data, error: urlError } = await supabase.storage.from("strimmer-statuses").createSignedUrl(item.status.media_path, seconds);
    if (urlError) { setError(urlError.message); return; }
    setMediaUrl(data.signedUrl); setActive(item);
  }

  const grouped = [...new Map(items.map((item) => [item.person.id, item])).values()];
  return <section className="strimmer-status-rail" aria-label="Member statuses">
    <div className="status-rail-heading"><div><p className="eyebrow">MOMENTS</p><h2>Statuses</h2></div><span>Disappear after 15 hours</span></div>
    <div className="status-rail-items">
      <label className="status-add-card">
        <span className="status-add-avatar">{profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : (profile?.display_name || user?.email || "S").slice(0, 1).toUpperCase()}</span>
        <strong>Your status</strong><small>{user ? "＋ Add a moment" : "Sign in to post"}</small>
        {user && <input id="strimmer-status-file" type="file" accept="image/*,video/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />}
      </label>
      {grouped.map((item) => <button className="status-person-card" type="button" key={item.person.id} onClick={() => void open(item)}>
        <span className="status-person-ring">{item.person.avatar_url ? <img src={item.person.avatar_url} alt="" /> : (item.person.display_name || "S").slice(0,1).toUpperCase()}</span>
        <strong>{item.person.id === user?.id ? "Your status" : item.person.display_name || item.person.username || "Member"}</strong>
      </button>)}
      {!grouped.length && <p className="status-empty">{user ? "No active statuses yet. Share the first moment." : "Sign in to see member statuses."}</p>}
    </div>
    {file && user && <div className="status-publish-panel"><span>{file.name}</span><input value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={500} placeholder="Add a caption (optional)" /><button className="button button-gold" type="button" disabled={busy} onClick={() => void publish()}>{busy ? "Posting…" : "Share status"}</button><button className="text-button" type="button" onClick={() => { setFile(null); setCaption(""); }}>Cancel</button></div>}
    {error && <p className="global-error" role="alert">{error}</p>}
    {active && <div className="status-viewer-backdrop" role="presentation" onClick={() => setActive(null)}><section className="status-viewer-card" role="dialog" aria-modal="true" aria-label="Status viewer" onClick={(event) => event.stopPropagation()}>
      <header><Link to={"/discover?profile=" + active.person.id}>{active.person.display_name || active.person.username || "Member"}</Link><button type="button" onClick={() => setActive(null)} aria-label="Close status">×</button></header>
      {active.status.media_type === "video" ? <video src={mediaUrl} controls autoPlay playsInline /> : <img src={mediaUrl} alt={active.status.caption || "Member status"} />}
      {active.status.caption && <p>{active.status.caption}</p>}
      <small>{new Date(active.status.created_at).toLocaleString()}</small>
    </section></div>}
  </section>;
}
