import { describe, it, expect } from 'vitest';
import { minimumNextBidKobo, sellerPayoutKobo, platformFeeKobo, canTransition } from './rules';

describe('auction rules', () => {
  it('first bid must meet the starting price', () => {
    expect(minimumNextBidKobo({ bid_count: 0, start_price_kobo: 25_000_000, current_price_kobo: 25_000_000, min_increment_kobo: 500_000 }))
      .toBe(25_000_000);
  });

  it('later bids must beat the current price by the increment', () => {
    expect(minimumNextBidKobo({ bid_count: 3, start_price_kobo: 25_000_000, current_price_kobo: 42_000_000, min_increment_kobo: 500_000 }))
      .toBe(42_500_000);
  });

  it('payout and fee always add up to the final price', () => {
    const price = 43_000_001; // odd kobo value
    expect(sellerPayoutKobo(price) + platformFeeKobo(price)).toBe(price);
    expect(sellerPayoutKobo(price)).toBe(34_400_000);
  });

  it('only allowed status transitions are accepted', () => {
    expect(canTransition('live', 'closed')).toBe(true);
    expect(canTransition('no_sale', 'paid')).toBe(false);
    expect(canTransition('transferred', 'live')).toBe(false);
  });
});
