# Marketplace feature

Product and digital-content catalogue, listing details, search/filtering, cart/checkout and creator listings. Legacy source: existing marketplace views and assets/js/marketplace-checkout.js.

## Module boundary

Keep feature UI, domain logic, data access adapters and tests inside this feature. Reuse `src/shared` contracts for identity, session, uploads, payments, notifications and formatting. Never bypass Supabase Row Level Security or trust client-side role checks for privileged actions.

## Migration status

Target folder scaffolded. Existing legacy code remains active until this module has feature parity and passes its tests.
