# Strimmer

**Stories. Art. Audio. Music. One creative world.**

Strimmer is a creator-first digital marketplace where people can discover, publish, sell and support ebooks, stories, artwork, audio and music.

## Current build

The Supabase backend has now been provisioned for creator profiles and creations. The `profiles` and `creations` tables use row-level security, and the private `strimmer-creations` Storage bucket restricts uploads to each creator’s own folder. The browser client uses only the public publishable key; never place a service-role key in frontend code.

The first front-end MVP foundation includes:
- Responsive marketplace homepage
- Category filters and live search
- Sample creative listings
- Like and love interactions (demo only)
- Join/login and creator publishing modal previews
- Local draft saving in the current browser
- Mobile and desktop layouts

## Run locally

No build tools are required for this phase. Open `index.html` in a browser, or use a local static server.

## Project structure

```text
Strimmer/
├── index.html
├── assets/
│   ├── css/styles.css
│   └── js/app.js
└── README.md
```

## Development roadmap

1. **Front-end foundation:** marketplace experience, responsive layout and interactive UI.
2. **Accounts and creator profiles:** secure authentication, profiles, follows and creator dashboards.
3. **Publishing and storage:** upload workflows, media processing, metadata and moderation.
4. **Commerce:** pricing, checkout, creator payouts, receipts and transaction history.
5. **Streaming and engagement:** audio playback, access controls, likes, comments, gifts and playlists.
6. **Production readiness:** security, accessibility, testing, analytics, performance and deployment.

## Important

Strimmer now has Supabase email/password authentication, creator file uploads, publishing, a public marketplace feed, HTML/PPTX story viewing, local reading bookmarks, and browser-based playback for published audio and music. Paid checkout, DRM, creator payouts, wallet gifts, persistent likes, and cross-device bookmark sync are **not yet connected**. Demo interactions must not be treated as real purchases or creator payouts.


## Story formats and publishing

Creators can upload HTML/HTM story files and PPT/PPTX presentations in addition to supported ebook, art, audio and music formats. HTML stories open inside an isolated Strimmer reader frame. PPTX files use the browser-based PPTXjs slideshow viewer; legacy PPT files are offered as downloadable/openable files. Signed-in creators can publish creations to the public marketplace or unpublish them from Creator Studio. Creator uploads remain in private storage, and storage access for public visitors is limited to files attached to published creations. The current publishing flow does not yet include paid checkout, DRM, creator payouts, or persistent likes/gifts. HTML story reading now tracks progress and supports saved bookmarks in the current browser; these reader bookmarks and progress are device-local and do not yet sync between devices. Published Audio and Music creations can be played through the persistent Strimmer player with seek, volume, shuffle, repeat and queue controls.


## Audio playback

Published Audio and Music creations with uploaded audio files can be played in the persistent Strimmer player. It includes play/pause, previous/next, seek, volume, shuffle, repeat and a queue. Streaming uses short-lived signed links from private creator storage.

## Account security email alerts

The Supabase Edge Function `strimmer-auth-alerts` sends Strimmer-branded notifications for sign-in attempts and successful sign-ins through Resend. It never sends passwords. To activate delivery, configure the Edge Function secrets `RESEND_API_KEY`, `STRIMMER_ALERT_EMAIL`, and `STRIMMER_FROM_EMAIL` (a sender address on a verified Resend domain). Supabase project URL, publishable key and server secret key are also required; the function accepts the platform-provided `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` as fallbacks. The secret key must remain server-side and must never be placed in frontend files.


## Installable applications

Strimmer is being packaged as dedicated installable applications in addition to the browser experience:

- **Android:** Capacitor packages the existing Strimmer interface and feature modules into an Android application. The GitHub Actions workflow builds a debug APK for testing.
- **Windows:** Tauri packages the same application assets into a Windows desktop installer (NSIS EXE and MSI).
- **Shared services:** Both apps use the existing Supabase project and existing server-side payment, auction and marketplace services. Native packaging does not create a separate account system or duplicate backend.

### Build downloads

Open the repository's Actions tab and select the latest successful runs:
- Build Strimmer Android APK → download the Strimmer-Android-APK artifact.
- Build Strimmer Windows Installer → download the Strimmer-Windows-Installer artifact.

The first Android build is a debug APK for installation/testing, not a Play Store release. Windows installers are unsigned unless a signing certificate is configured. Keep payment secrets and Supabase service-role keys on the server; never add them to the app bundle.
