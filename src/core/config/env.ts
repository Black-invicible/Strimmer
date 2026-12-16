function requiredEnv(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

// These are the same public Supabase project values already used by the live
// Strimmer browser client. The publishable key is safe for browser delivery;
// all data permissions remain enforced by Supabase RLS.
export const appConfig = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || "https://xtxhbfiuxytlsjzbxmgz.supabase.co",
  supabasePublishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_Ff8LQIe9HsjYVTKBHvUsDQ_10bBoPzk",
} as const;

export function getSupabaseConfig() {
  return {
    url: requiredEnv("VITE_SUPABASE_URL", appConfig.supabaseUrl),
    publishableKey: requiredEnv("VITE_SUPABASE_PUBLISHABLE_KEY", appConfig.supabasePublishableKey),
  } as const;
}
