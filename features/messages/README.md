# Legacy Messages starter files

The original `messages.html`, `messages.js`, and `messages.css` files are retained for reference only. They are not mounted by the production app and must not be loaded as a second Messages screen.

The active Messages screen remains in `index.html` with event orchestration in `assets/js/social.js`. Its live stylesheet and extracted presentation/data services are being migrated to `src/features/messaging/`.

Do not delete this compatibility folder until the full active UI migration is complete and tested.
