# Strimmer module development standard

This document defines how new features are built, connected and deployed.

## Ownership

Each product capability has one canonical owner under `src/features/<feature-name>/`. A module owns its screen, styles, domain rules, data adapters, validation, tests and documentation. It must expose a small public API to the app shell rather than reaching into another feature's private files.

## Recommended layout

```text
src/features/<feature-name>/
  README.md
  index.ts
  ui/
  domain/
  data/
  styles/
  assets/
  tests/
```

Use only the subfolders a feature needs. Keep its existing files in their respective feature folder; avoid giant shared scripts and avoid moving legacy files before their replacement is ready.

## Cross-feature communication

Use explicit interfaces and shared services in `src/shared/`. Shared contracts include authentication/session, identity, notifications, uploads, payments, currency/date formatting and permission checks. Do not query another feature's private tables or import its internal UI directly.

## Language selection

| Workload | Preferred language/runtime |
|---|---|
| Web UI and browser interactions | TypeScript/JavaScript, HTML and CSS |
| Supabase Edge Functions | TypeScript/Deno |
| Database schema and access policies | PostgreSQL SQL |
| AI/data-processing service | Python in a supported server runtime |
| Tauri desktop capabilities | Rust |
| Android-specific native integration | Kotlin/Java |
| iOS-specific native integration | Swift |

A feature can contain a frontend module plus a separately deployed backend service. They communicate through authenticated HTTP APIs, signed webhooks or queues with documented request/response schemas. Never import server-only code into browser bundles.

## Runtime boundaries

- Cloudflare Worker code must use APIs and libraries supported by the Workers runtime.
- Supabase Edge Functions own privileged operations that need database credentials or verified user context.
- Python is used for workloads that genuinely need its ecosystem; it is not treated as browser JavaScript.
- Native code belongs in the relevant platform folder and should be wrapped behind a stable app-facing interface.
- Secrets stay in platform secret stores, never in Git or frontend source.

## Completion checklist

- [ ] Module has a clear owner and README.
- [ ] UI is connected to the app shell.
- [ ] Real data and loading/error/empty states work.
- [ ] Authorization and RLS are correct.
- [ ] Mobile and desktop layouts are checked.
- [ ] Unit/integration tests cover core behaviour.
- [ ] Relevant migrations and server functions are committed.
- [ ] Cloudflare main-branch build and deployment are confirmed.
