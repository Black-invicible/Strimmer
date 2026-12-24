import type { Auction, AuctionStatus } from './types';

// ---- Business rules (change here, not in components) ----
export const AUCTION_DURATION_DAYS = 30;
export const SELLER_SHARE_PERCENT = 90;      // Strimmer platform fee is 10%
export const PAYMENT_WINDOW_HOURS = 48;

// ---- Money helpers (all amounts are kobo, integers) ----

/** Smallest amount the next bid may be. */
export function minimumNextBidKobo(a: Pick<Auction, 'bid_count' | 'start_price_kobo' | 'current_price_kobo' | 'min_increment_kobo'>): number {
  return a.bid_count === 0
    ? a.start_price_kobo
    : a.current_price_kobo + a.min_increment_kobo;
}

/** Seller gets 90% of the final price, rounded down to whole kobo. */
export function sellerPayoutKobo(finalPriceKobo: number): number {
  return Math.floor((finalPriceKobo * SELLER_SHARE_PERCENT) / 100);
}

/** Platform fee is whatever is left, so payout + fee always equals the price. */
export function platformFeeKobo(finalPriceKobo: number): number {
  return finalPriceKobo - sellerPayoutKobo(finalPriceKobo);
}

export function formatNaira(kobo: number): string {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 })
    .format(kobo / 100);
}

// ---- State machine ----

const ALLOWED: Record<AuctionStatus, AuctionStatus[]> = {
  draft: ['live'],
  live: ['closed', 'no_sale'],
  closed: ['paid'],
  paid: ['agreement_signed'],
  agreement_signed: ['transferred'],
  no_sale: [],
  transferred: [],
};

export function canTransition(from: AuctionStatus, to: AuctionStatus): boolean {
  return ALLOWED[from].includes(to);
}

export function isBiddable(a: Pick<Auction, 'status' | 'ends_at'>, now = new Date()): boolean {
  return a.status === 'live' && !!a.ends_at && now < new Date(a.ends_at);
}

export function timeLeft(endsAt: string | null, now = new Date()): string {
  if (!endsAt) return '—';
  const ms = new Date(endsAt).getTime() - now.getTime();
  if (ms <= 0) return 'Ended';
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return `${d}d ${h}h ${m}m`;
}
