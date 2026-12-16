# Database migrations

Add one ordered, timestamped SQL migration per schema or RLS change. Include constraints, indexes and RLS policies. Do not edit an already-applied migration; add a new migration instead.

The existing `supabase/schema.sql` is a legacy snapshot. Review it and the live database before converting it into a baseline; do not blindly replay it.
