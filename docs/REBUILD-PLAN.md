# Strimmer TypeScript Rebuild

## Decision

The new Strimmer application is built with TypeScript throughout the application code. React is the UI framework and Vite is the build system. Existing production remains untouched until the replacement passes feature, security, and deployment checks.

## Branch and release safety

- Rebuild branch: `typescript-rebuild`
- Production branch: `main`
- Do not deploy this branch to the production Worker until an explicit cutover.
- Do not delete the existing vanilla-JavaScript application while migration is in progress.
- Reuse the existing Supabase project, database, storage buckets, Paystack integration, and auction records after auditing compatibility.
- Never expose Supabase service-role keys or Paystack secret keys to browser code.

## Target architecture

- `src/app`: application shell, routing, providers and layouts
- `src/core`: configuration, authentication, permissions, logging and shared platform contracts
- `src/shared`: reusable UI, utilities, validation and typed API helpers
- `src/features/<feature>`: isolated domain modules with domain, data, application and UI layers
- `supabase/functions`: server-side TypeScript Edge Functions
- `supabase/migrations`: reviewed, additive database migrations
- `tests`: unit, integration and end-to-end tests

## Feature migration order

1. Build and test tooling, design system, routing and error handling.
2. Supabase client, session restoration, identity, profiles and permissions.
3. Social feed, follows, reactions and notifications.
4. Messaging, groups and media.
5. Creator Studio, publishing, HTML/PPTX story reader and marketplace.
6. Paystack checkout, creator earnings, gifts and payouts.
7. Art Auctions: integrate with the existing `strimmer_art_*` tables and payment functions; do not create a parallel generic auction database.
8. Watch, media delivery, live streaming and Study.
9. Business, administration, moderation, analytics and native packaging.

## Quality gates

Every feature must include strict TypeScript types, validation at trust boundaries, authorization enforced server-side, tests for important business rules, loading/empty/error states, and accessibility checks. Database changes must be checked against the live schema before applying. A feature is not complete merely because its UI renders.

## Current status

The TypeScript/React/Vite foundation has been started on the rebuild branch. It is not yet connected to production data and is not deployed to the production domain.
