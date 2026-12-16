# Stories feature

Story and ebook reading experiences, chapter navigation, reading progress, bookmarks and reader preferences. Legacy source: story.html and features/story/.

## Module boundary

Keep feature UI, domain logic, data access adapters and tests inside this feature. Reuse `src/shared` contracts for identity, session, uploads, payments, notifications and formatting. Never bypass Supabase Row Level Security or trust client-side role checks for privileged actions.

## Migration status

Target folder scaffolded. Existing legacy code remains active until this module has feature parity and passes its tests.
