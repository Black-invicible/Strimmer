import { useEffect, useState } from 'react';
import { supabase } from '@/shared/lib/supabase';
import { fetchAgreement, fetchSignatures, signAgreement } from '../api';
import { buildTerms } from '../terms';
import type { Agreement, Signature } from '../types';

interface Props {
  auctionId: string;
  artworkTitle: string;
}

export function AgreementView({ auctionId, artworkTitle }: Props) {
  const [agreement, setAgreement] = useState<Agreement | null>(null);
  const [signatures, setSignatures] = useState<Signature[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const a = await fetchAgreement(auctionId);
    setAgreement(a);
    setSignatures(a ? await fetchSignatures(a.id) : []);
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
    load().catch(() => setError('Could not load the agreement.'));
  }, [auctionId]);

  if (!agreement) {
    return <p>No sale agreement yet. It is created once payment is confirmed.</p>;
  }

  const isParty = userId === agreement.buyer_id || userId === agreement.seller_id;
  const alreadySigned = signatures.some((s) => s.signer_id === userId);
  const canSign = isParty && !alreadySigned && agreement.status === 'awaiting_signatures';

  const signedBy = (party: 'buyer' | 'seller') => {
    const s = signatures.find((x) => x.party === party);
    return s ? `Signed by ${s.signature_name}` : 'Not yet signed';
  };

  const sign = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signAgreement(agreement.id, name.trim());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'SIGN_FAILED');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="agreement" aria-labelledby="agreement-title">
      <h2 id="agreement-title">Sale agreement</h2>
      <pre className="terms">{buildTerms(agreement, artworkTitle)}</pre>

      <ul className="signatures">
        <li>Buyer: {signedBy('buyer')}</li>
        <li>Seller: {signedBy('seller')}</li>
      </ul>

      {canSign && (
        <form onSubmit={sign} className="sign-form">
          <label htmlFor="sig-name">Type your full name to sign</label>
          <input
            id="sig-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            disabled={busy}
          />
          <label className="checkbox">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} disabled={busy} />
            I have read and agree to these terms.
          </label>
          <button type="submit" disabled={busy || !agreed || name.trim().length < 3}>
            {busy ? 'Signing…' : 'Sign agreement'}
          </button>
        </form>
      )}

      {agreement.status === 'signed' && (
        <p className="success">Both parties have signed. Ownership has been transferred to the buyer.</p>
      )}
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  );
}
