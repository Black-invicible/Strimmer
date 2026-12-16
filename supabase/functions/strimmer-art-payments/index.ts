import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-paystack-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const env = (name: string) => Deno.env.get(name) ?? "";

async function hmacSha512(secret: string, body: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return [...new Uint8Array(signature)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}
async function rest(path: string, init: RequestInit = {}, service = false) {
  const base = env("SUPABASE_URL");
  const key = service ? env("SUPABASE_SERVICE_ROLE_KEY") : env("SUPABASE_ANON_KEY");
  const response = await fetch(base + path, {
    ...init,
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      ...(service ? { Authorization: "Bearer " + key } : {}),
      ...(init.headers || {}),
    },
  });
  const raw = await response.text();
  let data: any = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!response.ok) throw new Error(data?.message || data?.msg || "Supabase request failed.");
  return data;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const paystackSecret = env("PAYSTACK_SECRET_KEY");
  if (!paystackSecret) return json({ error: "Payments are not configured yet. The administrator must add the Paystack secret key to the server environment." }, 503);
  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature") || "";
  try {
    const payload = JSON.parse(rawBody);
    if (signature) {
      const expected = await hmacSha512(paystackSecret, rawBody);
      if (!safeEqual(signature, expected)) return json({ error: "Invalid webhook signature." }, 401);
      if (payload.event !== "charge.success") return json({ received: true });
      const reference = String(payload.data?.reference || "");
      if (!reference) return json({ error: "Missing payment reference." }, 400);
      const verifyRes = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), { headers: { Authorization: "Bearer " + paystackSecret } });
      const verified = await verifyRes.json();
      if (!verifyRes.ok || !verified.status || verified.data?.status !== "success" || verified.data?.reference !== reference) return json({ error: "Payment verification failed." }, 400);
      const payments = await rest("/rest/v1/strimmer_art_payments?provider_reference=eq." + encodeURIComponent(reference) + "&select=id,auction_id,amount,currency,status", {}, true);
      const payment = payments?.[0];
      if (!payment) return json({ error: "Payment record not found." }, 404);
      if (Number(verified.data.amount) !== Math.round(Number(payment.amount) * 100) || verified.data.currency !== payment.currency) return json({ error: "Verified payment amount or currency does not match the auction." }, 409);
      if (payment.status !== "paid") {
        const now = new Date().toISOString();
        await rest("/rest/v1/strimmer_art_payments?id=eq." + payment.id, { method: "PATCH", body: JSON.stringify({ status: "paid", paid_at: now, updated_at: now }), headers: { Prefer: "return=minimal" } }, true);
        await rest("/rest/v1/strimmer_art_auctions?id=eq." + payment.auction_id, { method: "PATCH", body: JSON.stringify({ status: "paid", updated_at: now }), headers: { Prefer: "return=minimal" } }, true);
      }
      return json({ received: true, verified: true });
    }

    const authHeader = req.headers.get("authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Sign in to continue." }, 401);
    const user = await rest("/auth/v1/user", { headers: { Authorization: authHeader } });
    if (!user?.id || !user?.email) return json({ error: "A verified account email is required for checkout." }, 401);
    if (payload.action !== "initialize" || !payload.auction_id) return json({ error: "Unsupported action." }, 400);
    const payment = await rest("/rest/v1/rpc/strimmer_create_art_payment", { method: "POST", headers: { Authorization: authHeader }, body: JSON.stringify({ p_auction_id: payload.auction_id, p_provider: "paystack" }) });
    if (!payment?.id || payment.buyer_id !== user.id) return json({ error: "Unable to prepare this auction payment." }, 400);
    if (payment.status === "processing" && payment.checkout_url) return json({ checkout_url: payment.checkout_url, reference: payment.provider_reference });
    const reference = "STRIMMER_ART_" + payment.id.replaceAll("-", "");
    const initRes = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST", headers: { Authorization: "Bearer " + paystackSecret, "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, amount: Math.round(Number(payment.amount) * 100), currency: payment.currency, reference, callback_url: "https://strimmer.blackorganization.org", metadata: { strimmer_payment_id: payment.id, auction_id: payment.auction_id, buyer_id: user.id } }),
    });
    const initialized = await initRes.json();
    if (!initRes.ok || !initialized.status || !initialized.data?.authorization_url) return json({ error: initialized.message || "Paystack could not initialize checkout." }, 502);
    await rest("/rest/v1/strimmer_art_payments?id=eq." + payment.id, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ provider: "paystack", provider_reference: reference, checkout_url: initialized.data.authorization_url, status: "processing", updated_at: new Date().toISOString() }) }, true);
    return json({ checkout_url: initialized.data.authorization_url, reference });
  } catch (error) {
    console.error("Strimmer Paystack error", error);
    return json({ error: error instanceof Error ? error.message : "Payment request failed." }, 400);
  }
});
