import { useEffect, useState } from 'react';
import { formatNaira, sellerPayoutKobo, timeLeft, isBiddable } from '../rules';
import { useAuction } from '../useAuction';
import { BidForm } from './BidForm';

export function AuctionCard({ auctionId }: { auctionId: string }) {
  const { auction, bids, error, placing, bid } = useAuction(auctionId);
  const [, tick] = useState(0);

  // Re-render every 30 seconds so the countdown stays accurate.
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  if (!auction) return <p>Loading auction…</p>;

  const open = isBiddable(auction);

  return (
    <section className="auction-card" aria-labelledby="auction-title">
      <h2 id="auction-title">{auction.title}</h2>
      <p className="status">Status: {auction.status.replace('_', ' ')}</p>

      <dl className="facts">
        <div><dt>Current bid</dt><dd>{formatNaira(auction.current_price_kobo)}</dd></div>
        <div><dt>Starting price</dt><dd>{formatNaira(auction.start_price_kobo)}</dd></div>
        <div><dt>Bids</dt><dd>{auction.bid_count}</dd></div>
        <div><dt>Closes in</dt><dd>{timeLeft(auction.ends_at)}</dd></div>
      </dl>

      {open ? (
        <BidForm
          auction={auction}
          placing={placing}
          errorCode={error?.code}
          minimumFromServer={error?.code === 'BID_TOO_LOW' ? error.minimumKobo : undefined}
          onBid={bid}
        />
      ) : (
        <p className="closed">Bidding is closed for this listing.</p>
      )}

      <p className="split">
        If sold, the seller receives {formatNaira(sellerPayoutKobo(auction.current_price_kobo))} (80%).
      </p>

      <h3>Recent bids</h3>
      <ol className="bid-list">
        {bids.map((b) => (
          <li key={b.id}>
            {formatNaira(b.amount_kobo)} · {new Date(b.created_at).toLocaleString('en-NG')}
          </li>
        ))}
      </ol>
    </section>
  );
}
