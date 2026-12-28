-- Image-enabled announcements and dismissible promotional popups.
alter table public.strimmer_platform_announcements
  add column if not exists image_path text,
  add column if not exists display_mode text not null default 'popup';
alter table public.strimmer_platform_announcements
  drop constraint if exists strimmer_platform_announcements_category_check;
alter table public.strimmer_platform_announcements
  add constraint strimmer_platform_announcements_category_check
  check (category in ('announcement','feature','event','maintenance','important','advertisement'));
alter table public.strimmer_platform_announcements
  drop constraint if exists strimmer_platform_announcements_display_mode_check;
alter table public.strimmer_platform_announcements
  add constraint strimmer_platform_announcements_display_mode_check
  check (display_mode in ('popup','banner'));
