# Strimmer Architecture

## Canonical target structure

The long-term application source lives under `src/`. Feature code is grouped by product capability, not by page or technology. Shared infrastructure lives in `src/shared/`. Supabase schema, policies and server-side functions are version-controlled under `supabase/`.

```text
src/
  app/                 # routing, providers, layout, theme, app shell
  features/            # isolated product capabilities
  shared/
    ui/                # reusable controls and visual primitives
    lib/               # Supabase client, currency/date/format helpers
    types/             # shared domain and account types
  main.tsx
supabase/
  migrations/
  functions/
  seed/
docs/
src-tauri/
android/
ios/
tests/
```

## Migration rule

The current production application is still the legacy static app rooted at `index.html`, with its existing `assets/`, `features/` and Supabase integrations. Those files remain in place while migration happens incrementally on `main`, with each completed change committed directly to the production branch so Cloudflare can build and deploy it.

Do not delete, rename, or relocate a legacy file until:
1. Its behaviour and database dependencies have been identified.
2. The replacement under `src/` has been implemented.
3. Existing IDs, event flows, auth, storage, realtime and payment behaviour have parity tests.
4. The new implementation has passed syntax, unit, RLS and end-to-end checks.
5. The app shell has been switched to the new module and the old path is no longer referenced.

Never maintain two competing implementations for one feature after cutover. During migration, mark the old path as legacy and the new path as target.

## Feature boundaries

- `feed`: unified feed for posts and supported content previews.
- `stories`: story/ebook reader and publishing presentation.
- `messaging`: direct messages, group conversations, threads and realtime.
- `marketplace`: catalogue, listings, purchases and creator-facing commerce.
- `auctions`: auction lifecycle, bids, close/winner/payment state.
- `agreements`: sale terms, signatures, signed copies and disputes.
- `study`: age bands, learning content, classes, assessments and parental controls.
- `business`: business onboarding and verification.
- `religion`: faith communities, Bible reading and live sessions.
- `shorts`, `live`, `moviebox`, `short-dramas`: separate media experiences.
- `personal-cards`: personal identity cards and sharing.
- `pages`: public Pages, roles and analytics.
- `creator-studio`: publishing, drafts, earnings and creator tools.
- `identity`: profiles, account types, badges, follows and member discovery.
- `policy`: settings, rules, help and about.
- `admin`: moderation and verification queues.

## Shared contracts

Features must reuse shared auth/session, identity, notifications, upload, payment and formatting contracts rather than creating duplicate clients or business rules. Store money as integer minor units with an explicit currency; display Nigerian naira using a shared formatter. Dates and timestamps must be stored consistently in UTC and formatted for the user's locale.

## Database and security

- Every schema change is a timestamped migration under `supabase/migrations/`.
- Row Level Security is required for user-owned and private data.
- Privileged operations (payment webhooks, auction closing, signing and business verification) belong in server-side Supabase Functions.
- `supabase/seed/` contains development/demo data only; never put production user data or secrets there.
- Do not commit API keys, service-role keys, passwords or private credentials.

## App shells

The web app remains the primary shared client. Capacitor shells live in `android/` and `ios/`; Tauri desktop configuration lives in `src-tauri/`. Shells should consume the same web build and shared feature code where possible.

## Testing expectations

- Unit tests for shared libraries and feature domain rules.
- RLS tests for ownership, membership and role boundaries.
- End-to-end tests for authentication, publishing, messaging, checkout, auctions and moderation.
- Run the existing JavaScript syntax check during the transition; introduce TypeScript/build checks when the TypeScript app entrypoint is activated.

## Current status

The target folders are being populated incrementally. A folder or README is an architectural placeholder until its feature has working UI, data operations, permissions and tests. The root `index.html` remains the active web entry point until a deliberate app-shell migration is completed.
