// Paystack calls this after a payment. It must be deployed with --no-verify-jwt.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { hmacSha512Hex, timingSafeEqual } from '../_shared/crypto.ts';
import { json } from '../_shared/http.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  // Read the raw body first: the signature is computed over the exact bytes.
  const raw = await req.text();
  const expected = await hmacSha512Hex(Deno.env.get('PAYSTACK_SECRET_KEY')!, raw);
  const received = req.headers.get('x-paystack-signature') ?? '';
  if (!timingSafeEqual(expected, received)) {
    return json({ error: 'BAD_SIGNATURE' }, 401);
  }

  const event = JSON.parse(raw);
  // Acknowledge events we don't use, so Paystack stops retrying them.
  if (event.event !== 'charge.success' || event.data?.status !== 'success') {
    return json({ ignored: true });
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { error } = await admin.rpc('mark_order_paid', {
    p_reference: event.data.reference,
    p_amount_kobo: event.data.amount,
  });

  if (error) {
    // Non-2xx makes Paystack retry, which is what we want for transient errors.
    console.error('mark_order_paid failed', error.message);
    return json({ error: error.message }, 500);
  }
  return json({ ok: true });
});