# Application source

Canonical home for Strimmer's modular application.

- `app/`: application shell, routing and navigation.
- `features/`: one independently owned folder per product capability.
- `shared/`: reusable UI, libraries and domain contracts.
- `main.tsx`: future typed application entrypoint; do not activate until the selected frontend build is configured.

The root `index.html` remains the current production entry point while features are migrated. New work should be modular and connected to the running app when the feature is ready.

A feature folder is not considered implemented merely because its directory or README exists. Working UI, data access, security rules, error/loading states and tests are required.
