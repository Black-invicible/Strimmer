import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Issues short-lived Cloudflare TURN credentials for authenticated Strimmer calls.
// The TURN key secret stays on the server; clients receive only expiring ICE credentials.
//
// Required Supabase secrets:
//   CLOUDFLARE_TURN_KEY_ID
//   CLOUDFLARE_TURN_API_TOKEN  (Cloudflare TURN key secret, not the account API token)

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://strimmer.blackorganization.org",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const fallbackIceServers = [{ urls: "stun:stun.l.google.com:19302" }];

function json(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status, headers: corsHeaders });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authorization = request.headers.get("Authorization") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!authorization.startsWith("Bearer ") || !supabaseUrl || !anonKey) {
    return json({ error: "Sign in to start a call." }, 401);
  }

  try {
    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: authorization, apikey: anonKey },
      signal: AbortSignal.timeout(8000),
    });
    if (!userResponse.ok) return json({ error: "Sign in to start a call." }, 401);
  } catch {
    return json({ error: "Could not verify your Strimmer session. Please try again." }, 503);
  }

  const keyId = Deno.env.get("CLOUDFLARE_TURN_KEY_ID");
  const keySecret = Deno.env.get("CLOUDFLARE_TURN_API_TOKEN");
  if (!keyId || !keySecret) {
    return json({
      configured: false,
      error: "Cloudflare TURN credentials have not been added to Supabase yet.",
      iceServers: fallbackIceServers,
    });
  }

  try {
    const response = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${keySecret}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ttl: 86400 }),
        signal: AbortSignal.timeout(10000),
      },
    );

    if (!response.ok) {
      return json({
        configured: false,
        error: "Cloudflare could not issue TURN credentials. Check the TURN key ID and secret in Supabase.",
        iceServers: fallbackIceServers,
      }, 503);
    }

    const data = await response.json();
    if (!Array.isArray(data?.iceServers) || data.iceServers.length === 0) {
      return json({
        configured: false,
        error: "Cloudflare returned no TURN servers.",
        iceServers: fallbackIceServers,
      }, 502);
    }

    return json({ configured: true, iceServers: data.iceServers });
  } catch {
    return json({
      configured: false,
      error: "Cloudflare TURN is temporarily unreachable.",
      iceServers: fallbackIceServers,
    }, 503);
  }
});
