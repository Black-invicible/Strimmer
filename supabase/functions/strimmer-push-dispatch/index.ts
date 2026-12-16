import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-push-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });

  const dispatchSecret = Deno.env.get("PUSH_DISPATCH_SECRET") || "";
  const suppliedSecret = req.headers.get("x-push-secret") || "";
  const suppliedBytes = new TextEncoder().encode(suppliedSecret);
  const expectedBytes = new TextEncoder().encode(dispatchSecret);
  let secretMismatch = suppliedBytes.length ^ expectedBytes.length;
  for (let i = 0; i < Math.min(suppliedBytes.length, expectedBytes.length); i++) {
    secretMismatch |= suppliedBytes[i] ^ expectedBytes[i];
  }
  if (!dispatchSecret || secretMismatch !== 0) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: cors });
  }

  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY") || "";
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY") || "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!publicKey || !privateKey || !supabaseUrl || !serviceKey) {
    return Response.json({ error: "Push server secrets are not configured" }, { status: 503, headers: cors });
  }

  try {
    const body = await req.json();
    const notificationId = body?.record?.id || body?.notification_id;
    if (!notificationId) return Response.json({ error: "Missing notification id" }, { status: 400, headers: cors });

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: notification, error: notificationError } = await admin
      .from("strimmer_notifications").select("id,recipient_id,title,body,target_type,created_at")
      .eq("id", notificationId).maybeSingle();
    if (notificationError || !notification) return Response.json({ error: "Notification not found" }, { status: 404, headers: cors });

    const category = ["conversation", "message"].includes(notification.target_type)
      ? "private_messages"
      : notification.target_type === "group"
      ? "group_messages"
       : ["security", "account", "auth", "art-auction", "art-payout"].includes(notification.target_type)
      ? "account_alerts"
      : "social_activity";

    const [{ data: prefs }, { data: subscriptions }] = await Promise.all([
      admin.from("strimmer_notification_preferences").select("*").eq("user_id", notification.recipient_id).maybeSingle(),
      admin.from("strimmer_push_subscriptions").select("id,subscription").eq("user_id", notification.recipient_id),
    ]);
    if (prefs && prefs[category] === false) return Response.json({ sent: 0, skipped: "preference_disabled" }, { headers: cors });
    if (!subscriptions?.length) return Response.json({ sent: 0, skipped: "no_devices" }, { headers: cors });

    webpush.setVapidDetails("mailto:alerts@blackorganization.org", publicKey, privateKey);
    const url = notification.target_type === "group" ? "/#groups"
      : ["conversation", "message"].includes(notification.target_type) ? "/#messages"
      : ["art-auction", "art-payout"].includes(notification.target_type) ? "/#art-auctions" : "/#home-feed";
    let sent = 0, expired = 0, failed = 0;
    for (const item of subscriptions) {
      try {
        await webpush.sendNotification(item.subscription, JSON.stringify({
          title: notification.title || "Strimmer",
          body: notification.body || "You have a new notification.",
          url,
          tag: "strimmer-" + notification.id,
        }), { TTL: 60 * 60 * 24 });
        sent++;
        await admin.from("strimmer_push_subscriptions").update({ last_used_at: new Date().toISOString() }).eq("id", item.id);
      } catch (error) {
        const status = Number(error?.statusCode || 0);
        if (status === 404 || status === 410) {
          expired++;
          await admin.from("strimmer_push_subscriptions").delete().eq("id", item.id);
        } else {
          failed++;
          console.error("Push delivery failed", status, error?.message);
        }
      }
    }
    return Response.json({ sent, expired, failed }, { headers: cors });
  } catch (error) {
    console.error("Push dispatch error", error);
    return Response.json({ error: "Push dispatch failed" }, { status: 500, headers: cors });
  }
});
