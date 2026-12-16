import type { StudyCourse } from "../data/course-service";

export function getCourseCompletionPercent(course: Pick<StudyCourse, "completed_lessons" | "total_lessons">): number {
  if (course.total_lessons <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round(course.completed_lessons / course.total_lessons * 100)));
}

export function getCourseCompletionLabel(course: Pick<StudyCourse, "completed_lessons" | "total_lessons">): string {
  return `${Math.min(course.completed_lessons, course.total_lessons)} / ${course.total_lessons} lessons completed`;
}
