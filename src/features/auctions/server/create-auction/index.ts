// Seller creates a 30-day live auction. The browser sends the artwork fingerprint.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { json } from '../_shared/http.ts';

const DURATION_DAYS = 30;
const MIN_START_KOBO = 100_000;          // ₦1,000
const MAX_START_KOBO = 1_000_000_000_000;
const MIN_INCREMENT_KOBO = 500_000;      // ₦5,000

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  const userClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } },
  );
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: 'UNAUTHENTICATED' }, 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const start = body.start_price_kobo;
  const hash = typeof body.artwork_sha256 === 'string' ? body.artwork_sha256.toLowerCase() : '';

  if (title.length < 3 || title.length > 140) {
    return json({ error: 'INVALID_TITLE' }, 422);
  }
  if (
    typeof start !== 'number' ||
    !Number.isSafeInteger(start) ||
    start < MIN_START_KOBO ||
    start > MAX_START_KOBO
  ) {
    return json({ error: 'INVALID_START_PRICE', minimum_kobo: MIN_START_KOBO }, 422);
  }
  if (!/^[a-f0-9]{64}$/.test(hash)) {
    return json({ error: 'INVALID_ARTWORK_HASH' }, 422);
  }

  const now = new Date();
  const ends = new Date(now.getTime() + DURATION_DAYS * 86_400_000);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { data, error } = await admin
    .from('auctions')
    .insert({
      seller_id: user.id,
      title,
      start_price_kobo: start,
      min_increment_kobo: MIN_INCREMENT_KOBO,
      current_price_kobo: start,
      bid_count: 0,
      status: 'live',
      starts_at: now.toISOString(),
      ends_at: ends.toISOString(),
      artwork_sha256: hash,
    })
    .select()
    .single();

  if (error) {
    console.error('create-listing insert failed', error.message);
    return json({ error: 'CREATE_FAILED' }, 500);
  }
  return json({ auction: data }, 201);
});