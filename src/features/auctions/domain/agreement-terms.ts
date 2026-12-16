import { formatNaira, sellerPayoutKobo, platformFeeKobo } from '@/features/auctions';
import type { Agreement } from './types';

/** Bump this whenever the wording changes. Signatures are tied to a version. */
export const TERMS_VERSION = 'v1';

/**
 * Plain-text sale agreement shown before signing.
 * DRAFT: needs review by a Nigerian lawyer before launch.
 */
export function buildTerms(a: Agreement, artworkTitle: string): string {
  return [
    `SALE AGREEMENT (terms ${TERMS_VERSION})`,
    '',
    `Artwork: "${artworkTitle}"`,
    `Artwork fingerprint (SHA-256): ${a.artwork_sha256}`,
    `Sale price: ${formatNaira(a.amount_kobo)}`,
    `Seller receives: ${formatNaira(sellerPayoutKobo(a.amount_kobo))} (80%)`,
    `Strimmer platform fee: ${formatNaira(platformFeeKobo(a.amount_kobo))} (20%)`,
    '',
    '1. The seller confirms they own the artwork and have the right to sell it.',
    '2. The buyer confirms they won the auction and that the sale price has been paid.',
    '3. When both parties have signed, ownership of the artwork passes to the buyer.',
    '   Strimmer records the transfer against the artwork fingerprint above.',
    '4. Unless stated otherwise in writing, this sale transfers physical ownership of',
    '   the artwork only. It does not transfer copyright.',
    '5. Disputes are handled under Strimmer Rules and Regulations.',
  ].join('\\n');
}