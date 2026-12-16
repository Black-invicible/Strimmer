import { useState } from 'react';
import { formatNaira } from '@/features/auctions';
import { startCheckout } from '../api';

interface Props {
  auctionId: string;
  amountKobo: number;
}

export function BuyButton({ auctionId, amountKobo }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      // Redirect to the Paystack payment page. Paystack returns the buyer to the order page.
      window.location.href = await startCheckout(auctionId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'CHECKOUT_FAILED');
      setBusy(false);
    }
  };

  return (
    <div className="buy">
      <button onClick={pay} disabled={busy}>
        {busy ? 'Opening checkout…' : `Pay ${formatNaira(amountKobo)}`}
      </button>
      {error && <p role="alert" className="error">Checkout could not start: {error}</p>}
    </div>
  );
}