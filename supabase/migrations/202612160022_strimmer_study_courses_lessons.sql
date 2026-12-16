create table public.study_courses (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 160),
  description text not null default '',
  category text not null default 'General',
  level text not null default 'All levels' check (level in ('Beginner','Intermediate','Advanced','All levels')),
  lesson_count integer not null default 0 check (lesson_count >= 0),
  estimated_minutes integer not null default 0 check (estimated_minutes >= 0),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index study_courses_public_catalog_idx on public.study_courses(status, published_at desc) where status='published';
create index study_courses_creator_idx on public.study_courses(creator_id, updated_at desc);

create table public.study_course_lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.study_courses(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 160),
  summary text not null default '',
  content text not null default '',
  lesson_order integer not null default 1 check (lesson_order > 0),
  is_preview boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint study_course_lessons_course_order_unique unique(course_id, lesson_order)
);
create index study_course_lessons_course_idx on public.study_course_lessons(course_id, lesson_order);

create table public.study_course_enrollments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.study_courses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  constraint study_course_enrollments_unique unique(course_id, user_id)
);
create index study_course_enrollments_user_idx on public.study_course_enrollments(user_id, enrolled_at desc);

create table public.study_course_lesson_progress (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.study_courses(id) on delete cascade,
  lesson_id uuid not null references public.study_course_lessons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  completed_at timestamptz not null default now(),
  constraint study_course_lesson_progress_unique unique(user_id, lesson_id)
);
create index study_course_lesson_progress_user_course_idx on public.study_course_lesson_progress(user_id, course_id);

alter table public.study_courses enable row level security;
alter table public.study_course_lessons enable row level security;
alter table public.study_course_enrollments enable row level security;
alter table public.study_course_lesson_progress enable row level security;

create policy "Published courses and own drafts are visible"
on public.study_courses for select to anon, authenticated
using (status = 'published' or creator_id = (select auth.uid()));
create policy "Creators create their own courses"
on public.study_courses for insert to authenticated
with check (creator_id = (select auth.uid()));
create policy "Creators update their own courses"
on public.study_courses for update to authenticated
using (creator_id = (select auth.uid()))
with check (creator_id = (select auth.uid()));
create policy "Creators delete their own courses"
on public.study_courses for delete to authenticated
using (creator_id = (select auth.uid()));

create policy "Creators and enrolled learners can read course lessons"
on public.study_course_lessons for select to anon, authenticated
using (
  exists (
    select 1 from public.study_courses c
    where c.id = course_id
      and (
        c.creator_id = (select auth.uid())
        or (
          c.status = 'published'
          and (
            is_preview
            or exists (
              select 1 from public.study_course_enrollments e
              where e.course_id = c.id and e.user_id = (select auth.uid())
            )
          )
        )
      )
  )
);
create policy "Course creators add lessons"
on public.study_course_lessons for insert to authenticated
with check (exists (
  select 1 from public.study_courses c
  where c.id = course_id and c.creator_id = (select auth.uid())
));
create policy "Course creators update lessons"
on public.study_course_lessons for update to authenticated
using (exists (
  select 1 from public.study_courses c
  where c.id = course_id and c.creator_id = (select auth.uid())
))
with check (exists (
  select 1 from public.study_courses c
  where c.id = course_id and c.creator_id = (select auth.uid())
));
create policy "Course creators delete lessons"
on public.study_course_lessons for delete to authenticated
using (exists (
  select 1 from public.study_courses c
  where c.id = course_id and c.creator_id = (select auth.uid())
));

create policy "Learners read their own course enrolments"
on public.study_course_enrollments for select to authenticated
using (user_id = (select auth.uid()));
create policy "Learners enrol in published courses"
on public.study_course_enrollments for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.study_courses c
    where c.id = course_id and c.status = 'published'
  )
);

create policy "Learners read their own lesson progress"
on public.study_course_lesson_progress for select to authenticated
using (user_id = (select auth.uid()));
create policy "Enrolled learners complete course lessons"
on public.study_course_lesson_progress for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.study_course_enrollments e
    where e.course_id = study_course_lesson_progress.course_id
      and e.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.study_course_lessons l
    where l.id = study_course_lesson_progress.lesson_id
      and l.course_id = study_course_lesson_progress.course_id
  )
);
create policy "Learners undo their own lesson completion"
on public.study_course_lesson_progress for delete to authenticated
using (user_id = (select auth.uid()));

grant select on public.study_courses, public.study_course_lessons to anon, authenticated;
grant insert, update, delete on public.study_courses, public.study_course_lessons to authenticated;
grant select on public.study_course_enrollments to anon, authenticated;
grant insert on public.study_course_enrollments to authenticated;
grant select, insert, delete on public.study_course_lesson_progress to authenticated;
