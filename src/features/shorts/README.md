# Shorts feature

Short-form vertical video feed, playback, creator attribution, reactions, reporting and upload workflow.

## Module boundary

Keep feature UI, domain logic, data access adapters and tests inside this feature. Reuse `src/shared` contracts for identity, session, uploads, payments, notifications and formatting. Never bypass Supabase Row Level Security or trust client-side role checks for privileged actions.

## Version 1 delivery

- Persistent Shorts, creator attribution, captions and hashtags.
- Public video uploads reuse the existing `strimmer-post-media` bucket (100 MB storage limit); each Short is limited to 60 seconds.
- Likes, comments and saves are stored in Supabase with row-level security.
- New Shorts, reactions and comments are subscribed through Supabase Realtime.
- Creator follows reuse the existing `creator_follows` relationship.
- The feature is available at `/shorts` and uses the existing Strimmer identity/session.

The Strimmer v2.0.0 New Year announcement is displayed once per browser and can be dismissed. It highlights the product upgrades and the planned development break through January 1, 2027, with upgrades resuming January 2, 2027.
