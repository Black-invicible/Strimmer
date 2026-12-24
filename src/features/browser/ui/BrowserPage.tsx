import { useState } from "react";
import { ArrowLeft, ArrowRight, ExternalLink, Globe, Home, LockKeyhole, RefreshCw } from "lucide-react";

const HOME = "https://midnight-angel-browser.lovable.app";

function normalizeAddress(value: string) {
  const input = value.trim();
  if (!input) return HOME;
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(input) ? input : input.includes(".") && !input.includes(" ") ? "https://" + input : "https://www.google.com/search?q=" + encodeURIComponent(input);
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.href;
  } catch { return null; }
}

export default function BrowserPage() {
  const [address, setAddress] = useState(HOME);
  const [currentUrl, setCurrentUrl] = useState(HOME);
  const [frameKey, setFrameKey] = useState(0);
  const [blocked, setBlocked] = useState(false);
  function go() {
    const next = normalizeAddress(address);
    if (!next) { setBlocked(true); return; }
    setBlocked(false); setCurrentUrl(next); setAddress(next); setFrameKey(value => value + 1);
  }
  function openExternal() { window.open(currentUrl, "_blank", "noopener,noreferrer"); }
  return <main className="strimmer-browser-page">
    <header className="strimmer-browser-header">
      <div className="strimmer-browser-title"><span className="strimmer-browser-mark"><Globe size={20}/></span><div><p className="eyebrow">STRIMMER TOOLS</p><h1>Browser</h1></div></div>
      <form className="strimmer-browser-address" onSubmit={event => { event.preventDefault(); go(); }}>
        <LockKeyhole size={16} aria-hidden="true"/>
        <input aria-label="Website address or search" value={address} onChange={event => setAddress(event.target.value)} placeholder="Search or enter website address"/>
        <button type="submit">Go</button>
      </form>
      <div className="strimmer-browser-actions">
        <button type="button" onClick={() => { setAddress(HOME); setCurrentUrl(HOME); setBlocked(false); setFrameKey(value => value + 1); }} aria-label="Browser home" title="Browser home"><Home size={18}/></button>
        <button type="button" onClick={() => setFrameKey(value => value + 1)} aria-label="Reload website" title="Reload"><RefreshCw size={18}/></button>
        <button type="button" onClick={openExternal} aria-label="Open in external browser" title="Open in phone browser"><ExternalLink size={18}/></button>
      </div>
    </header>
    {blocked && <p className="strimmer-browser-error" role="alert">Enter a valid http or https website address.</p>}
    <section className="strimmer-browser-frame-wrap">
      <iframe key={frameKey} src={currentUrl} title="Strimmer integrated browser" className="strimmer-browser-frame" referrerPolicy="strict-origin-when-cross-origin" allow="camera; microphone; geolocation; fullscreen; autoplay; clipboard-read; clipboard-write" onError={() => setBlocked(true)}/>
      <div className="strimmer-browser-frame-note">If a website refuses to load inside Strimmer, use <button type="button" onClick={openExternal}>Open in browser <ExternalLink size={13}/></button>.</div>
    </section>
  </main>;
}
