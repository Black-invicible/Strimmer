import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !serviceKey) {
    return Response.json({ error: "Reminder worker is not configured" }, { status: 503, headers: cors });
  }

  try {
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const suppliedSecret = req.headers.get("x-cron-secret") || "";
    const { data: authorized, error: authError } = await admin.rpc(
      "verify_strimmer_live_reminder_cron_secret",
      { candidate: suppliedSecret },
    );
    if (authError || authorized !== true) {
      return Response.json({ error: "Unauthorized" }, { status: 401, headers: cors });
    }

    const { data: deliveries, error: claimError } = await admin.rpc(
      "claim_strimmer_live_event_reminders",
      { p_limit: 100 },
    );
    if (claimError) throw claimError;

    let created = 0;
    let failed = 0;
    for (const item of deliveries || []) {
      const eventTitle = String(item.event_title || "Strimmer Live event").trim().slice(0, 160);
      const isStarting = item.stage === "1_minute";
      const title = isStarting ? "Starting soon: " + eventTitle : "Live event in 15 minutes";
      const body = isStarting
        ? eventTitle + " is about to start. Tap to join the waiting room."
        : eventTitle + " starts in 15 minutes. Your waiting room is ready.";
      const { error: notificationError } = await admin
        .from("strimmer_notifications")
        .upsert({
          id: item.notification_id,
          recipient_id: item.user_id,
          actor_id: item.host_id,
          kind: "live_event_reminder",
          title,
          body,
          target_type: "live-event",
          target_id: item.session_id,
        }, { onConflict: "id", ignoreDuplicates: true });

      if (notificationError) {
        failed++;
        await admin.from("strimmer_live_event_reminder_deliveries")
          .update({ status: "failed", last_error: String(notificationError.message || "Notification insert failed").slice(0, 500) })
          .eq("id", item.delivery_id);
        continue;
      }

      const { error: markError } = await admin.from("strimmer_live_event_reminder_deliveries")
        .update({ status: "sent", sent_at: new Date().toISOString(), last_error: null })
        .eq("id", item.delivery_id);
      if (markError) {
        failed++;
        console.error("Could not mark live reminder delivery as sent", item.delivery_id, markError.message);
      } else {
        created++;
      }
    }

    return Response.json({
      claimed: (deliveries || []).length,
      notifications_created: created,
      failed,
    }, { headers: cors });
  } catch (error) {
    console.error("Strimmer live reminder worker failed", error);
    return Response.json({ error: "Reminder processing failed" }, { status: 500, headers: cors });
  }
});
