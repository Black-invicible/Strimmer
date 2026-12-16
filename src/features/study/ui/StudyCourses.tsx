import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { StudyCourseAssessment } from "./StudyCourseAssessment";
import {
  completeStudyCourseLesson,
  createAndPublishStudyCourse,
  enrolInStudyCourse,
  getStudyCourseLessons,
  getStudyCourses,
  type NewStudyCourse,
  type StudyCourse,
  type StudyCourseLesson,
} from "../data/course-service";

interface StudyCoursesProps {
  user: User | null;
  onSignIn: () => void;
}

interface LessonDraft {
  title: string;
  summary: string;
  content: string;
  is_preview: boolean;
}

const EMPTY_LESSON: LessonDraft = { title: "", summary: "", content: "", is_preview: false };

export function StudyCourses({ user, onSignIn }: StudyCoursesProps) {
  const [courses, setCourses] = useState<StudyCourse[]>([]);
  const [selected, setSelected] = useState<StudyCourse | null>(null);
  const [lessons, setLessons] = useState<StudyCourseLesson[]>([]);
  const [activeLessonId, setActiveLessonId] = useState("");
  const [showBuilder, setShowBuilder] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("General");
  const [level, setLevel] = useState<NewStudyCourse["level"]>("All levels");
  const [estimatedMinutes, setEstimatedMinutes] = useState("30");
  const [draftLessons, setDraftLessons] = useState<LessonDraft[]>([{ ...EMPTY_LESSON, is_preview: true }]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setCourses(await getStudyCourses(user?.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Courses could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { void refresh(); }, [refresh]);

  const activeLessonIndex = useMemo(() => lessons.findIndex((lesson) => lesson.id === activeLessonId), [lessons, activeLessonId]);
  const activeLesson = activeLessonIndex >= 0 ? lessons[activeLessonIndex] : null;

  async function openCourse(course: StudyCourse) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const courseLessons = await getStudyCourseLessons(course.id, user?.id);
      setSelected(course);
      setLessons(courseLessons);
      setActiveLessonId(courseLessons[0]?.id ?? "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Course lessons could not be loaded.");
    } finally {
      setBusy(false);
    }
  }

  async function enrol() {
    if (!user) { onSignIn(); return; }
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await enrolInStudyCourse(user.id, selected.id);
      await refresh();
      const updated = { ...selected, enrolled: true };
      setSelected(updated);
      setLessons(await getStudyCourseLessons(selected.id, user.id));
      setNotice("You're enrolled. All course lessons are now available.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "You could not be enrolled.");
    } finally {
      setBusy(false);
    }
  }

  async function markLessonComplete(lesson: StudyCourseLesson) {
    if (!user) { onSignIn(); return; }
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await completeStudyCourseLesson(user.id, selected.id, lesson.id);
      setLessons((current) => current.map((item) => item.id === lesson.id ? { ...item, completed: true } : item));
      const nextCompleted = Math.min(selected.total_lessons, selected.completed_lessons + (lesson.completed ? 0 : 1));
      setCourses((current) => current.map((item) => item.id === selected.id ? { ...item, completed_lessons: nextCompleted } : item));
      setSelected((current) => current?.id === selected.id ? { ...current, completed_lessons: nextCompleted } : current);
      setNotice("Lesson completed. Keep going!");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Lesson progress could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  function updateLesson(index: number, patch: Partial<LessonDraft>) {
    setDraftLessons((current) => current.map((lesson, lessonIndex) => lessonIndex === index ? { ...lesson, ...patch } : lesson));
  }

  async function publishCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) { onSignIn(); return; }
    if (draftLessons.some((lesson) => !lesson.title.trim() || !lesson.content.trim())) {
      setError("Every lesson needs a title and lesson content.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const courseInput: NewStudyCourse = {
        title, description, category, level,
        estimated_minutes: Math.max(0, Number(estimatedMinutes) || 0),
        lessons: draftLessons,
      };
      const courseId = await createAndPublishStudyCourse(user.id, courseInput);
      setTitle(""); setDescription(""); setCategory("General"); setLevel("All levels");
      setEstimatedMinutes("30"); setDraftLessons([{ ...EMPTY_LESSON, is_preview: true }]);
      setShowBuilder(false);
      setNotice("Your course is published in Strimmer Study.");
      await refresh();
      const created = (await getStudyCourses(user.id)).find((course) => course.id === courseId);
      if (created) await openCourse(created);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your course could not be published.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="study-courses-section">
    <div className="study-heading">
      <div><p className="eyebrow">STRUCTURED LEARNING</p><h2>Courses & lessons.</h2><p>Learn through creator-led courses with an outline and saved lesson progress.</p></div>
      {user && <button className="button button-gold" type="button" onClick={() => { setShowBuilder((value) => !value); setSelected(null); }}>{showBuilder ? "Close course builder" : "Create a course +"}</button>}
    </div>

    {error && <p className="global-error" role="alert">{error}</p>}
    {notice && <p className="social-notice" role="status">{notice}</p>}

    {showBuilder && <form className="study-course-builder" onSubmit={(event) => void publishCourse(event)}>
      <div className="study-builder-heading"><div><p className="eyebrow">CREATOR STUDIO · STUDY</p><h3>Build a new course</h3><p>Courses are free in this first release. Paid course checkout will be added separately.</p></div><span>{draftLessons.length} {draftLessons.length === 1 ? "lesson" : "lessons"}</span></div>
      <div className="study-builder-fields">
        <label>Course title<input required minLength={3} maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Learn Graphic Design from Zero" /></label>
        <label>Category<input value={category} onChange={(event) => setCategory(event.target.value)} maxLength={60} placeholder="Design, Writing, Programming…" /></label>
        <label className="study-builder-wide">Course description<textarea required maxLength={3000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What will learners understand or be able to do after this course?" /></label>
        <label>Difficulty<select value={level} onChange={(event) => setLevel(event.target.value as NewStudyCourse["level"])}><option>All levels</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
        <label>Estimated minutes<input type="number" min="0" max="100000" value={estimatedMinutes} onChange={(event) => setEstimatedMinutes(event.target.value)} /></label>
      </div>
      <div className="study-builder-lessons">
        <div className="study-builder-lessons-heading"><h4>Course lessons</h4><button className="text-button" type="button" onClick={() => setDraftLessons((current) => [...current, { ...EMPTY_LESSON }])}>+ Add lesson</button></div>
        {draftLessons.map((lesson, index) => <article className="study-builder-lesson" key={index}>
          <div className="study-builder-lesson-top"><strong>Lesson {index + 1}</strong>{draftLessons.length > 1 && <button className="study-remove-lesson" type="button" onClick={() => setDraftLessons((current) => current.filter((_, lessonIndex) => lessonIndex !== index))}>Remove</button>}</div>
          <label>Lesson title<input required value={lesson.title} onChange={(event) => updateLesson(index, { title: event.target.value })} placeholder="Name this lesson" /></label>
          <label>Short summary<input value={lesson.summary} onChange={(event) => updateLesson(index, { summary: event.target.value })} placeholder="What does this lesson cover?" /></label>
          <label>Lesson content<textarea required rows={5} value={lesson.content} onChange={(event) => updateLesson(index, { content: event.target.value })} placeholder="Write the lesson content here. Keep it clear and structured." /></label>
          <label className="study-preview-toggle"><input type="checkbox" checked={lesson.is_preview} onChange={(event) => updateLesson(index, { is_preview: event.target.checked })} /> Allow this lesson to be previewed before enrolment</label>
        </article>)}
      </div>
      <div className="study-builder-actions"><span>Publishing makes this course visible in the Study catalogue.</span><button className="button button-gold" type="submit" disabled={busy}>{busy ? "Publishing…" : "Publish free course"}</button></div>
    </form>}

    {selected ? <section className="study-course-detail">
      <div className="study-course-detail-top"><button className="text-button" type="button" onClick={() => { setSelected(null); setLessons([]); setActiveLessonId(""); }}>← All courses</button><span className="study-course-level">{selected.level}</span></div>
      <p className="eyebrow">{selected.category} · {selected.status === "draft" ? "YOUR DRAFT" : "STRIMMER COURSE"}</p>
      <h3>{selected.title}</h3><p className="study-course-description">{selected.description}</p>
      <div className="study-course-meta"><span>{selected.total_lessons} lessons</span><span>{selected.estimated_minutes} estimated minutes</span><span>By {selected.creator.display_name}</span></div>
      {selected.creator_id !== user?.id && !selected.enrolled && <div className="study-enrol-panel"><div><strong>Start learning this course</strong><p>Enrol for free to unlock every lesson and save your progress.</p></div><button className="button button-gold" type="button" disabled={busy} onClick={() => void enrol()}>{busy ? "Please wait…" : user ? "Enrol for free" : "Sign in to enrol"}</button></div>}
      {selected.enrolled && <div className="study-course-progress"><span>Course progress</span><strong>{selected.completed_lessons} / {selected.total_lessons} lessons completed</strong><div><i style={{ width: selected.total_lessons ? selected.completed_lessons / selected.total_lessons * 100 + "%" : "0%" }} /></div></div>}
      <div className="study-course-layout">
        <aside className="study-lesson-outline"><h4>Course outline</h4>{lessons.length === 0 ? <p className="identity-muted">{selected.enrolled ? "No lessons have been added yet." : "Enrol to unlock the full course outline. Preview lessons are listed here when available."}</p> : lessons.map((lesson) => <button className={activeLessonId === lesson.id ? "study-lesson-link is-active" : "study-lesson-link"} key={lesson.id} type="button" onClick={() => setActiveLessonId(lesson.id)}><span>{lesson.completed ? "✓" : String(lesson.lesson_order).padStart(2, "0")}</span><span>{lesson.title}{lesson.is_preview && !selected.enrolled ? <small>Preview</small> : null}</span></button>)}</aside>
        <article className="study-lesson-reader">{activeLesson ? <><div className="study-course-lesson-nav"><button className="button button-outline" type="button" disabled={activeLessonIndex <= 0} onClick={() => setActiveLessonId(lessons[Math.max(0, activeLessonIndex - 1)].id)}>← Previous lesson</button><span>Lesson {activeLessonIndex + 1} of {lessons.length}</span><button className="button button-outline" type="button" disabled={activeLessonIndex >= lessons.length - 1} onClick={() => setActiveLessonId(lessons[Math.min(lessons.length - 1, activeLessonIndex + 1)].id)}>Next lesson →</button></div><p className="eyebrow">LESSON {activeLesson.lesson_order}</p><h4>{activeLesson.title}</h4>{activeLesson.summary && <p className="study-lesson-summary">{activeLesson.summary}</p>}<div className="study-lesson-content">{activeLesson.content}</div>{selected.enrolled && <div className="study-course-lesson-actions"><button className={activeLesson.completed ? "button button-outline" : "button button-gold"} type="button" disabled={busy} onClick={() => void markLessonComplete(activeLesson)}>{activeLesson.completed ? "✓ Completed" : "Mark lesson complete"}</button>{activeLessonIndex < lessons.length - 1 && <button className="button button-outline" type="button" onClick={() => setActiveLessonId(lessons[activeLessonIndex + 1].id)}>Continue to next lesson →</button>}</div>}</> : <div className="study-lesson-empty"><h4>Course lessons</h4><p>Choose an available lesson from the course outline.</p></div>}</article>
      </div>
      {user && <StudyCourseAssessment courseId={selected.id} user={user} isCreator={selected.creator_id === user.id} enrolled={Boolean(selected.enrolled)} completedLessons={selected.completed_lessons} totalLessons={selected.total_lessons} />}
    </section> : <>{loading ? <p className="identity-muted">Loading courses…</p> : courses.length === 0 ? <div className="study-empty"><span>▤</span><h3>No courses published yet.</h3><p>Creator-led courses will appear here. You can be among the first to publish one.</p>{!user && <button className="button button-outline" type="button" onClick={onSignIn}>Sign in to create a course</button>}</div> : <div className="study-course-grid">{courses.map((course) => <article className="study-course-card" key={course.id}>
      <div className="study-course-card-top"><span>{course.category}</span><small>{course.level}</small></div>
      <h3>{course.title}</h3><p>{course.description || "A course from the Strimmer creator community."}</p>
      <div className="study-course-card-meta"><span>{course.total_lessons} lessons</span><span>{course.estimated_minutes} min</span><span>By {course.creator.display_name}</span></div>
      {course.enrolled && <div className="study-course-mini-progress"><span>{course.completed_lessons}/{course.total_lessons} completed</span><div><i style={{ width: course.total_lessons ? course.completed_lessons / course.total_lessons * 100 + "%" : "0%" }} /></div></div>}
      {course.status === "draft" && <span className="study-draft-label">Your draft</span>}
      <button className="button button-outline" type="button" disabled={busy} onClick={() => void openCourse(course)}>{course.enrolled ? "Continue course" : course.creator_id === user?.id ? "Manage course" : "View course"} ↗</button>
    </article>)}</div>}</>}
  </section>;
}
