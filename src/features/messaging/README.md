# Messaging feature

Direct and group messaging, inboxes, threads, realtime events, typing, receipts, attachments, voice notes and message moderation. Legacy source: assets/js/social.js, assets/js/groups.js and existing group/message UI.

## Module boundary

Keep feature UI, domain logic, data access adapters and tests inside this feature. Reuse `src/shared` contracts for identity, session, uploads, payments, notifications and formatting. Never bypass Supabase Row Level Security or trust client-side role checks for privileged actions.

## Migration status

Target folder scaffolded. Existing legacy code remains active until this module has feature parity and passes its tests.
