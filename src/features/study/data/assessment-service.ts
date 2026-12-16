import { supabase } from "../../../core/lib/supabase";

export interface AssessmentQuestion {
  id: string;
  prompt: string;
  options: string[];
  question_order: number;
  correct_option_index?: number;
}
export interface CourseAssessment {
  id: string;
  course_id: string;
  title: string;
  pass_percentage: number;
  is_published: boolean;
  questions: AssessmentQuestion[];
}
export interface CourseCertificate {
  certificate_code: string;
  issued_at: string;
  course_id: string;
}
export interface NewAssessment {
  title: string;
  pass_percentage: number;
  questions: Array<{ prompt: string; options: string[]; correct_option_index: number }>;
}

export async function getCourseAssessment(courseId: string, creator = false): Promise<CourseAssessment | null> {
  const { data: quiz, error } = await (supabase as any).from("study_course_quizzes")
    .select("id,course_id,title,pass_percentage,is_published")
    .eq("course_id", courseId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!quiz) return null;
  const { data: rows, error: questionsError } = await (supabase as any).from("study_course_quiz_questions")
    .select("id,prompt,options,question_order").eq("quiz_id", quiz.id).order("question_order");
  if (questionsError) throw new Error(questionsError.message);
  let answerKeys: Array<{ question_id: string; correct_option_index: number }> = [];
  if (creator && rows?.length) {
    const { data, error: keysError } = await (supabase as any).from("study_course_quiz_answer_keys")
      .select("question_id,correct_option_index").in("question_id", rows.map((row: any) => row.id));
    if (keysError) throw new Error(keysError.message);
    answerKeys = data ?? [];
  }
  const keyByQuestion = new Map(answerKeys.map((key) => [key.question_id, key.correct_option_index]));
  return {
    ...quiz,
    questions: (rows ?? []).map((row: any) => ({
      id: row.id,
      prompt: row.prompt,
      options: Array.isArray(row.options) ? row.options as string[] : [],
      question_order: row.question_order,
      ...(creator ? { correct_option_index: keyByQuestion.get(row.id) } : {}),
    })),
  };
}

export async function createCourseAssessment(courseId: string, input: NewAssessment): Promise<void> {
  if (input.questions.length < 1) throw new Error("Add at least one question.");
  const { data: quiz, error } = await (supabase as any).from("study_course_quizzes").upsert({
    course_id: courseId,
    title: input.title.trim() || "Course assessment",
    pass_percentage: input.pass_percentage,
    is_published: false,
    updated_at: new Date().toISOString(),
  }, { onConflict: "course_id" }).select("id").single();
  if (error) throw new Error(error.message);
  const { data: existing, error: existingError } = await (supabase as any).from("study_course_quiz_questions")
    .select("id").eq("quiz_id", quiz.id);
  if (existingError) throw new Error(existingError.message);
  if (existing?.length) {
    const { error: removeError } = await (supabase as any).from("study_course_quiz_questions").delete().eq("quiz_id", quiz.id);
    if (removeError) throw new Error(removeError.message);
  }
  for (const [index, question] of input.questions.entries()) {
    const { data: saved, error: questionError } = await (supabase as any).from("study_course_quiz_questions").insert({
      quiz_id: quiz.id,
      prompt: question.prompt.trim(),
      options: question.options.map((option) => option.trim()),
      question_order: index + 1,
    }).select("id").single();
    if (questionError) throw new Error(questionError.message);
    const { error: keyError } = await (supabase as any).from("study_course_quiz_answer_keys").insert({
      question_id: saved.id,
      correct_option_index: question.correct_option_index,
    });
    if (keyError) throw new Error(keyError.message);
  }
  const { error: publishError } = await (supabase as any).from("study_course_quizzes").update({
    is_published: true,
    updated_at: new Date().toISOString(),
  }).eq("id", quiz.id);
  if (publishError) throw new Error(publishError.message);
}

export async function submitCourseAssessment(quizId: string, answers: Array<{ question_id: string; selected_option_index: number }>) {
  const { data, error } = await (supabase as any).rpc("submit_study_course_quiz", {
    p_quiz_id: quizId,
    p_answers: answers,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("The assessment result could not be returned.");
  return row as { score_percent: number; passed: boolean; certificate_code: string | null };
}

export async function getMyCourseCertificate(courseId: string): Promise<CourseCertificate | null> {
  const { data, error } = await (supabase as any).from("study_course_certificates")
    .select("course_id,certificate_code,issued_at").eq("course_id", courseId).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
