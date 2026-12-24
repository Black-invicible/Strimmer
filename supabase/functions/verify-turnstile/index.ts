import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://strimmer.blackorganization.org",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return Response.json({ success: false, error: "Method not allowed." }, { status: 405, headers: corsHeaders });
  }

  const secret = Deno.env.get("CLOUDFLARE_TURNSTILE_SECRET_KEY");
  if (!secret) {
    return Response.json({ success: false, error: "Cloudflare verification is not configured on the server." }, { status: 503, headers: corsHeaders });
  }

  try {
    const body = await request.json();
    const token = typeof body?.token === "string" ? body.token : "";
    if (!token || token.length > 2048) {
      return Response.json({ success: false, error: "A valid verification token is required." }, { status: 400, headers: corsHeaders });
    }

    const form = new URLSearchParams({ secret, response: token });
    const remoteIp = request.headers.get("CF-Connecting-IP");
    if (remoteIp) form.set("remoteip", remoteIp);

    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      return Response.json({ success: false, error: "Cloudflare verification service is unavailable." }, { status: 502, headers: corsHeaders });
    }

    const result = await response.json();
    const allowedHostnames = (Deno.env.get("CLOUDFLARE_TURNSTILE_HOSTNAMES") || "strimmer.blackorganization.org")
      .split(",").map((host) => host.trim().toLowerCase()).filter(Boolean);
    const hostname = typeof result.hostname === "string" ? result.hostname.toLowerCase() : "";
    const verified = result.success === true && allowedHostnames.includes(hostname);

    return Response.json({ success: verified }, { status: verified ? 200 : 403, headers: corsHeaders });
  } catch {
    return Response.json({ success: false, error: "Could not validate the Cloudflare verification token." }, { status: 400, headers: corsHeaders });
  }
});
