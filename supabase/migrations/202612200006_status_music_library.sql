-- Allow Status updates to reference a free, approved Strimmer Music Library creation.
alter table public.strimmer_statuses
  add column if not exists audio_creation_id uuid;

alter table public.strimmer_statuses
  drop constraint if exists strimmer_statuses_audio_segment_check;

alter table public.strimmer_statuses
  add constraint strimmer_statuses_audio_segment_check check (
    (
      audio_path is null and audio_creation_id is null
      and audio_start_seconds is null and audio_end_seconds is null
    )
    or
    (
      num_nonnulls(audio_path, audio_creation_id) = 1
      and audio_start_seconds is not null and audio_end_seconds is not null
      and audio_start_seconds >= 0 and audio_end_seconds > audio_start_seconds
      and audio_end_seconds - audio_start_seconds <= 30
    )
  );

create index if not exists strimmer_statuses_audio_creation_idx
  on public.strimmer_statuses(audio_creation_id)
  where audio_creation_id is not null;
