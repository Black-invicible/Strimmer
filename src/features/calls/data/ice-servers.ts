import { appConfig } from "../../../core/config/env";

const STUN_ONLY: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

/**
 * Gets the ICE servers for a call. Uses the TURN relay when the server has it
 * configured, so calls work across mobile networks. Falls back to STUN.
 */
export async function loadIceServers(accessToken: string | undefined): Promise<RTCIceServer[]> {
  if (!accessToken) return STUN_ONLY;
  try {
    const response = await fetch(`${appConfig.supabaseUrl}/functions/v1/strimmer-turn-credentials`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: appConfig.supabasePublishableKey,
        "Content-Type": "application/json",
      },
      body: "{}",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return STUN_ONLY;
    const data = await response.json();
    return Array.isArray(data?.iceServers) && data.iceServers.length ? data.iceServers : STUN_ONLY;
  } catch {
    return STUN_ONLY;
  }
}
