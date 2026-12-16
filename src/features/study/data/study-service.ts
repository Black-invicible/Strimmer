import { supabase } from "../../../core/lib/supabase";
import type { Database } from "../../../core/database.types";
import type { StudyProgress } from "../domain/study";

type ProgressRow = Database["public"]["Tables"]["study_progress"]["Row"];

export async function getMyStudyProgress(): Promise<StudyProgress[]> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw new Error(sessionError.message);
  if (!sessionData.session) return [];
  const { data, error } = await supabase
    .from("study_progress")
    .select("id,user_id,creation_id,status,progress_percent,last_opened_at,completed_at,created_at,updated_at")
    .eq("user_id", sessionData.session.user.id)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as ProgressRow[] as StudyProgress[];
}

export async function beginStudyResource(creationId: string): Promise<void> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw new Error(sessionError.message);
  const user = sessionData.session?.user;
  if (!user) throw new Error("Sign in to save your learning progress.");
  const now = new Date().toISOString();
  const { data: existing, error: lookupError } = await supabase
    .from("study_progress")
    .select("status")
    .eq("user_id", user.id)
    .eq("creation_id", creationId)
    .maybeSingle();
  if (lookupError) throw new Error(lookupError.message);
  if (existing?.status === "completed") {
    const { error } = await supabase.from("study_progress")
      .update({ last_opened_at: now, updated_at: now })
      .eq("user_id", user.id)
      .eq("creation_id", creationId);
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await supabase.from("study_progress").upsert({
    user_id: user.id,
    creation_id: creationId,
    status: "in_progress",
    progress_percent: 0,
    last_opened_at: now,
    completed_at: null,
    updated_at: now,
  }, { onConflict: "user_id,creation_id" });
  if (error) throw new Error(error.message);
}

export async function completeStudyResource(creationId: string): Promise<void> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw new Error(sessionError.message);
  const user = sessionData.session?.user;
  if (!user) throw new Error("Sign in to save your learning progress.");
  const now = new Date().toISOString();
  const { error } = await supabase.from("study_progress").upsert({
    user_id: user.id,
    creation_id: creationId,
    status: "completed",
    progress_percent: 100,
    last_opened_at: now,
    completed_at: now,
    updated_at: now,
  }, { onConflict: "user_id,creation_id" });
  if (error) throw new Error(error.message);
}

export async function getStudyResourceUrl(filePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from("strimmer-creations").createSignedUrl(filePath, 300);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}
