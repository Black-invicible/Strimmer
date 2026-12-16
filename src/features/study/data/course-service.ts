import { supabase } from "../../../core/lib/supabase";

export interface StudyCourse {
  id: string;
  creator_id: string;
  title: string;
  description: string;
  category: string;
  level: "Beginner" | "Intermediate" | "Advanced" | "All levels";
  estimated_minutes: number;
  status: "draft" | "published" | "archived";
  published_at: string | null;
  created_at: string;
  creator: { display_name: string; username: string | null };
  enrolled: boolean;
  completed_lessons: number;
  total_lessons: number;
}

export interface StudyCourseLesson {
  id: string;
  course_id: string;
  title: string;
  summary: string;
  content: string;
  lesson_order: number;
  is_preview: boolean;
  completed: boolean;
}

export interface NewStudyCourse {
  title: string;
  description: string;
  category: string;
  level: StudyCourse["level"];
  estimated_minutes: number;
  lessons: Array<{ title: string; summary: string; content: string; is_preview: boolean }>;
}

export async function getStudyCourses(userId?: string): Promise<StudyCourse[]> {
  let query = supabase.from("study_courses").select("id,creator_id,title,description,category,level,estimated_minutes,status,published_at,created_at");
  query = userId
    ? query.or(`status.eq.published,creator_id.eq.${userId}`)
    : query.eq("status", "published");
  const { data: courses, error } = await query.order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  if (!courses?.length) return [];

  const courseIds = courses.map((course) => course.id);
  const creatorIds = [...new Set(courses.map((course) => course.creator_id))];
  const [{ data: profiles, error: profilesError }, { data: lessons, error: lessonsError }] = await Promise.all([
    supabase.from("profiles").select("id,display_name,username").in("id", creatorIds),
    supabase.from("study_course_lessons").select("id,course_id").in("course_id", courseIds),
  ]);
  if (profilesError) throw new Error(profilesError.message);
  if (lessonsError) throw new Error(lessonsError.message);

  let enrollments: Array<{ course_id: string }> = [];
  let completed: Array<{ course_id: string }> = [];
  if (userId) {
    const [{ data: enrolledRows, error: enrollError }, { data: completedRows, error: completedError }] = await Promise.all([
      supabase.from("study_course_enrollments").select("course_id").eq("user_id", userId).in("course_id", courseIds),
      supabase.from("study_course_lesson_progress").select("course_id").eq("user_id", userId).in("course_id", courseIds),
    ]);
    if (enrollError) throw new Error(enrollError.message);
    if (completedError) throw new Error(completedError.message);
    enrollments = enrolledRows ?? [];
    completed = completedRows ?? [];
  }
  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  const lessonCounts = new Map<string, number>();
  const completedCounts = new Map<string, number>();
  for (const lesson of lessons ?? []) lessonCounts.set(lesson.course_id, (lessonCounts.get(lesson.course_id) ?? 0) + 1);
  for (const item of completed) completedCounts.set(item.course_id, (completedCounts.get(item.course_id) ?? 0) + 1);
  const enrolledIds = new Set(enrollments.map((item) => item.course_id));
  return courses.map((course) => {
    const creator = profileById.get(course.creator_id);
    return {
      ...course,
      level: course.level as StudyCourse["level"],
      status: course.status as StudyCourse["status"],
      creator: { display_name: creator?.display_name ?? "Strimmer creator", username: creator?.username ?? null },
      enrolled: enrolledIds.has(course.id),
      completed_lessons: completedCounts.get(course.id) ?? 0,
      total_lessons: lessonCounts.get(course.id) ?? 0,
    };
  });
}

export async function createAndPublishStudyCourse(userId: string, input: NewStudyCourse): Promise<string> {
  if (input.lessons.length === 0) throw new Error("Add at least one lesson before publishing.");
  const now = new Date().toISOString();
  const { data: course, error: courseError } = await supabase.from("study_courses").insert({
    creator_id: userId,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category.trim() || "General",
    level: input.level,
    estimated_minutes: input.estimated_minutes,
    status: "draft",
    updated_at: now,
  }).select("id").single();
  if (courseError) throw new Error(courseError.message);

  const { error: lessonError } = await supabase.from("study_course_lessons").insert(
    input.lessons.map((lesson, index) => ({
      course_id: course.id,
      title: lesson.title.trim(),
      summary: lesson.summary.trim(),
      content: lesson.content.trim(),
      lesson_order: index + 1,
      is_preview: lesson.is_preview,
      updated_at: now,
    })),
  );
  if (lessonError) throw new Error("Course draft was created, but lessons could not be saved: " + lessonError.message);

  const { error: publishError } = await supabase.from("study_courses").update({
    status: "published",
    published_at: now,
    updated_at: now,
  }).eq("id", course.id).eq("creator_id", userId);
  if (publishError) throw new Error("Course lessons were saved, but publishing failed: " + publishError.message);
  return course.id;
}

export async function enrolInStudyCourse(userId: string, courseId: string): Promise<void> {
  const { error } = await supabase.from("study_course_enrollments").insert({ user_id: userId, course_id: courseId });
  if (error && error.code !== "23505") throw new Error(error.message);
}

export async function getStudyCourseLessons(courseId: string, userId?: string): Promise<StudyCourseLesson[]> {
  const { data: lessons, error } = await supabase.from("study_course_lessons")
    .select("id,course_id,title,summary,content,lesson_order,is_preview")
    .eq("course_id", courseId)
    .order("lesson_order", { ascending: true });
  if (error) throw new Error(error.message);
  if (!lessons?.length || !userId) return (lessons ?? []).map((lesson) => ({ ...lesson, completed: false }));
  const { data: completed, error: progressError } = await supabase.from("study_course_lesson_progress")
    .select("lesson_id").eq("user_id", userId).eq("course_id", courseId);
  if (progressError) throw new Error(progressError.message);
  const completedIds = new Set((completed ?? []).map((item) => item.lesson_id));
  return lessons.map((lesson) => ({ ...lesson, completed: completedIds.has(lesson.id) }));
}

export async function completeStudyCourseLesson(userId: string, courseId: string, lessonId: string): Promise<void> {
  const { error } = await supabase.from("study_course_lesson_progress").insert({
    user_id: userId,
    course_id: courseId,
    lesson_id: lessonId,
  });
  if (error && error.code !== "23505") throw new Error(error.message);
}

export async function uncompleteStudyCourseLesson(userId: string, lessonId: string): Promise<void> {
  const { error } = await supabase.from("study_course_lesson_progress")
    .delete().eq("user_id", userId).eq("lesson_id", lessonId);
  if (error) throw new Error(error.message);
}
