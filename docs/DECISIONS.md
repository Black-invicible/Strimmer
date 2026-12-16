# Architecture decisions

## 2026-12-16 — Capability-based source structure

**Decision:** Adopt the agreed `src/app`, `src/features`, `src/shared`, `supabase`, `docs`, native-shell and `tests` layout as Strimmer's canonical target.

**Reason:** Clear feature ownership, reusable shared contracts and version-controlled database/security changes.

**Migration:** Branch-first and incremental. Keep the current root static app operational until each replacement is implemented, tested and switched over. Do not introduce a second production entrypoint prematurely.

**Compatibility:** Retain existing Capacitor and Tauri configuration. Inspect existing Supabase schema and functions before changing database design.
