import { useState } from "react";
import { ImagePlus } from "lucide-react";
import { useAuth } from "../application/AuthProvider";
import "./my-profile.css";

export function CoverPhotoControl() {
  const { user, profile, updateCurrentCover } = useAuth();
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const currentUrl = (profile as (typeof profile & { cover_url?: string | null }))?.cover_url ?? null;

  async function onChoose(file: File | undefined) {
    if (!file || !user) return;
    setMessage("");
    const localPreview = URL.createObjectURL(file);
    setPreview(localPreview);
    setBusy(true);
    try {
      const savedUrl = await updateCurrentCover(file);
      setPreview(savedUrl);
      setMessage("Cover photo saved.");
    } catch (cause) {
      setPreview(null);
      setMessage(cause instanceof Error ? cause.message : "Your cover photo could not be saved.");
    } finally {
      URL.revokeObjectURL(localPreview);
      setBusy(false);
    }
  }

  const shown = preview ?? currentUrl;
  return <section className="cover-control" aria-label="Cover photo">
    <div className="cover-control-preview" style={shown ? { backgroundImage: `url("${shown}")` } : undefined}>
      {!shown && <span>No cover photo yet</span>}
    </div>
    <label className="cover-control-button">
      <ImagePlus size={18} aria-hidden="true" />
      <span>{busy ? "Saving cover…" : shown ? "Change cover photo" : "Add cover photo"}</span>
      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden disabled={busy} onChange={(event) => { void onChoose(event.target.files?.[0]); event.currentTarget.value = ""; }} />
    </label>
    {message && <p className="cover-control-message" role="status">{message}</p>}
  </section>;
}
