import { useEffect, useState } from "react";
import QRCode from "qrcode";

interface MemberQrCardProps {
  value: string;
  title: string;
  description: string;
  fileName?: string;
}

export function MemberQrCard({ value, title, description, fileName = "strimmer-qr.png" }: MemberQrCardProps) {
  const [image, setImage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setImage("");
    setError("");
    void QRCode.toDataURL(value, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 260,
      color: { dark: "#111111", light: "#ffffff" },
    }).then((url) => {
      if (active) setImage(url);
    }).catch(() => {
      if (active) setError("This QR code could not be generated on this device.");
    });
    return () => { active = false; };
  }, [value]);

  return (
    <section className="member-qr-card">
      <div className="member-qr-copy">
        <p className="eyebrow">SCAN WITH A CAMERA</p>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      <div className="member-qr-art" aria-live="polite">
        {image ? <img src={image} alt={`${title} QR code`} /> : error ? <p role="status">{error}</p> : <p>Creating QR code…</p>}
      </div>
      {image && <a className="button button-outline member-qr-download" href={image} download={fileName}>Download QR code</a>}
    </section>
  );
}
