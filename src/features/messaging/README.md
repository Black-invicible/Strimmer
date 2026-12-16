# Messaging feature

The messaging feature owns the direct-message data and private-media operations used by Strimmer's existing Messages interface.

## Structure

- `data/messaging-service.js` — conversations, inbox, message history, idempotent sending, receipts, reactions, saved messages, edits, deletion and pinning.
- `data/messaging-media-service.js` — private attachment and voice-note uploads, signed media URLs and cleanup.
- `ui/`, `domain/`, `styles/`, `assets/`, `tests/` — add when those parts are migrated from the legacy app.

## Integration

The active Messages interface currently remains in `assets/js/social.js`. It imports the feature's data services and preserves existing chat UI, offline outbox, realtime updates, typing indicators, reply/forward actions and voice/media controls while migration continues.

The services use the existing Supabase tables and private buckets:
- `direct_conversations`
- `direct_messages`
- `direct_message_reactions`
- `direct_message_stars`
- `strimmer-chat-media`
- `strimmer-voice-notes`

Database row-level security remains the authorization boundary. Do not add service-role keys to browser code. Keep attachment buckets private and generate short-lived signed URLs for display.

## Development

The public data API is exported from `index.js`. Run `npm run check:js` to syntax-check both legacy browser scripts and modular JavaScript under `src/`.
