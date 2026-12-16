# Shared Supabase foundation

Strimmer's browser app uses one Supabase client at `src/shared/lib/supabase-client.js`. The legacy authentication module imports this client instead of constructing a second instance. The shared client remains exposed as `window.StrimmerSupabase` for existing scripts while modules are migrated incrementally.

The identity feature's first data service is `src/features/identity/identity-service.js`. It provides profile lookup by ID, current-member profile lookup, and bounded member search using the existing `profiles` fields. It does not change the active UI or replace the legacy profile editor yet.

The root `index.html` remains the production entry point. No React, bundler, TypeScript runtime, database migration, or deployment was introduced by this step.
