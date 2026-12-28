import { appConfig } from "../../../core/config/env";

/**
 * Fetches short-lived Cloudflare TURN credentials for authenticated calls.
 * Never silently reports a STUN-only fallback as a fully configured relay.
 */
export async function loadIceServers(accessToken: string | undefined): Promise<RTCIceServer[]> {
  if (!accessToken) throw new Error("Your Strimmer session expired. Sign in again to start a call.");

  let response: Response;
  try {
    response = await fetch(`${appConfig.supabaseUrl}/functions/v1/strimmer-turn-credentials`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: appConfig.supabasePublishableKey,
        "Content-Type": "application/json",
      },
      body: "{}",
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new Error("Could not reach Strimmer's call relay service. Check your internet connection and try again.");
  }

  let data: { configured?: boolean; error?: string; iceServers?: RTCIceServer[] };
  try {
    data = await response.json();
  } catch {
    throw new Error("Strimmer received an invalid response from its call relay service.");
  }

  if (!response.ok || data.configured !== true) {
    throw new Error(data.error || "Strimmer's Cloudflare TURN relay is not configured correctly yet.");
  }

  const iceServers = Array.isArray(data.iceServers) ? data.iceServers : [];
  const hasTurn = iceServers.some(server => {
    const urls = Array.isArray(server.urls) ? server.urls : [server.urls];
    return urls.some(url => typeof url === "string" && url.startsWith("turn:"));
  });
  if (!hasTurn) throw new Error("Cloudflare returned no TURN relay servers. Please check the TURN key configuration.");

  return iceServers;
}
