-- Text-only statuses do not need a media object.
alter table public.strimmer_statuses alter column media_path drop not null;
alter table public.strimmer_statuses drop constraint if exists strimmer_statuses_media_type_check;
alter table public.strimmer_statuses add constraint strimmer_statuses_media_type_check
  check (media_type in ('image','video','text'));
alter table public.strimmer_statuses drop constraint if exists strimmer_statuses_expiry_check;
alter table public.strimmer_statuses add constraint strimmer_statuses_expiry_check
  check (expires_at > created_at and expires_at <= created_at + interval '24 hours 1 minute');
