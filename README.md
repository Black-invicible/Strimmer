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

This is currently a front-end prototype. Authentication and creator file uploads are being wired into the Supabase project. Payments, streaming delivery, gifting transactions and creator payouts are **not yet connected**. Demo interactions must not be treated as real purchases or creator payouts.


## Story formats and publishing

Creators can upload HTML/HTM story files and PPT/PPTX presentations in addition to supported ebook, art, audio and music formats. HTML stories open inside an isolated Strimmer reader frame. PPTX files use the browser-based PPTXjs slideshow viewer; legacy PPT files are offered as downloadable/openable files. Signed-in creators can publish creations to the public marketplace or unpublish them from Creator Studio. Creator uploads remain in private storage, and storage access for public visitors is limited to files attached to published creations. The current publishing flow does not yet include paid checkout, DRM, creator payouts, or persistent likes/gifts. HTML story reading now tracks progress and supports saved bookmarks in the current browser; these reader bookmarks and progress are device-local and do not yet sync between devices. Published Audio and Music creations can be played through the persistent Strimmer player with seek, volume, shuffle, repeat and queue controls.
