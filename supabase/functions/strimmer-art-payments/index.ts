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


async function creatorSubaccount(userId: string) {
  const rows = await rest("/rest/v1/strimmer_art_payout_profiles?user_id=eq." + encodeURIComponent(userId) + "&select=subaccount_code,status,currency", {}, true);
  const profile = rows?.[0];
  if (!profile || profile.status !== "active" || !profile.subaccount_code) throw new Error("This creator has not connected a bank account for automatic 80/20 payments yet.");
  if (String(profile.currency || "NGN").toUpperCase() !== "NGN") throw new Error("Automatic creator bank splits currently support NGN accounts only.");
  return String(profile.subaccount_code);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const paystackSecret = env("PAYSTACK_SECRET_KEY");
  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature") || "";
  try {
    const payload = JSON.parse(rawBody);
    if (payload.action === "banks") {
      if (!paystackSecret) return json({ error: "Paystack is not configured." }, 503);
      const banksResponse = await fetch("https://api.paystack.co/bank?country=nigeria&perPage=100", { headers: { Authorization: "Bearer " + paystackSecret } });
      const banksData = await banksResponse.json();
      if (!banksResponse.ok || !banksData.status) return json({ error: "Could not load supported banks." }, 502);
      return json({ banks: (banksData.data || []).map((b: any) => ({ name: b.name, code: b.code, slug: b.slug })) });
    }
    if (signature) {
      if (!paystackSecret) return json({ error: "Paystack webhook verification is not configured." }, 503);
      const expected = await hmacSha512(paystackSecret, rawBody);
      if (!safeEqual(signature, expected)) return json({ error: "Invalid webhook signature." }, 401);
      if (payload.event !== "charge.success") return json({ received: true });
      const reference = String(payload.data?.reference || "");
      if (!reference) return json({ error: "Missing payment reference." }, 400);
      const verifyRes = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), { headers: { Authorization: "Bearer " + paystackSecret } });
      const verified = await verifyRes.json();
      if (!verifyRes.ok || !verified.status || verified.data?.status !== "success" || verified.data?.reference !== reference) return json({ error: "Payment verification failed." }, 400);
      if (payload.data?.metadata?.purchase_type === "chapter") {
        const orders = await rest("/rest/v1/strimmer_chapter_orders?provider_reference=eq." + encodeURIComponent(reference) + "&select=id,chapter_id,buyer_id,amount,currency,status", {}, true);
        const order = orders?.[0];
        if (!order) return json({ error: "Chapter order not found." }, 404);
        if (Number(verified.data.amount) !== Math.round(Number(order.amount) * 100) || verified.data.currency !== order.currency) return json({ error: "Verified payment amount or currency does not match this chapter." }, 409);
        if (String(verified.data?.metadata?.buyer_id || "") !== order.buyer_id || String(verified.data?.metadata?.chapter_id || "") !== order.chapter_id) return json({ error: "Chapter payment metadata does not match the order." }, 409);
        if (order.status !== "paid") await rest("/rest/v1/strimmer_chapter_orders?id=eq." + order.id, { method: "PATCH", body: JSON.stringify({ status: "paid", paid_at: new Date().toISOString(), updated_at: new Date().toISOString() }), headers: { Prefer: "return=minimal" } }, true);
        return json({ received: true, verified: true, type: "chapter" });
      }
      if (payload.data?.metadata?.purchase_type === "marketplace") {
        const orders = await rest("/rest/v1/strimmer_marketplace_orders?provider_reference=eq." + encodeURIComponent(reference) + "&select=id,creation_id,buyer_id,amount,currency,status", {}, true);
        const order = orders?.[0];
        if (!order) return json({ error: "Marketplace order not found." }, 404);
        if (Number(verified.data.amount) !== Math.round(Number(order.amount) * 100) || verified.data.currency !== order.currency) return json({ error: "Verified payment amount or currency does not match this order." }, 409);
        if (String(verified.data?.metadata?.buyer_id || "") !== order.buyer_id || String(verified.data?.metadata?.creation_id || "") !== order.creation_id) return json({ error: "Marketplace payment metadata does not match the order." }, 409);
        if (order.status !== "paid") {
          const now = new Date().toISOString();
          await rest("/rest/v1/strimmer_marketplace_orders?id=eq." + order.id, { method: "PATCH", body: JSON.stringify({ status: "paid", paid_at: now, updated_at: now }), headers: { Prefer: "return=minimal" } }, true);
        }
        return json({ received: true, verified: true, type: "marketplace" });
      }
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
    if (payload.action === "setup_payout_account") {
      if (!paystackSecret) return json({ error: "Paystack bank verification is unavailable." }, 503);
      const accountNumber = String(payload.account_number || "").replace(/\s/g, "");
      const bankCode = String(payload.bank_code || "");
      if (!/^\d{10}$/.test(accountNumber) || !/^\d{2,10}$/.test(bankCode)) return json({ error: "Enter a valid 10-digit Nigerian account number and select a bank." }, 400);
      const resolveResponse = await fetch("https://api.paystack.co/bank/resolve?account_number=" + encodeURIComponent(accountNumber) + "&bank_code=" + encodeURIComponent(bankCode), { headers: { Authorization: "Bearer " + paystackSecret } });
      const resolved = await resolveResponse.json();
      if (!resolveResponse.ok || !resolved.status || !resolved.data?.account_name) return json({ error: resolved.message || "We could not verify that bank account." }, 400);
      const subaccountResponse = await fetch("https://api.paystack.co/subaccount", {
        method: "POST", headers: { Authorization: "Bearer " + paystackSecret, "Content-Type": "application/json" },
        body: JSON.stringify({
          business_name: String(resolved.data.account_name).slice(0, 100),
          settlement_bank: bankCode,
          account_number: accountNumber,
          percentage_charge: 20,
          description: "Strimmer creator share - 80 percent automatic settlement",
          primary_contact_email: user.email,
          primary_contact_name: resolved.data.account_name
        }),
      });
      const subaccount = await subaccountResponse.json();
      if (!subaccountResponse.ok || !subaccount.status || !subaccount.data?.subaccount_code) return json({ error: subaccount.message || "Paystack could not activate automatic creator split for this bank account." }, 502);
      const recipientResponse = await fetch("https://api.paystack.co/transferrecipient", {
        method: "POST", headers: { Authorization: "Bearer " + paystackSecret, "Content-Type": "application/json" },
        body: JSON.stringify({ type: "nuban", name: resolved.data.account_name, account_number: accountNumber, bank_code: bankCode, currency: "NGN" }),
      });
      const recipient = await recipientResponse.json();
      const banksResponse = await fetch("https://api.paystack.co/bank?country=nigeria&perPage=100", { headers: { Authorization: "Bearer " + paystackSecret } });
      const banksData = await banksResponse.json();
      const bankName = (banksData.data || []).find((b: any) => String(b.code) === bankCode)?.name || "Verified Nigerian bank";
      await rest("/rest/v1/strimmer_art_payout_profiles?on_conflict=user_id", {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: user.id, provider: "paystack", recipient_code: recipient?.data?.recipient_code || null, subaccount_code: subaccount.data.subaccount_code, bank_code: bankCode, bank_name: bankName, account_name: resolved.data.account_name, account_last4: accountNumber.slice(-4), currency: "NGN", status: "active", updated_at: new Date().toISOString() }),
      }, true);
      return json({ verified: true, split_enabled: true, bank_name: bankName, account_name: resolved.data.account_name, account_last4: accountNumber.slice(-4), message: "Your bank account is connected for automatic 80/20 payment splits." });
    }
    if (payload.action === "verify_chapter") {
      if (!paystackSecret) return json({ error: "Paystack verification is unavailable." }, 503);
      const reference = String(payload.reference || "");
      if (!/^STRIMMER_CHAPTER_[0-9a-f]{32}$/i.test(reference)) return json({ error: "Invalid chapter payment reference." }, 400);
      const orders = await rest("/rest/v1/strimmer_chapter_orders?provider_reference=eq." + encodeURIComponent(reference) + "&select=id,chapter_id,buyer_id,amount,currency,status", {}, true);
      const order = orders?.[0];
      if (!order || order.buyer_id !== user.id) return json({ error: "This payment does not belong to your account." }, 403);
      const verifyRes = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), { headers: { Authorization: "Bearer " + paystackSecret } });
      const verified = await verifyRes.json();
      if (!verifyRes.ok || !verified.status || verified.data?.status !== "success" || verified.data?.reference !== reference) return json({ error: "Payment is not yet confirmed by Paystack." }, 409);
      if (Number(verified.data.amount) !== 25000 || verified.data.currency !== "NGN") return json({ error: "Verified payment amount or currency does not match the chapter price." }, 409);
      if (String(verified.data?.metadata?.buyer_id || "") !== order.buyer_id || String(verified.data?.metadata?.chapter_id || "") !== order.chapter_id) return json({ error: "Payment metadata does not match this chapter." }, 409);
      if (order.status !== "paid") await rest("/rest/v1/strimmer_chapter_orders?id=eq." + order.id + "&status=in.(pending,processing)", { method: "PATCH", body: JSON.stringify({ status: "paid", paid_at: new Date().toISOString(), updated_at: new Date().toISOString() }), headers: { Prefer: "return=minimal" } }, true);
      return json({ verified: true, order_id: order.id });
    }
    if (payload.action === "verify_marketplace") {
      if (!paystackSecret) return json({ error: "Paystack verification is unavailable." }, 503);
      const reference = String(payload.reference || "");
      if (!/^STRIMMER_MARKET_[0-9a-f]{32}$/i.test(reference)) return json({ error: "Invalid marketplace payment reference." }, 400);
      const verifyRes = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), { headers: { Authorization: "Bearer " + paystackSecret } });
      const verified = await verifyRes.json();
      if (!verifyRes.ok || !verified.status || verified.data?.status !== "success" || verified.data?.reference !== reference) return json({ error: "Payment is not yet confirmed by Paystack." }, 409);
      const orders = await rest("/rest/v1/strimmer_marketplace_orders?provider_reference=eq." + encodeURIComponent(reference) + "&select=id,creation_id,buyer_id,amount,currency,status", {}, true);
      const order = orders?.[0];
      if (!order || order.buyer_id !== user.id) return json({ error: "This payment does not belong to your account." }, 403);
      if (Number(verified.data.amount) !== Math.round(Number(order.amount) * 100) || verified.data.currency !== order.currency) return json({ error: "Verified payment amount or currency does not match this order." }, 409);
      if (String(verified.data?.metadata?.buyer_id || "") !== order.buyer_id || String(verified.data?.metadata?.creation_id || "") !== order.creation_id) return json({ error: "Payment metadata does not match this purchase." }, 409);
      if (order.status === "failed" || order.status === "refunded") return json({ error: "This order is no longer eligible for payment confirmation." }, 409);
      if (order.status !== "paid") {
        const now = new Date().toISOString();
        await rest("/rest/v1/strimmer_marketplace_orders?id=eq." + order.id + "&status=in.(pending,processing)", { method: "PATCH", body: JSON.stringify({ status: "paid", paid_at: now, updated_at: now }), headers: { Prefer: "return=minimal" } }, true);
      }
      return json({ verified: true, order_id: order.id });
    }
    if (payload.action === "verify_art") {
      if (!paystackSecret) return json({ error: "Paystack verification is unavailable." }, 503);
      const reference = String(payload.reference || "");
      if (!/^STRIMMER_ART_[0-9a-f]{32}$/i.test(reference)) return json({ error: "Invalid art-auction payment reference." }, 400);
      const payments = await rest("/rest/v1/strimmer_art_payments?provider_reference=eq." + encodeURIComponent(reference) + "&select=id,auction_id,buyer_id,amount,currency,status", {}, true);
      const payment = payments?.[0];
      if (!payment || payment.buyer_id !== user.id) return json({ error: "This payment does not belong to your account." }, 403);
      if (payment.status === "failed" || payment.status === "refunded") return json({ error: "This payment is no longer eligible for confirmation." }, 409);
      const verifyRes = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), { headers: { Authorization: "Bearer " + paystackSecret } });
      const verified = await verifyRes.json();
      if (!verifyRes.ok || !verified.status || verified.data?.status !== "success" || verified.data?.reference !== reference) return json({ error: "Payment is not yet confirmed by Paystack." }, 409);
      if (Number(verified.data.amount) !== Math.round(Number(payment.amount) * 100) || String(verified.data.currency).toUpperCase() !== String(payment.currency).toUpperCase()) return json({ error: "Verified payment amount or currency does not match this auction." }, 409);
      if (String(verified.data?.metadata?.buyer_id || "") !== payment.buyer_id || String(verified.data?.metadata?.auction_id || "") !== payment.auction_id || String(verified.data?.metadata?.strimmer_payment_id || "") !== payment.id) return json({ error: "Payment metadata does not match this auction." }, 409);
      if (payment.status !== "paid") {
        const now = new Date().toISOString();
        await rest("/rest/v1/strimmer_art_payments?id=eq." + payment.id + "&status=in.(pending,processing)", { method: "PATCH", body: JSON.stringify({ status: "paid", paid_at: now, updated_at: now }), headers: { Prefer: "return=minimal" } }, true);
        await rest("/rest/v1/strimmer_art_auctions?id=eq." + payment.auction_id, { method: "PATCH", body: JSON.stringify({ status: "paid", updated_at: now }), headers: { Prefer: "return=minimal" } }, true);
      }
      return json({ verified: true, payment_id: payment.id, auction_id: payment.auction_id });
    }
    if (payload.action === "initialize_chapter") {
      const chapterId = String(payload.chapter_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(chapterId)) return json({ error: "Select a valid chapter." }, 400);
      const order = await rest("/rest/v1/rpc/strimmer_create_chapter_order", { method: "POST", headers: { Authorization: authHeader }, body: JSON.stringify({ p_chapter_id: chapterId }) });
      if (!order?.id || order.buyer_id !== user.id) return json({ error: "Unable to prepare this chapter purchase." }, 400);
      if (order.status === "paid") return json({ already_paid: true, order_id: order.id });
      if (!paystackSecret) return json({ error: "Paystack checkout is unavailable." }, 503);
      const subaccount = await creatorSubaccount(String(order.seller_id || ""));
      if (String(order.currency).toUpperCase() !== "NGN") return json({ error: "Automatic creator splits currently support NGN chapter payments only." }, 400);
      if (order.status === "processing" && order.checkout_url) return json({ checkout_url: order.checkout_url, reference: order.provider_reference, order_id: order.id, amount: Number(order.amount) });
      const reference = "STRIMMER_CHAPTER_" + order.id.replaceAll("-", "");
      const initRes = await fetch("https://api.paystack.co/transaction/initialize", {
        method: "POST", headers: { Authorization: "Bearer " + paystackSecret, "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, amount: Math.round(Number(order.amount) * 100), currency: order.currency, reference, subaccount, bearer: "account", callback_url: "https://strimmer.blackorganization.org", metadata: { purchase_type: "chapter", chapter_id: order.chapter_id, buyer_id: user.id, seller_id: order.seller_id, order_id: order.id } })
      });
      const initialized = await initRes.json();
      if (!initRes.ok || !initialized.status || !initialized.data?.authorization_url) return json({ error: initialized.message || "Paystack could not initialize split chapter checkout." }, 502);
      await rest("/rest/v1/strimmer_chapter_orders?id=eq." + order.id, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ provider: "paystack", provider_reference: reference, checkout_url: initialized.data.authorization_url, status: "processing", updated_at: new Date().toISOString() }) }, true);
      return json({ checkout_url: initialized.data.authorization_url, reference, order_id: order.id, amount: Number(order.amount), split_enabled: true });
    }
    if (payload.action === "initialize_marketplace") {
      if (!paystackSecret) return json({ error: "Marketplace Paystack checkout is disabled; use manual OPay checkout." }, 503);
      const creationId = String(payload.creation_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(creationId)) return json({ error: "Select a valid marketplace creation." }, 400);
      const order = await rest("/rest/v1/rpc/strimmer_create_marketplace_order", {
        method: "POST", headers: { Authorization: authHeader },
        body: JSON.stringify({ p_creation_id: creationId })
      });
      if (!order?.id || order.buyer_id !== user.id) return json({ error: "Unable to prepare this marketplace purchase." }, 400);
      if (order.status === "paid") return json({ already_paid: true, order_id: order.id });
      const subaccount = await creatorSubaccount(String(order.seller_id || ""));
      if (String(order.currency).toUpperCase() !== "NGN") return json({ error: "Automatic creator splits currently support NGN marketplace payments only." }, 400);
      if (order.status === "processing" && order.checkout_url) return json({ checkout_url: order.checkout_url, reference: order.provider_reference, order_id: order.id, amount: Number(order.amount) });
      const reference = "STRIMMER_MARKET_" + order.id.replaceAll("-", "");
      const initRes = await fetch("https://api.paystack.co/transaction/initialize", {
        method: "POST", headers: { Authorization: "Bearer " + paystackSecret, "Content-Type": "application/json" },
        body: JSON.stringify({
          email: user.email, amount: Math.round(Number(order.amount) * 100), currency: order.currency,
          reference, subaccount, bearer: "account", callback_url: "https://strimmer.blackorganization.org",
          metadata: { purchase_type: "marketplace", marketplace_order_id: order.id, creation_id: order.creation_id, buyer_id: user.id }
        })
      });
      const initialized = await initRes.json();
      if (!initRes.ok || !initialized.status || !initialized.data?.authorization_url) return json({ error: initialized.message || "Paystack could not initialize checkout." }, 502);
      await rest("/rest/v1/strimmer_marketplace_orders?id=eq." + order.id, {
        method: "PATCH", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ provider: "paystack", provider_reference: reference, checkout_url: initialized.data.authorization_url, status: "processing", updated_at: new Date().toISOString() })
      }, true);
      return json({ checkout_url: initialized.data.authorization_url, reference, order_id: order.id, amount: Number(order.amount), split_enabled: true });
    }
    if (payload.action !== "initialize" || !payload.auction_id) return json({ error: "Unsupported action." }, 400);
    if (!paystackSecret) return json({ error: "Art auction Paystack checkout is unavailable." }, 503);
    const payment = await rest("/rest/v1/rpc/strimmer_create_art_payment", { method: "POST", headers: { Authorization: authHeader }, body: JSON.stringify({ p_auction_id: payload.auction_id, p_provider: "paystack" }) });
    if (!payment?.id || payment.buyer_id !== user.id) return json({ error: "Unable to prepare this auction payment." }, 400);
    if (payment.status === "processing" && payment.checkout_url) return json({ checkout_url: payment.checkout_url, reference: payment.provider_reference });
    const subaccount = await creatorSubaccount(String(payment.seller_id || ""));
    if (String(payment.currency).toUpperCase() !== "NGN") return json({ error: "Automatic creator splits currently support NGN art auction payments only." }, 400);
    const subaccount = await creatorSubaccount(String(payment.seller_id || ""));
    if (String(payment.currency).toUpperCase() !== "NGN") return json({ error: "Automatic creator splits currently support NGN art auction payments only." }, 400);
    const reference = "STRIMMER_ART_" + payment.id.replaceAll("-", "");
    const initRes = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST", headers: { Authorization: "Bearer " + paystackSecret, "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, amount: Math.round(Number(payment.amount) * 100), currency: payment.currency, reference, subaccount, bearer: "account", callback_url: "https://strimmer.blackorganization.org", metadata: { strimmer_payment_id: payment.id, auction_id: payment.auction_id, buyer_id: user.id } }),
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
