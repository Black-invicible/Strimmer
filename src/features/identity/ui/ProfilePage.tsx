import { CoverPhotoControl } from "./CoverPhotoControl";
import { ArrowLeft, MapPin, ShieldCheck, CheckCircle2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { profileToForm } from "../data/profile-service";
import type { ProfileFormValues } from "../domain/profile";
import { useAuth } from "../application/AuthProvider";
import { supabase } from "../../../core/lib/supabase";

interface ProfilePageProps {
  onBack(): void;
}

const AVATAR_MAX_BYTES = 3 * 1024 * 1024;
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export function ProfilePage({ onBack }: ProfilePageProps) {
  const { user, profile, updateCurrentProfile, uploadCurrentAvatar } = useAuth();
  const [form, setForm] = useState<ProfileFormValues | null>(profile ? profileToForm(profile) : null);
  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [addressVerified, setAddressVerified] = useState(false);
  const [addressBusy, setAddressBusy] = useState(false);
  const [addressStatus, setAddressStatus] = useState("");
  const avatarInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profile) setForm(profileToForm(profile));
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void (supabase as any).from("strimmer_member_addresses").select("address_text,verification_status").eq("user_id",user.id).maybeSingle().then(({data}: any) => {
      if (!active || !data) return;
      setForm(current => current ? {...current,address:data.address_text || ""} : current);
      setAddressVerified(data.verification_status === "verified");
      setAddressStatus(data.verification_status === "verified" ? "Address location verified" : "");
    });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    if (!selectedAvatar) {
      setAvatarPreview("");
      return;
    }
    const previewUrl = URL.createObjectURL(selectedAvatar);
    setAvatarPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [selectedAvatar]);

  if (!user || !profile || !form) {
    return (
      <main className="profile-page">
        <button className="text-button" type="button" onClick={onBack}>← Back</button>
        <p className="profile-empty">Your profile is still loading. Please try again in a moment.</p>
      </main>
    );
  }

  function change<K extends keyof ProfileFormValues>(key: K, value: ProfileFormValues[K]) {
    setForm((current) => current ? { ...current, [key]: value } : current);
    setMessage("");
    setError("");
    if (key === "address") { setAddressVerified(false); setAddressStatus(""); }
  }

  async function verifyAddress() {
    const address = form?.address.trim() || "";
    if (address.length < 8) { setError("Enter a complete street address, city and country."); return; }
    setAddressBusy(true); setError(""); setAddressStatus("");
    try {
      const response = await fetch("https://photon.komoot.io/api/?q=" + encodeURIComponent(address) + "&limit=5");
      if (!response.ok) throw new Error("Address verification is temporarily unavailable. Please try again.");
      const result = await response.json() as {features?: Array<{geometry?:{coordinates?:number[]};properties?:Record<string,unknown>}>};
      const match = (result.features || []).find(item => item.geometry?.coordinates?.length === 2 && item.properties && (item.properties.country || item.properties.city || item.properties.street || item.properties.name));
      if (!match?.geometry?.coordinates) throw new Error("Address could not be matched to a mapped location. Check spelling and include city and country.");
      const p = match.properties || {};
      const formattedAddress = [p.name,p.street,p.housenumber,p.district,p.city || p.locality,p.state,p.country].filter(Boolean).join(", ");
      const [longitude,latitude] = match.geometry.coordinates;
      const {error:saveError} = await (supabase as any).from("strimmer_member_addresses").upsert({user_id:user!.id,address_text:address,formatted_address:formattedAddress || address,latitude,longitude,verification_status:"verified",verified_at:new Date().toISOString(),updated_at:new Date().toISOString()},{onConflict:"user_id"});
      if (saveError) throw saveError;
      setAddressVerified(true); setAddressStatus("Mapped location matched: " + (formattedAddress || address));
    } catch (cause) { setAddressVerified(false); setError(cause instanceof Error ? cause.message : "Could not verify this address."); }
    finally { setAddressBusy(false); }
  }

  function handleAvatarSelection(file: File | undefined) {
    if (!file) return;
    setMessage("");
    setError("");
    if (!AVATAR_TYPES.includes(file.type)) {
      setSelectedAvatar(null);
      setError("Choose a JPG, PNG, WEBP or GIF image.");
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      setSelectedAvatar(null);
      setError("Your profile image must be 3 MB or smaller.");
      return;
    }
    setSelectedAvatar(file);
  }

  async function handleAvatarChange() {
    if (!selectedAvatar) return;
    setAvatarBusy(true);
    setError("");
    setMessage("");
    try {
      await uploadCurrentAvatar(selectedAvatar);
      setSelectedAvatar(null);
      setMessage("Your profile photo is live. Looking good!");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We could not upload your profile image. Please try again.");
    } finally {
      setAvatarBusy(false);
    }
  }


  async function handleRegisterPasskey() {
    setPasskeyBusy(true);
    setError("");
    setMessage("");
    try {
      const { data, error: passkeyError } = await supabase.auth.registerPasskey();
      if (passkeyError) throw passkeyError;
      setMessage("Passkey registered successfully" + (data?.friendly_name ? ": " + data.friendly_name : "") + ". You can now use it to sign in.");
    } catch (cause) {
      const code = typeof cause === "object" && cause !== null && "code" in cause ? String((cause as { code?: unknown }).code) : "";
      if (code === "passkey_disabled") {
        setError("Passkeys are not enabled in Strimmer's authentication settings yet. The platform administrator must enable them in Supabase → Authentication → Passkeys.");
      } else {
        setError(cause instanceof Error ? cause.message : "Could not register a passkey on this device.");
      }
    } finally {
      setPasskeyBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (form.address.trim() && !addressVerified) throw new Error("Verify your address before saving it.");
      await updateCurrentProfile(form);
      if (!form.address.trim() && user) { const {error:removeError} = await (supabase as any).from("strimmer_member_addresses").delete().eq("user_id",user.id); if (removeError) throw removeError; setAddressVerified(false); setAddressStatus(""); }
      setMessage("Your Strimmer profile has been updated.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We could not save your profile.");
    } finally {
      setBusy(false);
    }
  }

  const initials = profile.display_name.trim().slice(0, 1).toUpperCase() || "S";

  return (
    <main className="profile-page">
      <CoverPhotoControl />
      <button className="text-button" type="button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> Back to Strimmer</button>
      <section className="profile-heading">
        <div className="profile-avatar-control">
          <div className="profile-avatar">
            {avatarPreview || profile.avatar_url
              ? <img src={avatarPreview || profile.avatar_url || ""} alt="Profile preview" />
              : <span>{initials}</span>}
          </div>
          <div className="profile-avatar-actions">
            <strong>Make it yours</strong>
            <p>Choose a photo that helps people recognise you.</p>
            <div className="profile-avatar-buttons">
              <button
                className="button button-outline profile-avatar-choose"
                type="button"
                onClick={() => avatarInput.current?.click()}
                disabled={avatarBusy}
              >
                {selectedAvatar ? "Choose another" : "Choose photo"}
              </button>
              {selectedAvatar && (
                <button
                  className="button button-gold profile-avatar-upload"
                  type="button"
                  onClick={() => void handleAvatarChange()}
                  disabled={avatarBusy}
                >
                  {avatarBusy ? "Uploading…" : "Upload photo"}
                </button>
              )}
            </div>
            <small>JPG, PNG, WEBP or GIF · Up to 3 MB</small>
            {selectedAvatar && <small className="profile-avatar-filename">{selectedAvatar.name}</small>}
          </div>
          <input
            ref={avatarInput}
            className="profile-avatar-input"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            aria-label="Choose a profile photo"
            onChange={(event) => {
              handleAvatarSelection(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
        </div>
        <div className="profile-heading-copy">
          <p className="eyebrow">Your identity</p>
          <h1>Build your profile.</h1>
          <p>Set up how people discover and recognise you across Strimmer.</p>
        </div>
      </section>

      <form className="profile-form" onSubmit={handleSubmit}>
        <section className="profile-panel">
          <h2>Personal information</h2>
          <p className="profile-help">Your profile is connected to your existing Strimmer account.</p>
          <label className="profile-field">
            <span>Display name</span>
            <input value={form.displayName} onChange={(event) => change("displayName", event.target.value)} minLength={2} maxLength={80} required />
          </label>
          <label className="profile-field">
            <span>Username</span>
            <div className="username-input"><span>@</span><input value={form.username} onChange={(event) => change("username", event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} minLength={3} maxLength={24} required /></div>
            <small>3–24 characters. Lowercase letters, numbers and underscores.</small>
          </label>
          <label className="profile-field">
            <span>Bio</span>
            <textarea value={form.bio} onChange={(event) => change("bio", event.target.value)} maxLength={280} rows={4} placeholder="Tell the Strimmer community a little about yourself." />
            <small>{form.bio.length}/280 characters</small>
          </label>
        </section>


        <section className="profile-panel profile-address-panel">
          <div className="profile-address-title"><MapPin size={21}/><div><h2>Address & location</h2><p className="profile-help">Add your address so Strimmer can place you correctly on the map. Your full address is private and is never shown on your public profile.</p></div></div>
          <label className="profile-field">
            <span>Street address, city and country</span>
            <input value={form.address} onChange={event=>change("address",event.target.value)} maxLength={240} autoComplete="street-address" placeholder="Street, area, city, state, country"/>
          </label>
          <div className="profile-address-verify-row">
            <button className="button button-outline" type="button" onClick={()=>void verifyAddress()} disabled={addressBusy || !form.address.trim()}><ShieldCheck size={17}/>{addressBusy?"Checking address…":"Verify address"}</button>
            {addressVerified&&<span className="profile-address-verified"><CheckCircle2 size={16}/> Verified location</span>}
          </div>
          {addressStatus&&<p className="profile-address-status" role="status">{addressStatus}</p>}
          <p className="profile-help">Verification checks whether the address matches a mapped place. It does not prove residency or track live movements. Nearby sharing remains a separate opt-in setting.</p>
        </section>

        <section className="profile-panel">
          <h2>Fingerprint and passkey sign-in</h2>
          <p className="profile-help">Register a passkey on this device using its biometrics, screen lock or password manager. Your account email must be confirmed.</p>
          <button className="button button-outline" type="button" onClick={() => void handleRegisterPasskey()} disabled={passkeyBusy}>
            {passkeyBusy ? "Setting up passkey…" : "＋ Register this device"}
          </button>
        </section>

        <section className="profile-panel">
          <div className="business-toggle-row">
            <div>
              <h2>Business or organisation profile</h2>
              <p className="profile-help">Enable this if this account represents a business or organisation.</p>
            </div>
            <label className="switch-control">
              <input type="checkbox" checked={form.isBusiness} onChange={(event) => change("isBusiness", event.target.checked)} />
              <span />
            </label>
          </div>
          {form.isBusiness && (
            <div className="business-fields">
              <label className="profile-field">
                <span>Business / organisation name</span>
                <input value={form.businessName} onChange={(event) => change("businessName", event.target.value)} required maxLength={120} />
              </label>
              <label className="profile-field">
                <span>Category</span>
                <input value={form.businessCategory} onChange={(event) => change("businessCategory", event.target.value)} maxLength={80} placeholder="e.g. Fashion, Education, Technology" />
              </label>
              <label className="profile-field">
                <span>Business description</span>
                <textarea value={form.businessDescription} onChange={(event) => change("businessDescription", event.target.value)} rows={3} maxLength={500} />
              </label>
              <label className="profile-field">
                <span>Business phone</span>
                <input type="tel" value={form.businessPhone} onChange={(event) => change("businessPhone", event.target.value)} maxLength={30} />
              </label>
              <label className="profile-field">
                <span>Website</span>
                <input type="url" value={form.businessWebsite} onChange={(event) => change("businessWebsite", event.target.value)} placeholder="https://example.com" maxLength={200} />
              </label>
            </div>
          )}
        </section>

        {error && <p className="auth-feedback error" role="alert">{error}</p>}
        {message && <p className="auth-feedback success" role="status">{message}</p>}
        <button className="button button-gold profile-save" type="submit" disabled={busy}>{busy ? "Saving profile…" : "Save profile"}</button>
      </form>
    </main>
  );
}
