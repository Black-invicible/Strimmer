// Strimmer shared browser Supabase client.
// Keep one client instance so authentication, realtime and feature modules
// share the same browser session. The publishable key is safe for browser use;
// database access must still be protected by Supabase Row Level Security.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const SUPABASE_URL = "https://xtxhbfiuxytlsjzbxmgz.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Ff8LQIe9HsjYVTKBHvUsDQ_10bBoPzk";

export const supabase = window.StrimmerSupabase || createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: window.localStorage,
      storageKey: "sb-xtxhbfiuxytlsjzbxmgz-auth-token",
      flowType: "pkce"
    },
    realtime: {
      params: { eventsPerSecond: 10 }
    }
  }
);

// Preserve the existing global contract used by the legacy feature scripts.
window.StrimmerSupabase = supabase;
