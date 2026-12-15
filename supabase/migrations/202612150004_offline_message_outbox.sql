alter table public.direct_messages add column if not exists client_message_id uuid;
alter table public.strimmer_group_messages add column if not exists client_message_id uuid;
create unique index if not exists direct_messages_client_message_id_uidx on public.direct_messages(client_message_id) where client_message_id is not null;
create unique index if not exists strimmer_group_messages_client_message_id_uidx on public.strimmer_group_messages(client_message_id) where client_message_id is not null;
comment on column public.direct_messages.client_message_id is 'Client-generated idempotency key used by the offline message outbox.';
comment on column public.strimmer_group_messages.client_message_id is 'Client-generated idempotency key used by the offline message outbox.';
