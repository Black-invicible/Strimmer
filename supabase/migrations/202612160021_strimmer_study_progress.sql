-- Strimmer Study: private learner progress for approved learning resources.
create table if not exists public.study_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  creation_id uuid not null references public.creations(id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress','completed')),
  progress_percent integer not null default 0 check (progress_percent between 0 and 100),
  last_opened_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint study_progress_user_creation_unique unique (user_id, creation_id),
  constraint study_progress_completion_consistency check (
    (status = 'completed' and progress_percent = 100 and completed_at is not null)
    or status = 'in_progress'
  )
);

create index if not exists study_progress_user_updated_idx
  on public.study_progress (user_id, updated_at desc);

alter table public.study_progress enable row level security;

drop policy if exists "Learners can read their own study progress" on public.study_progress;
create policy "Learners can read their own study progress"
  on public.study_progress for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Learners can create their own study progress" on public.study_progress;
create policy "Learners can create their own study progress"
  on public.study_progress for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Learners can update their own study progress" on public.study_progress;
create policy "Learners can update their own study progress"
  on public.study_progress for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.study_progress to authenticated;
