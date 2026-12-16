# Auction server operations

Privileged operations belong here as Supabase Edge Functions or other trusted server handlers. Derive bidder identity from the verified auth context; never trust a client-provided bidder ID. Keep service-role secrets server-side only.
