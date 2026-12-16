# Messaging feature

The messaging feature owns the direct-message data and private-media operations used by Strimmer's existing Messages interface.

## Structure

- `data/messaging-service.js` — conversations, inbox, message history, idempotent sending, receipts, reactions, saved messages, edits, deletion and pinning.
- `data/messaging-media-service.js` — private attachment and voice-note uploads, signed media URLs and cleanup.
- `styles/messages-app.css` — active, production Messages interface styling.
- `index.js` — public data-service exports.
- `ui/`, `domain/`, `assets/`, `tests/` — add as the remaining presentation and domain logic are migrated.

## Integration status

The active Messages markup and event orchestration still live in `index.html` and `assets/js/social.js`. The live stylesheet is now loaded from this feature folder. The older `features/messages/messages.html` and `messages.js` files are an unused starter implementation; do not load them as a second Messages screen.

The active app imports the feature's data services and preserves the existing chat UI, offline outbox, realtime updates, typing indicators, reply/forward actions and voice/media controls while migration continues.

The services use existing Supabase tables and private buckets:
- `direct_conversations`
- `direct_messages`
- `direct_message_reactions`
- `direct_message_stars`
- `strimmer-chat-media`
- `strimmer-voice-notes`

Database row-level security remains the authorization boundary. Never add service-role keys to browser code. Keep attachment buckets private and generate short-lived signed URLs for display.

## Development

The public data API is exported from `index.js`. Run `npm run check:js` to syntax-check legacy browser scripts and modular JavaScript under `src/`.
