// The auction winner starts checkout. Creates a pending order and returns a Paystack payment link.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { json } from '../_shared/http.ts';

const SELLER_SHARE_PERCENT = 80;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  const userClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } },
  );
  const { data: { user } } = await userClient.auth.getUser();
  if (!user || !user.email) return json({ error: 'UNAUTHENTICATED' }, 401);

  let body: { auction_id?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }
  if (typeof body.auction_id !== 'string') return json({ error: 'INVALID_INPUT' }, 400);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const { data: auction } = await admin
    .from('auctions')
    .select('id, status, seller_id, winning_bid_id')
    .eq('id', body.auction_id)
    .maybeSingle();
  if (!auction) return json({ error: 'AUCTION_NOT_FOUND' }, 404);
  if (auction.status !== 'closed' || !auction.winning_bid_id) {
    return json({ error: 'AUCTION_NOT_CLOSED' }, 409);
  }

  const { data: winning } = await admin
    .from('bids')
    .select('bidder_id, amount_kobo')
    .eq('id', auction.winning_bid_id)
    .single();
  if (!winning || winning.bidder_id !== user.id) {
    return json({ error: 'NOT_WINNER' }, 403);
  }

  const { data: existing } = await admin
    .from('orders')
    .select('status, provider_reference')
    .eq('auction_id', auction.id)
    .maybeSingle();
  if (existing?.status === 'paid') return json({ error: 'ALREADY_PAID' }, 409);

  const amount = winning.amount_kobo as number;
  const sellerKobo = Math.floor((amount * SELLER_SHARE_PERCENT) / 100);
  const feeKobo = amount - sellerKobo;

  let reference: string;
  if (existing) {
    reference = existing.provider_reference;
  } else {
    reference = `STR-${crypto.randomUUID()}`;
    const { error } = await admin.from('orders').insert({
      auction_id: auction.id,
      buyer_id: user.id,
      seller_id: auction.seller_id,
      amount_kobo: amount,
      seller_kobo: sellerKobo,
      fee_kobo: feeKobo,
      provider_reference: reference,
    });
    if (error) {
      console.error('create-order insert failed', error.message);
      return json({ error: 'ORDER_CREATE_FAILED' }, 500);
    }
  }

  // Paystack amounts are in kobo, the same unit we store.
  const res = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${Deno.env.get('PAYSTACK_SECRET_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: user.email,
      amount,
      currency: 'NGN',
      reference,
      callback_url: `${Deno.env.get('PUBLIC_APP_URL')}/orders/${reference}`,
      metadata: { auction_id: auction.id },
    }),
  });
  const payload = await res.json();
  if (!res.ok || !payload.status) {
    console.error('paystack initialize failed', payload?.message);
    return json({ error: 'PAYMENT_INIT_FAILED' }, 502);
  }

  return json({ authorization_url: payload.data.authorization_url, reference });
});