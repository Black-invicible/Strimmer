import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "../../../core/lib/supabase";

type AssetType = "music" | "sticker" | "emoji" | "greeting" | "resource";
type CommunityAsset = { id: string; asset_type: AssetType; title: string; description: string; storage_path: string; mime_type: string; is_published: boolean; created_at: string; preview_url?: string | null };

const FALLBACK_MIME: Record<string, string> = { mp3:"audio/mpeg",mp2:"audio/mpeg",m4a:"audio/x-m4a",aac:"audio/aac",wav:"audio/wav",ogg:"audio/ogg",opus:"audio/opus",flac:"audio/flac",aif:"audio/aiff",aiff:"audio/aiff",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",gif:"image/gif",svg:"image/svg+xml",mp4:"video/mp4",webm:"video/webm",pdf:"application/pdf",txt:"text/plain" };
function contentTypeFor(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  return file.type || FALLBACK_MIME[extension] || "application/octet-stream";
}

const ACCEPT: Record<AssetType, string> = {
  music: "audio/*", sticker: "image/*", emoji: "image/*", greeting: "image/*", resource: "image/*,audio/*,video/*,.pdf,.txt",
};

export function AdminCommunityLibrary() {
  const [assets, setAssets] = useState<CommunityAsset[]>([]);
  const [type, setType] = useState<AssetType>("music");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setError("");
    const { data, error: queryError } = await (supabase as any).from("strimmer_community_assets")
      .select("id,asset_type,title,description,storage_path,mime_type,is_published,created_at")
      .order("created_at", { ascending: false }).limit(100);
    if (queryError) { setError(queryError.message); return; }
    const rows = (data || []) as CommunityAsset[];
    const withUrls = await Promise.all(rows.map(async (asset) => {
      const { data: signed } = await supabase.storage.from("strimmer-community-assets").createSignedUrl(asset.storage_path, 1800);
      return { ...asset, preview_url: signed?.signedUrl || null };
    }));
    setAssets(withUrls);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !title.trim()) { setError("Choose a file and give it a title."); return; }
    if (file.size > 100 * 1024 * 1024) { setError("Files must be 100 MB or smaller."); return; }
    if (type === "music" && !file.type.startsWith("audio/") && !/\.(mp3|m4a|aac|wav|ogg|opus|flac|aiff)$/i.test(file.name)) { setError("Choose an audio file for the music library."); return; }
    if ((type === "sticker" || type === "emoji" || type === "greeting") && !file.type.startsWith("image/")) { setError("Choose an image file for this asset type."); return; }
    setBusy(true); setError(""); setNotice("");
    let path = "";
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sign in with the administrator account first.");
      const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
      path = auth.user.id + "/" + crypto.randomUUID() + "." + ext;
      const { error: uploadError } = await supabase.storage.from("strimmer-community-assets").upload(path, file, { contentType: contentTypeFor(file), upsert: false });
      if (uploadError) throw uploadError;
      const { error: insertError } = await (supabase as any).from("strimmer_community_assets").insert({
        asset_type: type, title: title.trim(), description: description.trim().slice(0, 500),
        storage_path: path, mime_type: contentTypeFor(file), is_published: true, created_by: auth.user.id,
      });
      if (insertError) { await supabase.storage.from("strimmer-community-assets").remove([path]); throw insertError; }
      setTitle(""); setDescription(""); setFile(null);
      const picker = document.getElementById("admin-community-asset-file") as HTMLInputElement | null;
      if (picker) picker.value = "";
      setNotice("Asset uploaded and published to the community library.");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The asset could not be uploaded."); }
    finally { setBusy(false); }
  }

  async function togglePublished(asset: CommunityAsset) {
    const { error: updateError } = await (supabase as any).from("strimmer_community_assets").update({ is_published: !asset.is_published }).eq("id", asset.id);
    if (updateError) { setError(updateError.message); return; }
    await load();
  }

  async function remove(asset: CommunityAsset) {
    if (!window.confirm("Delete " + asset.title + " from the Strimmer community library?")) return;
    setBusy(true); setError("");
    const { error: deleteError } = await (supabase as any).from("strimmer_community_assets").delete().eq("id", asset.id);
    if (deleteError) { setError(deleteError.message); setBusy(false); return; }
    const { error: storageError } = await supabase.storage.from("strimmer-community-assets").remove([asset.storage_path]);
    if (storageError) setError("Asset record removed, but its stored file could not be deleted: " + storageError.message);
    await load(); setBusy(false);
  }

  return <section className="admin-centre-section admin-community-library">
    <div className="admin-centre-section-heading"><div><p className="eyebrow">STRIMMER COMMUNITY LIBRARY</p><h2>Upload music, stickers, emojis & resources</h2><p>Publish official assets for members to use. Files are stored privately and served through signed access links.</p></div><button type="button" className="button button-outline" onClick={() => void load()}>Refresh library</button></div>
    {error && <p className="global-error" role="alert">{error}</p>}
    {notice && <p className="auth-feedback success" role="status">{notice}</p>}
    <form className="admin-community-upload" onSubmit={(event) => void upload(event)}>
      <label>Asset category<select value={type} onChange={(event) => setType(event.target.value as AssetType)}><option value="music">Music for Status</option><option value="sticker">Stickers</option><option value="emoji">Custom emojis</option><option value="greeting">Greeting artwork / banners</option><option value="resource">Other useful resources</option></select></label>
      <label>Title<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder={type === "emoji" ? "e.g. 🖤 or ✨" : "e.g. Strimmer Christmas greeting"} required /></label>
      <label>Description<input value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} placeholder="Tell members what this asset is for" /></label>
      {type === "emoji" && <small>For custom emojis, use the actual emoji character as the title. Members can insert it into their messages.</small>}<label>Choose file<input id="admin-community-asset-file" type="file" accept={ACCEPT[type]} onChange={(event) => setFile(event.target.files?.[0] || null)} required /></label>
      {file && <small>{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</small>}
      <button className="button button-gold" type="submit" disabled={busy || !file || !title.trim()}>{busy ? "Uploading…" : "Upload & publish asset"}</button>
    </form>
    <div className="admin-community-assets-grid">{assets.map((asset) => <article className="admin-community-asset" key={asset.id}>
      {asset.preview_url && asset.mime_type.startsWith("image/") ? <img src={asset.preview_url} alt={asset.title} /> : asset.mime_type.startsWith("audio/") && asset.preview_url ? <audio src={asset.preview_url} controls /> : <span className="admin-community-asset-icon">{asset.asset_type === "music" ? "♫" : asset.asset_type === "sticker" ? "✦" : asset.asset_type === "emoji" ? "☺" : asset.asset_type === "greeting" ? "🎄" : "▤"}</span>}
      <div><strong>{asset.title}</strong><small>{asset.asset_type} · {asset.is_published ? "Published" : "Hidden"}</small>{asset.description && <p>{asset.description}</p>}</div>
      <div className="admin-community-asset-actions"><button type="button" className="text-button" onClick={() => void togglePublished(asset)}>{asset.is_published ? "Hide" : "Publish"}</button><button type="button" className="text-button danger-text" disabled={busy} onClick={() => void remove(asset)}>Delete</button></div>
    </article>)}</div>
    {!assets.length && <p className="identity-muted">Your official community library is empty. Upload your first music track, sticker pack, emoji or greeting artwork here.</p>}
  </section>;
}
