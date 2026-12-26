import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };
const reply = (body: unknown, status=200) => new Response(JSON.stringify(body), { status, headers: cors });
function keyFromEnv(name:string, legacy:string) { try { const keys=JSON.parse(Deno.env.get(name)||"{}"); if(keys.default)return keys.default; } catch {} return Deno.env.get(legacy)||""; }
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const paystackKey = Deno.env.get("PAYSTACK_SECRET_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const publishableKey = keyFromEnv("SUPABASE_PUBLISHABLE_KEYS","SUPABASE_ANON_KEY");
  const secretKey = keyFromEnv("SUPABASE_SECRET_KEYS","SUPABASE_SERVICE_ROLE_KEY");
  if (!paystackKey) return reply({ error: "Stream payments are not activated yet. The platform administrator must add the Paystack secret key in Supabase Function Secrets." }, 503);
  if (!publishableKey || !secretKey) return reply({ error: "Supabase server keys are not configured for this function." }, 503);
  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return reply({ error: "Please sign in first." }, 401);
  const userClient = createClient(supabaseUrl, publishableKey, { global: { headers: { Authorization: authHeader } } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return reply({ error: "Your session has expired. Please sign in again." }, 401);
  const admin = createClient(supabaseUrl, secretKey);
  try {
    const body = await req.json();
    const creatorId = String(body.creator_id || "");
    const postId = body.post_id ? String(body.post_id) : null;
    const liveSessionId = body.live_session_id ? String(body.live_session_id) : null;
    const amount = Number(body.amount);
    const currency = String(body.currency || "NGN").toUpperCase();
    if (!creatorId || creatorId === user.id) return reply({ error: "Choose another creator to support." }, 400);
    if (!Number.isFinite(amount) || !Number.isSafeInteger(Math.round(amount * 100)) || amount <= 0 || !["NGN","USD"].includes(currency)) return reply({ error: "Invalid gift amount or currency." }, 400);
    if ((currency === "NGN" && amount < 100) || (currency === "USD" && amount < 2)) return reply({ error: "The minimum Stream gift is ₦100 or $2." }, 400);
    const { data: creator, error: creatorError } = await admin.from("profiles").select("id").eq("id", creatorId).maybeSingle();
    if (creatorError || !creator) return reply({ error: "Creator account not found." }, 404);
    if (currency !== "NGN") return reply({ error: "Automatic creator bank splits currently support NGN gifts only. Please choose NGN." }, 400);
    const { data: payoutProfile, error: payoutError } = await admin.from("strimmer_art_payout_profiles").select("subaccount_code,status,currency").eq("user_id", creatorId).maybeSingle();
    if (payoutError || !payoutProfile || payoutProfile.status !== "active") return reply({ error: "This creator has not verified a bank account for automatic 80/20 payments yet." }, 409);
    if (!payoutProfile.subaccount_code) return reply({ error: "This creator's bank account is verified, but Paystack has not activated the automatic 80/20 split account yet. Open Wallet → Add / change bank account and re-enter the bank details to finish activation." }, 409);
    if (String(payoutProfile.currency || "NGN").toUpperCase() !== currency) return reply({ error: "The creator's automatic split account does not support this payment currency." }, 400);
    if (liveSessionId) {
      const { data: liveSession, error: liveError } = await admin.from("strimmer_live_sessions").select("id,host_id,status,allow_gifts").eq("id", liveSessionId).maybeSingle();
      if (liveError || !liveSession || liveSession.host_id !== creatorId || liveSession.status !== "live" || !liveSession.allow_gifts) return reply({ error: "Gifts are unavailable for this live broadcast." }, 400);
    }
    if (postId) {
      const { data: post, error: postError } = await admin.from("social_posts").select("id,author_id,visibility").eq("id", postId).maybeSingle();
      if (postError || !post || post.author_id !== creatorId || post.visibility !== "public") return reply({ error: "That public post does not belong to the selected creator." }, 400);
    }
    const reference = "STRM_" + crypto.randomUUID().replaceAll("-","");
    const { data: gift, error: giftError } = await admin.from("stream_gifts").insert({
      giver_id: user.id, creator_id: creatorId, post_id: postId, live_session_id: liveSessionId, amount, currency,
      paystack_reference: reference, payment_status: "pending"
    }).select("id").single();
    if (giftError) return reply({ error: "Could not create the Stream gift record." }, 500);
    const callback = liveSessionId ? "https://strimmer.blackorganization.org/live/" + encodeURIComponent(liveSessionId) + "?stream=return&reference=" + encodeURIComponent(reference) : "https://blackorganization.org/?stream=return&reference=" + encodeURIComponent(reference);
    const paystackResponse = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST", headers: { Authorization: "Bearer " + paystackKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, amount: Math.round(amount * 100), currency, reference,
        callback_url: callback, subaccount: payoutProfile.subaccount_code, bearer: "account",
        metadata: { purpose: "strimmer_stream_gift", gift_id: gift.id, creator_id: creatorId, live_session_id: liveSessionId } })
    });
    const payment = await paystackResponse.json();
    if (!paystackResponse.ok || !payment.status || !payment.data?.authorization_url) {
      await admin.from("stream_gifts").update({ payment_status: "failed" }).eq("id",gift.id);
      return reply({ error: payment.message || "Paystack could not initialize this payment. Check that your account supports the selected currency." }, 400);
    }
    return reply({ authorization_url: payment.data.authorization_url, reference });
  } catch (error) { return reply({ error: error instanceof Error ? error.message : "Unable to start payment." }, 500); }
});