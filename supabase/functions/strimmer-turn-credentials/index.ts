import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Issues short-lived TURN credentials for WebRTC calls. Calls behind mobile
// carrier networks often cannot connect with STUN alone, and this relay is what
// lets audio and video get through. Only signed-in members can request credentials.
//
// Required secrets (set with `supabase secrets set`):
//   CLOUDFLARE_TURN_KEY_ID      - the TURN key id from Cloudflare Calls
//   CLOUDFLARE_TURN_API_TOKEN   - an API token allowed to generate TURN credentials
// SUPABASE_URL and SUPABASE_ANON_KEY are provided by Supabase automatically.

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://strimmer.blackorganization.org",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const fallbackIceServers = [{ urls: "stun:stun.l.google.com:19302" }];

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed." }, { status: 405, headers: corsHeaders });
  }

  const authorization = request.headers.get("Authorization") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!authorization.startsWith("Bearer ") || !supabaseUrl || !anonKey) {
    return Response.json({ error: "Sign in to start a call." }, { status: 401, headers: corsHeaders });
  }

  // Confirm the caller is a real signed-in member before issuing relay credentials.
  const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { Authorization: authorization, apikey: anonKey },
    signal: AbortSignal.timeout(8000),
  });
  if (!userResponse.ok) {
    return Response.json({ error: "Sign in to start a call." }, { status: 401, headers: corsHeaders });
  }

  const keyId = Deno.env.get("CLOUDFLARE_TURN_KEY_ID");
  const apiToken = Deno.env.get("CLOUDFLARE_TURN_API_TOKEN");
  if (!keyId || !apiToken) {
    // Not configured yet: the app falls back to STUN, which works on Wi-Fi only.
    return Response.json({ configured: false, iceServers: fallbackIceServers }, { headers: corsHeaders });
  }

  try {
    const response = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: 3600 }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      return Response.json({ configured: false, iceServers: fallbackIceServers }, { headers: corsHeaders });
    }
    const data = await response.json();
    const relay = data?.iceServers;
    const iceServers = Array.isArray(relay) ? relay : relay ? [relay] : fallbackIceServers;
    return Response.json({ configured: true, iceServers }, { headers: corsHeaders });
  } catch {
    return Response.json({ configured: false, iceServers: fallbackIceServers }, { headers: corsHeaders });
  }
});
