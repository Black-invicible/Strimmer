# Identity feature

Profiles, account categories, identity badges, follows, blocks, member discovery and shared profile navigation. Every user identity should resolve to one canonical profile route.

The initial modular data service is `identity-service.js`. It supports profile lookup by ID, current-member profile lookup, and bounded member search using only the existing `profiles` fields: `id`, `username`, `display_name`, `avatar_url`, and `bio`.

Use this service for new modular identity work instead of adding another profile query or Supabase client. Existing legacy profile rendering and clickable profile entry points remain in place until the modular profile view has parity tests.

Migration status: data service added; legacy app remains active until parity tests pass. Account categories, badges, follows and profile actions will be expanded only after their current schema and policies have been inspected.
