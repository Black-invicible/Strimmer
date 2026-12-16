import { describe, it, expect } from 'vitest';
import { nairaToKobo, validateListing } from './rules';

describe('listing rules', () => {
  it('converts naira text to kobo', () => {
    expect(nairaToKobo('250,000')).toBe(25_000_000);
    expect(nairaToKobo('₦1,000.50')).toBe(100_050);
    expect(nairaToKobo('abc')).toBeNull();
  });

  it('rejects low prices and a missing artwork fingerprint', () => {
    const result = validateListing({ title: 'Golden', startNaira: '500', artworkSha256: 'x' });
    expect(result.ok).toBe(false);
  });

  it('accepts a valid listing', () => {
    const result = validateListing({
      title: 'Golden Morning',
      startNaira: '250000',
      artworkSha256: 'a'.repeat(64),
    });
    expect(result).toEqual({ ok: true, startKobo: 25_000_000 });
  });
});