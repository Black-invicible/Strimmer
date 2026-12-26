import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
function keyFromEnv(name: string, legacy: string) {
  try { const value = JSON.parse(Deno.env.get(name) || "{}"); if (value.default) return value.default; } catch {}
  return Deno.env.get(legacy) || "";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return reply({ error: "Sign in to manage your live broadcast." }, 401);

  const url = Deno.env.get("SUPABASE_URL") || "";
  const anon = keyFromEnv("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
  const service = keyFromEnv("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return reply({ error: "Live control service is not configured." }, 503);

  const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return reply({ error: "Your session expired. Sign in again." }, 401);

  try {
    const body = await req.json();
    if (body.action !== "end") return reply({ error: "Unsupported live action." }, 400);
    const sessionId = String(body.session_id || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)) {
      return reply({ error: "A valid live session is required." }, 400);
    }

    const admin = createClient(url, service);
    const { data: requested, error: lookupError } = await admin.from("strimmer_live_sessions")
      .select("id,status,ended_at").eq("id", sessionId).eq("host_id", user.id).maybeSingle();
    if (lookupError) return reply({ error: "Could not confirm the live session status." }, 500);
    if (!requested) return reply({ error: "This live session does not belong to your account." }, 404);
    if (requested.status === "ended") return reply({ ended: true, already_ended: true, session: requested });

    // A creator has one active live stage. Close this broadcast and any older
    // abandoned live-session records left behind by a disconnected browser.
    const endedAt = new Date().toISOString();
    const { data: endedSessions, error } = await admin.from("strimmer_live_sessions")
      .update({ status: "ended", ended_at: endedAt })
      .eq("host_id", user.id).eq("status", "live")
      .select("id,status,ended_at");
    if (error) {
      console.error("Could not end live sessions", error);
      return reply({ error: "Strimmer could not close this live session. Please try again." }, 500);
    }
    const session = (endedSessions || []).find((item: any) => item.id === sessionId) || requested;
    if (session.status === "ended" || requested.status === "ended") {
      return reply({ ended: true, session, closed_sessions: (endedSessions || []).length });
    }
    return reply({ error: "This live session could not be ended. Refresh and try again." }, 409);
  } catch (error) {
    console.error("Live control failed", error);
    return reply({ error: error instanceof Error ? error.message : "Live control failed." }, 500);
  }
});
