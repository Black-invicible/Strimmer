# Auctions feature

Art auction lifecycle, bids, anti-sniping/closing rules, winner selection, payment state and dispute handoff. Legacy source: assets/js/art-auctions.js and admin auction modules.

## Module boundary

Keep feature UI, domain logic, data access adapters and tests inside this feature. Reuse `src/shared` contracts for identity, session, uploads, payments, notifications and formatting. Never bypass Supabase Row Level Security or trust client-side role checks for privileged actions.

## Migration status

Target folder scaffolded. Existing legacy code remains active until this module has feature parity and passes its tests.
