export const LISTING_DURATION_DAYS = 30;
export const MIN_START_KOBO = 100_000;     // ₦1,000
export const MIN_INCREMENT_KOBO = 500_000; // ₦5,000

/** Turns text like "250,000" or "₦1,000.50" into kobo. Returns null if invalid. */
export function nairaToKobo(input: string): number | null {
  const cleaned = input.replace(/[,s₦]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

export interface ListingDraft {
  title: string;
  startNaira: string;
  artworkSha256: string;
}

export type ListingField = 'title' | 'price' | 'artwork';

export type ListingValidation =
  | { ok: true; startKobo: number }
  | { ok: false; errors: Partial<Record<ListingField, string>> };

export function validateListing(draft: ListingDraft): ListingValidation {
  const errors: Partial<Record<ListingField, string>> = {};
  const title = draft.title.trim();

  if (title.length < 3 || title.length > 140) {
    errors.title = 'Title must be 3 to 140 characters.';
  }

  const kobo = nairaToKobo(draft.startNaira);
  if (kobo === null || kobo < MIN_START_KOBO) {
    errors.price = 'Starting price must be at least ₦1,000.';
  }

  if (!/^[a-f0-9]{64}$/.test(draft.artworkSha256)) {
    errors.artwork = 'Upload the artwork file first.';
  }

  if (Object.keys(errors).length > 0 || kobo === null) {
    return { ok: false, errors };
  }
  return { ok: true, startKobo: kobo };
}