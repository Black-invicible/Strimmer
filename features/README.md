# Strimmer feature modules

Strimmer is being migrated to a feature-first structure. The live application remains on the existing entry point while features are moved one at a time and tested.

## Where to edit

Every feature will ultimately live in its own folder:

```
features/
  home/
    home.html
    home.css
    home.js
  messages/
    messages.html
    messages.css
    messages.js
  marketplace/
    marketplace.html
    marketplace.css
    marketplace.js
  groups/
    groups.html
    groups.css
    groups.js
  ...
shared/
  auth/
  navigation/
  notifications/
  supabase/
```

The full ownership map is in `features/manifest.json`. It shows which existing files currently power each feature. A feature marked `legacy-active` is still running from the current `index.html` and `assets/` files; its new folder must not be treated as the live source until its migration is complete.

## Safe editing rules

1. Edit only the feature folder for a feature-specific change.
2. Do not change shared authentication, navigation, database access or notification code unless the task actually requires it.
3. Prefix feature styles with a root class such as `.strimmer-messages`. Avoid global selectors.
4. Feature JavaScript must initialise only after its HTML is mounted, and should export `init(root, services)`.
5. Keep IDs and data attributes stable until the related JavaScript has been migrated.
6. Do not delete old files until the new module has passed syntax, interaction and mobile checks.
7. Never put Supabase service-role keys, Paystack secret keys, or other private credentials in frontend files.

## Migration order

1. Shared app shell and navigation
2. Messages
3. Marketplace and Creator Studio
4. Groups and community
5. Profile and settings
6. Watch/player
7. Discover and Study
8. Art auctions and admin tools

## Current state

This commit establishes the module ownership map and safe migration rules. The existing app is intentionally left running from its current files. The migration is incremental so a half-moved feature cannot take the whole website offline.
