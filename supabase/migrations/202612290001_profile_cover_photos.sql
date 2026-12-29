-- Add optional cover artwork to Strimmer member profiles.
alter table public.profiles add column if not exists cover_url text;
