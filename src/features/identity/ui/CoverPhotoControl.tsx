import { useState } from "react";
import { ImagePlus } from "lucide-react";
import { uploadProfileCover } from "../data/profile-service";

/** Lets a member choose a cover photo for their profile banner. */
export function CoverPhotoControl({ userId, currentUrl }: { userId: string; currentUrl: string | null }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function onChoose(file: File | undefined) {
    if (!file) return;
    setMessage("");
    setPreview(URL.createObjectURL(file));
    setBusy(true);
    try {
      await uploadProfileCover(userId, file);
      setMessage("Cover photo saved.");
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Your cover photo could not be saved.");
    } finally {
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
      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden disabled={busy} onChange={(event) => void onChoose(event.target.files?.[0])} />
    </label>
    {message && <p className="cover-control-message" role="status">{message}</p>}
  </section>;
}
