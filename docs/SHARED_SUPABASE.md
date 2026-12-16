# Shared Supabase foundation

Strimmer's browser app uses one Supabase client at `src/shared/lib/supabase-client.js`. The legacy authentication module imports this client instead of constructing a second instance. The shared client remains exposed as `window.StrimmerSupabase` for existing scripts while modules are migrated incrementally.

The identity feature's first data service is `src/features/identity/identity-service.js`. It provides profile lookup by ID, current-member profile lookup, and bounded member search using the existing `profiles` fields. It does not change the active UI or replace the legacy profile editor yet.

The root `index.html` remains the production entry point. No React, bundler, TypeScript runtime, database migration, or deployment was introduced by this step.


## Identity service consumers

The People profile modal now loads its canonical member record through `getProfileById()` in the shared identity service. The direct-message member search now uses `searchProfiles()` from the same service. Existing UI actions (Follow, Message, Block and Report) remain in the legacy profile modal while the modular UI is developed. These changes preserve the gradual migration: no route cutover or deployment has happened.
