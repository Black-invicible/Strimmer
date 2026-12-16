import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import {
  createCourseAssessment,
  getCourseAssessment,
  getMyCourseCertificate,
  submitCourseAssessment,
  type CourseAssessment,
  type CourseCertificate,
} from "../data/assessment-service";

type DraftQuestion = { prompt: string; options: string[]; correct_option_index: number };
const emptyQuestion = (): DraftQuestion => ({ prompt: "", options: ["", "", "", ""], correct_option_index: 0 });

export function StudyCourseAssessment({ courseId, user, isCreator, enrolled, completedLessons, totalLessons }: {
  courseId: string;
  user: User | null;
  isCreator: boolean;
  enrolled: boolean;
  completedLessons: number;
  totalLessons: number;
}) {
  const [assessment, setAssessment] = useState<CourseAssessment | null>(null);
  const [certificate, setCertificate] = useState<CourseCertificate | null>(null);
  const [builder, setBuilder] = useState(false);
  const [title, setTitle] = useState("Course final assessment");
  const [passPercentage, setPassPercentage] = useState(70);
  const [draftQuestions, setDraftQuestions] = useState<DraftQuestion[]>([emptyQuestion()]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<{ score_percent: number; passed: boolean; certificate_code: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [quiz, award] = await Promise.all([
        getCourseAssessment(courseId, isCreator),
        user ? getMyCourseCertificate(courseId) : Promise.resolve(null),
      ]);
      setAssessment(quiz);
      setCertificate(award);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The course assessment could not be loaded.");
    } finally { setLoading(false); }
  }, [courseId, isCreator, user]);

  useEffect(() => { void refresh(); }, [refresh]);

  function updateQuestion(index: number, patch: Partial<DraftQuestion>) {
    setDraftQuestions((current) => current.map((question, i) => i === index ? { ...question, ...patch } : question));
  }
  function updateOption(questionIndex: number, optionIndex: number, value: string) {
    setDraftQuestions((current) => current.map((question, i) => i === questionIndex
      ? { ...question, options: question.options.map((option, j) => j === optionIndex ? value : option) }
      : question));
  }

  async function publishAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !isCreator) return;
    if (draftQuestions.some((question) => !question.prompt.trim() || question.options.some((option) => !option.trim()))) {
      setError("Every question needs a prompt and four answer options."); return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      await createCourseAssessment(courseId, { title, pass_percentage: passPercentage, questions: draftQuestions });
      setBuilder(false); setNotice("The final assessment is now published.");
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The assessment could not be published."); }
    finally { setBusy(false); }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !assessment) return;
    if (assessment.questions.some((question) => answers[question.id] === undefined)) {
      setError("Answer every question before submitting."); return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const submission = await submitCourseAssessment(assessment.id, assessment.questions.map((question) => ({
        question_id: question.id,
        selected_option_index: answers[question.id],
      })));
      setResult(submission);
      await refresh();
      setNotice(submission.passed ? "You passed the assessment. Your certificate has been issued." : "Assessment submitted. Review your lessons and try again.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your assessment could not be submitted."); }
    finally { setBusy(false); }
  }

  const lessonsComplete = totalLessons > 0 && completedLessons >= totalLessons;

  return <section className="study-assessment">
    <div className="study-assessment-heading"><div><p className="eyebrow">ASSESSMENT & CERTIFICATION</p><h4>Test what you've learned.</h4><p>Complete every lesson, pass the final assessment and earn a Strimmer course certificate.</p></div>
      {isCreator && <button className="button button-outline" type="button" onClick={() => setBuilder((value) => !value)}>{builder ? "Close builder" : assessment ? "Edit assessment" : "Create assessment +"}</button>}
    </div>
    {error && <p className="global-error" role="alert">{error}</p>}
    {notice && <p className="social-notice" role="status">{notice}</p>}
    {builder && isCreator && <form className="study-assessment-builder" onSubmit={(event) => void publishAssessment(event)}>
      <label>Assessment title<input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label>Pass mark (%)<input type="number" min={1} max={100} value={passPercentage} onChange={(event) => setPassPercentage(Number(event.target.value))} /></label>
      {draftQuestions.map((question, index) => <article className="study-assessment-question-builder" key={index}>
        <div className="study-builder-lesson-top"><strong>Question {index + 1}</strong>{draftQuestions.length > 1 && <button className="study-remove-lesson" type="button" onClick={() => setDraftQuestions((current) => current.filter((_, i) => i !== index))}>Remove</button>}</div>
        <label>Question<input required value={question.prompt} onChange={(event) => updateQuestion(index, { prompt: event.target.value })} placeholder="Write your question" /></label>
        {question.options.map((option, optionIndex) => <label className="study-assessment-option-editor" key={optionIndex}><span>Option {String.fromCharCode(65 + optionIndex)}</span><input required value={option} onChange={(event) => updateOption(index, optionIndex, event.target.value)} placeholder="Answer option" /><input aria-label={"Correct answer is option " + String.fromCharCode(65 + optionIndex)} type="radio" name={"correct-" + index} checked={question.correct_option_index === optionIndex} onChange={() => updateQuestion(index, { correct_option_index: optionIndex })} /></label>)}
        <small>Select the radio button beside the correct answer.</small>
      </article>)}
      <div className="study-builder-actions"><button className="button button-outline" type="button" onClick={() => setDraftQuestions((current) => [...current, emptyQuestion()])}>+ Add question</button><button className="button button-gold" type="submit" disabled={busy}>{busy ? "Publishing…" : "Publish assessment"}</button></div>
    </form>}
    {loading ? <p className="identity-muted">Loading assessment…</p> : !enrolled && !isCreator ? <p className="study-assessment-empty">Enrol in this course to access its final assessment.</p> : !assessment ? <p className="study-assessment-empty">{isCreator ? "Create a final assessment so learners can test their knowledge." : "The course creator has not published an assessment yet."}</p> : !enrolled ? <p className="study-assessment-empty">Enrol in this course to preview the learner assessment.</p> : !lessonsComplete ? <p className="study-assessment-locked">Complete all {totalLessons} course lessons to unlock the final assessment. You've completed {completedLessons}.</p> : <form className="study-assessment-taker" onSubmit={(event) => void submit(event)}>
      <div className="study-assessment-meta"><strong>{assessment.title}</strong><span>{assessment.questions.length} questions · Pass mark {assessment.pass_percentage}%</span></div>
      {assessment.questions.map((question, index) => <fieldset className="study-assessment-question" key={question.id}><legend>{index + 1}. {question.prompt}</legend>{question.options.map((option, optionIndex) => <label key={optionIndex}><input type="radio" name={question.id} checked={answers[question.id] === optionIndex} onChange={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))} />{option}</label>)}</fieldset>)}
      <button className="button button-gold" type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit final assessment"}</button>
    </form>}
    {result && <div className={result.passed ? "study-assessment-result is-pass" : "study-assessment-result"}><strong>{result.passed ? "Assessment passed!" : "Not passed yet"}</strong><span>Your score: {result.score_percent}%</span>{result.passed && result.certificate_code && <p>Certificate code: <b>{result.certificate_code}</b></p>}</div>}
    {certificate && <article className="study-certificate" id={"certificate-" + courseId}><p className="eyebrow">STRIMMER · CERTIFICATE OF COMPLETION</p><h3>Certificate of Achievement</h3><p>This certifies that</p><h4>{user?.user_metadata?.display_name || user?.email || "Strimmer learner"}</h4><p>has successfully completed the course assessment and earned this certificate.</p><small>Certificate ID: {certificate.certificate_code}</small><small>Issued: {new Date(certificate.issued_at).toLocaleDateString()}</small><button className="button button-outline" type="button" onClick={() => window.print()}>Print / Save certificate</button></article>}
  </section>;
}
