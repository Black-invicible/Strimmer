import { useState } from 'react';
import { createListing, hashFile } from '../api';
import { validateListing, type ListingField } from '../rules';

interface Props {
  onCreated?: (auctionId: string) => void;
}

export function CreateListingForm({ onCreated }: Props) {
  const [title, setTitle] = useState('');
  const [startNaira, setStartNaira] = useState('');
  const [artworkSha256, setArtworkSha256] = useState('');
  const [fileName, setFileName] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<ListingField, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setArtworkSha256(await hashFile(file));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateListing({ title, startNaira, artworkSha256 });
    if (!result.ok) {
      setFieldErrors(result.errors);
      return;
    }
    setFieldErrors({});
    setServerError(null);
    setBusy(true);
    try {
      const auction = await createListing({
        title,
        startKobo: result.startKobo,
        artworkSha256,
      });
      onCreated?.(auction.id);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'CREATE_FAILED');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="listing-form">
      <h2>List an artwork for auction</h2>

      <label htmlFor="listing-title">Title</label>
      <input
        id="listing-title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={140}
        disabled={busy}
      />
      {fieldErrors.title && <p role="alert" className="error">{fieldErrors.title}</p>}

      <label htmlFor="listing-price">Starting price (₦)</label>
      <input
        id="listing-price"
        inputMode="numeric"
        value={startNaira}
        onChange={(e) => setStartNaira(e.target.value)}
        disabled={busy}
      />
      {fieldErrors.price && <p role="alert" className="error">{fieldErrors.price}</p>}

      <label htmlFor="listing-file">Artwork file</label>
      <input id="listing-file" type="file" accept="image/*,application/pdf" onChange={onFile} disabled={busy} />
      {fileName && <p className="hint">Fingerprinted: {fileName}</p>}
      {fieldErrors.artwork && <p role="alert" className="error">{fieldErrors.artwork}</p>}

      <p className="hint">The auction runs for 30 days. Sales are subject to the sale agreement.</p>

      <button type="submit" disabled={busy}>
        {busy ? 'Publishing…' : 'Publish listing'}
      </button>
      {serverError && <p role="alert" className="error">Could not publish: {serverError}</p>}
    </form>
  );
}