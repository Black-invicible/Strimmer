// Verifies the signed-in user, then places a bid through the place_bid() SQL function.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

// Maps database error messages to stable codes the app can display.
function mapError(message: string): { code: string; status: number; minimum?: number } {
  if (message.startsWith('BID_TOO_LOW:')) {
    return { code: 'BID_TOO_LOW', status: 422, minimum: Number(message.split(':')[1]) };
  }
  const known: Record<string, number> = {
    AUCTION_NOT_FOUND: 404,
    AUCTION_NOT_LIVE: 409,
    AUCTION_ENDED: 409,
    SELLER_CANNOT_BID: 403,
  };
  return { code: message, status: known[message] ?? 500 };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  // 1. Identify the caller from their own token (never from the request body).
  const authHeader = req.headers.get('Authorization') ?? '';
  const userClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: 'UNAUTHENTICATED' }, 401);

  // 2. Validate input.
  let body: { auction_id?: string; amount_kobo?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }
  const amount = body.amount_kobo;
  if (
    typeof body.auction_id !== 'string' ||
    typeof amount !== 'number' ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  ) {
    return json({ error: 'INVALID_INPUT' }, 400);
  }

  // 3. Place the bid with the service role (place_bid is locked to it).
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { data, error } = await admin.rpc('place_bid', {
    p_auction: body.auction_id,
    p_bidder: user.id,
    p_amount: amount,
  });

  if (error) {
    const mapped = mapError(error.message);
    return json(
      { error: mapped.code, ...(mapped.minimum ? { minimum_kobo: mapped.minimum } : {}) },
      mapped.status,
    );
  }
  return json({ bid: data }, 201);
});
