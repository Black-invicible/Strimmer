import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";


function base64Url(value: string | Uint8Array): string {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function pemToBytes(pem: string): Uint8Array {
  const body = pem.replace(/-----BEGIN PRIVATE KEY-----/g, "").replace(/-----END PRIVATE KEY-----/g, "").replace(/\s/g, "");
  const binary = atob(body);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function getFirebaseAccessToken(serviceAccount: { project_id: string; client_email: string; private_key: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." +
    base64Url(JSON.stringify({
      iss: serviceAccount.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }));
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToBytes(serviceAccount.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: unsigned + "." + base64Url(new Uint8Array(signature)),
    }),
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) throw new Error("Google OAuth token request failed: " + (result.error_description || result.error || response.status));
  return result.access_token as string;
}

async function sendFirebaseNotification(accessToken: string, projectId: string, deviceToken: string, notification: { title: string; body: string; url: string; tag: string }): Promise<{ ok: boolean; expired: boolean }> {
  const response = await fetch("https://fcm.googleapis.com/v1/projects/" + encodeURIComponent(projectId) + "/messages:send", {
    method: "POST",
    headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        token: deviceToken,
        notification: { title: notification.title, body: notification.body },
        data: { url: notification.url, tag: notification.tag },
        android: { priority: "HIGH", notification: { channel_id: "strimmer_messages", sound: "strimmer_message" } },
      },
    }),
  });
  if (response.ok) return { ok: true, expired: false };
  const result = await response.json().catch(() => ({}));
  const details = result?.error?.details || [];
  const expired = result?.error?.status === "UNREGISTERED" ||
    details.some((detail: { errorCode?: string }) => detail.errorCode === "UNREGISTERED");
  console.error("Firebase push delivery failed", response.status, result?.error?.status || result?.error?.message || "unknown");
  return { ok: false, expired };
}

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
      .from("strimmer_notifications").select("id,recipient_id,actor_id,title,body,target_type,target_id,created_at")
      .eq("id", notificationId).maybeSingle();
    if (notificationError || !notification) return Response.json({ error: "Notification not found" }, { status: 404, headers: cors });

    const { data: actorProfile } = notification.actor_id
      ? await admin.from("profiles").select("display_name,username").eq("id", notification.actor_id).maybeSingle()
      : { data: null };
    const actorName = actorProfile?.display_name || actorProfile?.username || "";

    const category = ["conversation", "message"].includes(notification.target_type)
      ? "private_messages"
      : notification.target_type === "group"
      ? "group_messages"
       : ["security", "account", "auth", "art-auction", "art-payout"].includes(notification.target_type)
      ? "account_alerts"
      : "social_activity";

    const [{ data: prefs }, { data: subscriptions }, { data: nativeTokens }] = await Promise.all([
      admin.from("strimmer_notification_preferences").select("*").eq("user_id", notification.recipient_id).maybeSingle(),
      admin.from("strimmer_push_subscriptions").select("id,subscription").eq("user_id", notification.recipient_id),
      admin.from("strimmer_native_push_tokens").select("id,token").eq("user_id", notification.recipient_id),
    ]);
    if (prefs && prefs[category] === false) return Response.json({ sent: 0, skipped: "preference_disabled" }, { headers: cors });
    if (["conversation", "message"].includes(notification.target_type) && notification.target_id) {
      let conversationId = notification.target_id;
      if (notification.target_type === "message") {
        const { data: messageRow } = await admin.from("direct_messages").select("conversation_id")
          .eq("id", notification.target_id).maybeSingle();
        conversationId = messageRow?.conversation_id || "";
      }
      if (conversationId) {
        const { data: muted } = await admin.from("strimmer_conversation_mutes").select("conversation_id")
          .eq("conversation_id", conversationId).eq("user_id", notification.recipient_id).maybeSingle();
        if (muted) return Response.json({ sent: 0, skipped: "conversation_muted" }, { headers: cors });
      }
    }
    if (!subscriptions?.length && !nativeTokens?.length) return Response.json({ sent: 0, skipped: "no_devices" }, { headers: cors });

    const url = notification.target_type === "group" ? "/#groups"
      : ["conversation", "message"].includes(notification.target_type) ? "/messages?conversation=" + encodeURIComponent(notification.target_id || "")
      : notification.target_type === "status" ? "/"
      : notification.target_type === "marketplace" ? "/marketplace?item=" + encodeURIComponent(notification.target_id || "")
      : ["art-auction", "art-payout"].includes(notification.target_type) ? "/#art-auctions"
      : notification.target_type === "profile" ? "/discover?profile=" + encodeURIComponent(notification.target_id || "")
      : notification.target_type === "location-share" ? "/location?share=" + encodeURIComponent(notification.target_id || "")
      : notification.target_type === "live-event" ? "/live/" + encodeURIComponent(notification.target_id || "")
      : "/?post=" + encodeURIComponent(notification.target_id || "");
    const message = {
      title: notification.title || "Strimmer",
      body: (notification.kind === "private_message" && actorName ? actorName + " · " : "") + (notification.body || "You have a new notification."),
      url,
      icon: "/assets/icons/strimmer.svg",
      badge: "/assets/icons/strimmer.svg",
      tag: "strimmer-" + notification.id,
    };
    let webSent = 0, fcmSent = 0, expired = 0, failed = 0;
    if (subscriptions?.length) {
      webpush.setVapidDetails("mailto:alerts@blackorganization.org", publicKey, privateKey);
      for (const item of subscriptions) {
        try {
          await webpush.sendNotification(item.subscription, JSON.stringify(message), { TTL: 60 * 60 * 24 });
          webSent++;
          await admin.from("strimmer_push_subscriptions").update({ last_used_at: new Date().toISOString() }).eq("id", item.id);
        } catch (error) {
          const status = Number(error?.statusCode || 0);
          if (status === 404 || status === 410) {
            expired++;
            await admin.from("strimmer_push_subscriptions").delete().eq("id", item.id);
          } else {
            failed++;
            console.error("Web push delivery failed", status, error?.message);
          }
        }
      }
    }

    let fcmSkipped = "";
    const firebaseJson = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON") || "";
    if (nativeTokens?.length && firebaseJson) {
      try {
        const serviceAccount = JSON.parse(firebaseJson);
        if (!serviceAccount.project_id || !serviceAccount.client_email || !serviceAccount.private_key) {
          throw new Error("Firebase service account JSON is missing required fields.");
        }
        if (serviceAccount.project_id !== "strimmer-2490e") {
          throw new Error("Firebase service account project_id does not match the Strimmer Firebase project.");
        }
        const accessToken = await getFirebaseAccessToken(serviceAccount);
        for (const item of nativeTokens) {
          const result = await sendFirebaseNotification(accessToken, serviceAccount.project_id, item.token, message);
          if (result.ok) {
            fcmSent++;
            await admin.from("strimmer_native_push_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", item.id);
          } else if (result.expired) {
            expired++;
            await admin.from("strimmer_native_push_tokens").delete().eq("id", item.id);
          } else {
            failed++;
          }
        }
      } catch (error) {
        fcmSkipped = "firebase_configuration_error";
        console.error("Firebase push configuration error", error?.message || error);
      }
    } else if (nativeTokens?.length) {
      fcmSkipped = "firebase_credentials_missing";
    }
    return Response.json({ web_sent: webSent, fcm_sent: fcmSent, expired, failed, fcm_skipped: fcmSkipped || undefined }, { headers: cors });
  } catch (error) {
    console.error("Push dispatch error", error);
    return Response.json({ error: "Push dispatch failed" }, { status: 500, headers: cors });
  }
});
