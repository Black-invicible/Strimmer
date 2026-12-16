# App shell

Owns application startup, routing, global providers, layout, navigation, theme and error boundaries. Feature modules must not create their own competing app shell or Supabase session provider.

Migration source today: root `index.html`, `assets/js/app.js`, `assets/js/native-shell.js`, `assets/js/device-layout.js` and global CSS. Migrate responsibilities here incrementally; do not move these files until parity is verified.
