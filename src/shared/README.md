# Shared application code

Reusable code only. Keep feature-specific business rules inside their feature folder.

- `ui/`: buttons, cards, badges, dialogs, inputs, toast and other reusable components.
- `lib/`: Supabase client/session access, currency, date, validation and formatting helpers.
- `types/`: shared content, account, identity, payment and API types.

All modules should use one shared Supabase client and shared formatting rules.
