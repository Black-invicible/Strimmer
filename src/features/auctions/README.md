# Auctions feature

Independent auction module for Strimmer. This feature owns auction listing rules, bidding, scheduled closing, winner selection, payment handoff, agreements and transfer status.

## Folder structure

- `database/` — feature-owned SQL schema and later migrations.
- `domain/` — auction rules, money helpers and validation.
- `data/` — Supabase queries and Edge Function clients.
- `server/` — privileged server-side operations and scheduled jobs.
- `ui/` — auction screens and reusable components.
- `styles/` — feature-specific styles.
- `tests/` — database, domain and integration tests.

## Files received

- `database/001_auction_schema.sql` — initial auction tables, public read policies, atomic bid RPC and expired-auction closing function. Added from the supplied SQL on 2026-12-16.

## Important integration notes

The supplied schema is stored as feature source, not yet applied to the live Supabase database. It references `content(id)` and `profiles(id)`; the existing Strimmer art-auction implementation currently uses `public.creations` and `auth.users` with tables named `strimmer_art_auctions` and `strimmer_art_bids`. Before migration, we must decide whether this is a separate general-purpose auction system or a replacement for the art-auction system, and align foreign keys accordingly.

All bid and close operations must remain server-only. The Edge Function must derive the bidder identity from the authenticated session and must never trust a bidder ID supplied by the browser. Keep service-role credentials out of client code. Review grants, RLS, function ownership and the `pg_cron` schedule before deployment.

Money is stored as integer kobo in this schema. Convert for display only; never use floating-point arithmetic for bid validation or payment calculations.

## Migration status

Scaffold and supplied SQL are committed. Not yet wired into the app, not yet applied to Supabase, and not yet deployed as a live auction flow. Legacy art-auction code remains active until the new module is integrated and tested.
