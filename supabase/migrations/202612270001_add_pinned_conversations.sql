alter table public.strimmer_conversation_preferences add column if not exists is_pinned boolean not null default false;
