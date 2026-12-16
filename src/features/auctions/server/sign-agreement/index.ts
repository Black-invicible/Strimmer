// A buyer or seller signs the sale agreement by typing their full name.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { sha256Hex } from '../_shared/crypto.ts';
import { json } from '../_shared/http.ts';

const ERROR_STATUS: Record<string, number> = {
  AGREEMENT_NOT_FOUND: 404,
  AGREEMENT_ALREADY_SIGNED: 409,
  ALREADY_SIGNED: 409,
  TERMS_VERSION_MISMATCH: 409,
  NOT_A_PARTY: 403,
};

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

  const agreementId = typeof body.agreement_id === 'string' ? body.agreement_id : '';
  const name = typeof body.signature_name === 'string' ? body.signature_name.trim() : '';
  const termsVersion = typeof body.terms_version === 'string' ? body.terms_version : '';

  if (!agreementId || name.length < 3 || name.length > 120 || !termsVersion) {
    return json({ error: 'INVALID_INPUT' }, 400);
  }

  // Store a salted hash of the IP address, never the address itself.
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
  const ipHash = await sha256Hex(`${ip}|${Deno.env.get('IP_HASH_SALT') ?? ''}`);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { data, error } = await admin.rpc('record_signature', {
    p_agreement: agreementId,
    p_signer: user.id,
    p_name: name,
    p_terms_version: termsVersion,
    p_ip_hash: ipHash,
  });

  if (error) {
    const code = error.message.trim();
    return json({ error: code }, ERROR_STATUS[code] ?? 500);
  }
  return json({ status: data });
});