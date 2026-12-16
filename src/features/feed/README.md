# Feed feature

Unified home feed for posts and supported content types. Owns feed composition, ranking/pagination, reactions, comments and feed-level reporting. Legacy source: root social feed markup and assets/js/social.js.

## Module boundary

Keep feature UI, domain logic, data access adapters and tests inside this feature. Reuse `src/shared` contracts for identity, session, uploads, payments, notifications and formatting. Never bypass Supabase Row Level Security or trust client-side role checks for privileged actions.

## Migration status

Target folder scaffolded. Existing legacy code remains active until this module has feature parity and passes its tests.
