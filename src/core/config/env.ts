function requiredEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const appConfig = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL,
  supabasePublishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
} as const;

export function getSupabaseConfig() {
  return {
    url: requiredEnv("VITE_SUPABASE_URL", appConfig.supabaseUrl),
    publishableKey: requiredEnv(
      "VITE_SUPABASE_PUBLISHABLE_KEY",
      appConfig.supabasePublishableKey,
    ),
  } as const;
}
