import { useState } from 'react';
import { formatNaira, minimumNextBidKobo } from '../rules';
import type { Auction, BidErrorCode } from '../types';

const MESSAGES: Partial<Record<BidErrorCode, string>> = {
  UNAUTHENTICATED: 'Please sign in to bid.',
  AUCTION_NOT_LIVE: 'This auction is not open for bids.',
  AUCTION_ENDED: 'This auction has ended.',
  SELLER_CANNOT_BID: 'You cannot bid on your own listing.',
  NETWORK_ERROR: 'Could not place your bid. Check your connection and try again.',
};

interface Props {
  auction: Auction;
  placing: boolean;
  errorCode?: BidErrorCode;
  minimumFromServer?: number;
  onBid: (amountKobo: number) => Promise<boolean>;
}

export function BidForm({ auction, placing, errorCode, minimumFromServer, onBid }: Props) {
  const minimum = minimumFromServer ?? minimumNextBidKobo(auction);
  const [naira, setNaira] = useState(String(minimum / 100));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const kobo = Math.round(Number(naira) * 100);
    if (!Number.isSafeInteger(kobo) || kobo <= 0) return;
    await onBid(kobo);
  };

  const message =
    errorCode === 'BID_TOO_LOW'
      ? `Your bid must be at least ${formatNaira(minimumFromServer ?? minimum)}.`
      : errorCode ? MESSAGES[errorCode] : null;

  return (
    <form onSubmit={submit} className="bid-form">
      <label htmlFor="bid-amount">Your bid (₦)</label>
      <input
        id="bid-amount"
        inputMode="numeric"
        value={naira}
        onChange={(e) => setNaira(e.target.value.replace(/[^\d]/g, ''))}
        disabled={placing}
      />
      <p className="hint">Minimum: {formatNaira(minimum)}</p>
      <button type="submit" disabled={placing}>
        {placing ? 'Placing bid…' : 'Place bid'}
      </button>
      {message && <p role="alert" className="error">{message}</p>}
    </form>
  );
}
