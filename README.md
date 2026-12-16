# Strimmer

**Stories. Art. Sound. One Strimmer.**

Strimmer is a creator-first social and commerce platform for discovering, publishing, sharing and supporting ebooks, stories, digital art, audio, music and creator communities.

## TypeScript rebuild

The active rebuild is on the `typescript-rebuild` branch. The production `main` branch remains separate until the rebuild has passed feature and deployment checks.

### Stack

- React 19 + TypeScript + Vite
- React Router for independent feature routes
- Bootstrap 5 foundation with Strimmer's custom visual system
- Supabase Auth, Postgres, Row Level Security, Realtime and private Storage
- Capacitor for Android and iOS packaging
- Tauri 2 for Windows desktop packaging
- Progressive Web App manifest and offline app-shell caching

### Implemented TypeScript feature areas

- Authentication: sign in, registration, password recovery and session restoration.
- Identity: profiles, account categories, public member discovery and follows.
- Community: public text posts, likes, loves and comments.
- Direct messages: inbox, member search, private one-to-one conversations, message history and text sending. Live account-level send/receive testing is still required.
- Notifications: activity list, read state and notification preferences.
- Creator Studio: creation uploads, publishing workflow and creator analytics surfaces.
- Marketplace: approved public creations, search, purchases and checkout integration.

### Feature areas still being completed

Watch, Study and Auctions have independent route spaces but are not yet complete in the TypeScript rebuild. Group messaging, rich media messages, realtime typing indicators, full moderation tooling and several advanced creator workflows also remain in the migration queue. Existing production features are not assumed to be migrated just because a route or placeholder exists.

## Run locally

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev
```

Run validation:

```bash
npm test
npm run typecheck
npm run build
```

## Native application builds

The same TypeScript app is configured to share its UI and Supabase backend across platforms.

- **Android:** GitHub Actions can generate the Capacitor Android project and produce a debug APK. The APK is for testing and is not a Play Store release.
- **Windows desktop:** Tauri can produce NSIS and MSI installers. They are unsigned unless a signing certificate is configured.
- **iOS:** the manual workflow produces an unsigned iOS Simulator app. A physical-device/App Store release still requires Apple signing credentials, provisioning and release review.
- **PWA:** supported browsers can install Strimmer from the website using the browser's install or Add to Home Screen command. The service worker caches only the app shell and same-origin static assets; Supabase API traffic is not cached.

Open the repository's Actions tab to run the Android, Windows or iOS build workflows and download their artifacts.

## Security

The browser uses only the Supabase publishable key. Never place service-role keys, Paystack secret keys or other server secrets in frontend code. Private creator files and message attachments must remain behind Storage policies and short-lived signed URLs. Supabase Row Level Security is the authorization boundary for user-owned data.

## Production migration policy

The existing live Strimmer site remains on its current production build until the TypeScript rebuild has complete feature parity for the required launch scope, verified database compatibility, passing tests, working native builds and a successful production smoke test. A green TypeScript compile alone is not permission to replace production.

## Cloudflare rebuild preview

The `typescript-rebuild` branch has an isolated Workers Static Assets deployment target named `strimmer-rebuild-preview`. A successful TypeScript validation workflow triggers the preview deployment workflow. It does not change the existing `strimmer` production Worker or its custom domain. The preview requires the repository Actions secret `CLOUDFLARE_API_TOKEN` with permission to deploy Workers in the configured Cloudflare account.
