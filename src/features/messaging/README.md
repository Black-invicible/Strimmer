# Messaging feature

The messaging feature owns the direct-message data and private-media operations used by Strimmer's existing Messages interface.

## Structure

- `data/messaging-service.js` — conversations, inbox, message history, idempotent sending, receipts, reactions, saved messages, edits, deletion and pinning.
- `data/messaging-media-service.js` — private attachment and voice-note uploads, signed media URLs and cleanup.
- `ui/message-media-renderer.js` — presentation of private image, video and document attachments.
- `ui/message-voice-renderer.js` — voice-note player markup, playback, seeking and duration formatting.
- `ui/message-list-renderer.js` — asynchronous message timeline rendering, including replies, reactions, saved state, receipts and message actions.
- `ui/conversation-list-renderer.js` — inbox conversation rows, previews, unread indicators and member profile links.
- `ui/message-actions-controller.js` — message action menus, reply, reaction gestures, forwarding, editing, deletion, pinning and saved/hidden message controls.
- `tests/message-list-renderer.test.mjs` — isolated renderer and duration tests.
- `styles/messages-app.css` — active, production Messages interface styling.
- `index.js` — public feature exports.
- `ui/`, `domain/`, `assets/`, `tests/` — expand as the remaining interface and domain logic are migrated.

## Integration status

The active Messages markup and event orchestration still live in `index.html` and `assets/js/social.js`. The active stylesheet and private-attachment renderer are now owned by this feature. The app imports the feature's data and UI services while preserving the existing chat interface, offline outbox, realtime updates, typing indicators, replies, forwarding, voice notes and attachments.

The older `features/messages/messages.html` and `messages.js` files are an unused starter implementation; do not load them as a second Messages screen.

The services use existing Supabase tables and private buckets:
- `direct_conversations`
- `direct_messages`
- `direct_message_reactions`
- `direct_message_stars`
- `strimmer-chat-media`
- `strimmer-voice-notes`

Database row-level security remains the authorization boundary. Never add service-role keys to browser code. Keep attachment buckets private and generate short-lived signed URLs for display.

## Development

The public API is exported from `index.js`. Run `npm run check:js` to syntax-check legacy browser scripts and modular JavaScript under `src/`. Run `npm run test:messaging` for messaging renderer tests.
