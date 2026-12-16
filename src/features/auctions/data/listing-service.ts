import { supabase } from '@/shared/lib/supabase';
import { readFunctionError } from '@/shared/lib/functionError';

/** Fingerprints the artwork file in the browser (SHA-256, hex). */
export async function hashFile(file: File): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function createListing(input: {
  title: string;
  startKobo: number;
  artworkSha256: string;
}) {
  const { data, error } = await supabase.functions.invoke('create-listing', {
    body: {
      title: input.title.trim(),
      start_price_kobo: input.startKobo,
      artwork_sha256: input.artworkSha256,
    },
  });
  if (error) throw new Error(await readFunctionError(error));
  return (data as { auction: { id: string } }).auction;
}