import { createClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import { getSupabaseConfig } from "../config/env";

const config = getSupabaseConfig();

/**
 * One shared browser client for the new TypeScript application.
 * Authorization must be enforced by Supabase RLS and server-side functions.
 * Never put service-role or Paystack secret keys in this client.
 */
export const supabase = createClient<Database>(
  config.url,
  config.publishableKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
      experimental: { passkey: true },
      storageKey: "sb-xtxhbfiuxytlsjzbxmgz-auth-token",
    },
    realtime: {
      params: { eventsPerSecond: 10 },
    },
  },
);
