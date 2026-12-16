# Strimmer feature modules

Strimmer is being built as a modular application. Each feature owns its files, UI, styles, domain rules, data access and tests. The root `index.html` remains the current web entry point while the modular app is connected feature by feature.

## Canonical feature location

New canonical modules belong under `src/features/<feature-name>/`. Existing folders under root `features/` and `assets/` are legacy-active until their behaviour has been migrated and the app shell has switched over.

## Feature folder convention

A feature should grow into this shape as needed:

```text
src/features/example/
  README.md
  index.ts                 # public feature entry and exports
  ui/                      # screens, components and view logic
  domain/                  # business rules and validation
  data/                    # repositories and API adapters
  styles/                  # feature-scoped styles
  assets/                  # feature-owned icons/media
  tests/                   # unit and integration tests
```

Do not create empty files just to satisfy the tree. Add the files that the feature actually needs. Keep feature dependencies explicit and expose a small public API through `index.ts`.

## Language and runtime policy

Strimmer is allowed to be polyglot, but each language must run in a suitable runtime and communicate through documented contracts:

- **TypeScript/JavaScript:** web UI, browser features, Cloudflare Workers and Supabase Edge Functions.
- **SQL:** versioned database schema, indexes, policies and migrations under `supabase/migrations/`.
- **Python:** AI, data processing and specialised backend services where a Python runtime is available; expose these through authenticated HTTP APIs or queued jobs. Browser code must not import Python directly.
- **Rust:** Tauri desktop/native core under `src-tauri/`, and WebAssembly only where it provides a real benefit.
- **Kotlin/Java and Swift:** platform-specific Android/iOS integrations when Capacitor plugins or native shells require them.
- **HTML/CSS:** standalone feature views or templates where appropriate; do not duplicate a screen in several frameworks without a migration reason.

Do not force a language into Cloudflare Workers if the required libraries or runtime are not supported there. Put that service in a suitable host and keep its API contract in the feature documentation.

## Shared contracts

Features reuse shared authentication, identity, notifications, uploads, payments, formatting and API clients. Do not create a second Supabase client or duplicate core business rules inside a feature.

## Database and security

- Every database change is a timestamped SQL migration under `supabase/migrations/`.
- Every user-owned or private table must have appropriate Row Level Security.
- Privileged payment, payout, auction, signing and moderation operations run server-side.
- Never commit service-role keys, payment secrets, passwords or private credentials.

## Direct-main deployment workflow

- Work directly on `main` unless a separate branch is explicitly requested.
- Cloudflare Workers Builds watches the GitHub `main` branch and deploys on pushes.
- After each meaningful commit, inspect the Cloudflare build result and logs. Do not claim deployment succeeded until Cloudflare reports success.
- Keep commits focused so a broken change can be identified and repaired quickly.

## Definition of done

A feature is not complete because a folder exists or its screen looks finished. It needs working interactions, loading and error states, real data operations, authorization/RLS, responsive behaviour, tests and a documented status. Keep the old implementation until the replacement has parity; remove it only after references and behaviour have been checked.
