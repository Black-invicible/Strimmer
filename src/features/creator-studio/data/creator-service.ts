import { supabase } from "../../../core/lib/supabase";
import type { Database } from "../../../core/database.types";
import { validateCreationDraft, type CreationDraftInput, type CreationReviewStatus } from "../domain/creation";

const CREATIONS_BUCKET = "strimmer-creations";
const MIME_BY_EXTENSION: Record<string, string> = {
  epub: "application/epub+zip", pdf: "application/pdf", doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain", rtf: "text/rtf", html: "text/html", ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml",
  mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", aac: "audio/aac", flac: "audio/flac", m4a: "audio/mp4",
};
type CreationRow = Database["public"]["Tables"]["creations"]["Row"];

export async function getMyCreations(creatorId: string): Promise<CreationRow[]> {
  const { data, error } = await supabase
    .from("creations")
    .select("*")
    .eq("creator_id", creatorId)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createCreationDraft(
  creatorId: string,
  input: CreationDraftInput,
  reviewStatus: CreationReviewStatus = "draft",
): Promise<CreationRow> {
  const validationError = validateCreationDraft(input);
  if (validationError) throw new Error(validationError);

  const creationId = crypto.randomUUID();
  const safeName = input.file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-100);
  const path = `${creatorId}/${creationId}/${safeName || "creation-file"}`;
  const extension = input.file.name.split(".").pop()?.toLowerCase() ?? "";
  const mimeType = input.file.type || MIME_BY_EXTENSION[extension];

  const { error: uploadError } = await supabase.storage
    .from(CREATIONS_BUCKET)
    .upload(path, input.file, { contentType: mimeType, cacheControl: "3600", upsert: false });
  if (uploadError) throw new Error(uploadError.message);

  const insert: Database["public"]["Tables"]["creations"]["Insert"] = {
    id: creationId,
    creator_id: creatorId,
    title: input.title.trim(),
    category: input.category,
    description: input.description.trim(),
    price: input.price,
    status: "draft",
    review_status: reviewStatus,
    file_path: path,
    file_name: input.file.name,
    file_size: input.file.size,
    mime_type: mimeType,
  };

  const { data, error } = await supabase.from("creations").insert(insert).select("*").single();
  if (error) {
    await supabase.storage.from(CREATIONS_BUCKET).remove([path]);
    throw new Error(error.message);
  }
  return data;
}

export async function deleteCreationDraft(creatorId: string, creation: CreationRow): Promise<void> {
  if (creation.status !== "draft") throw new Error("Only drafts can be deleted from Creator Studio.");
  const { error } = await supabase.from("creations").delete().eq("id", creation.id).eq("creator_id", creatorId);
  if (error) throw new Error(error.message);
  if (creation.file_path) {
    const { error: storageError } = await supabase.storage.from(CREATIONS_BUCKET).remove([creation.file_path]);
    if (storageError) throw new Error(`Draft deleted, but its file could not be removed: ${storageError.message}`);
  }
}
