-- Strimmer Admin growth analytics and campaign management.
-- Campaign records are service-role only; campaign traffic is counted from privacy-limited page_view events.
create table if not exists public.strimmer_admin_campaigns (
  id uuid primary key default gen_random_uuid(),
  campaign_code text not null unique check (campaign_code ~ '^[a-z0-9][a-z0-9-]{2,59}$'),
  title text not null check (char_length(trim(title)) between 2 and 120),
  destination_path text not null default '/',
  source text not null default 'strimmer',
  medium text not null default 'social',
  description text not null default '',
  active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint strimmer_campaign_destination_path_check check (destination_path like '/%' and destination_path not like '//%')
);
create index if not exists strimmer_admin_campaigns_active_idx on public.strimmer_admin_campaigns(active, created_at desc);
alter table public.strimmer_admin_campaigns enable row level security;
revoke all on public.strimmer_admin_campaigns from anon, authenticated;
grant all on public.strimmer_admin_campaigns to service_role;
