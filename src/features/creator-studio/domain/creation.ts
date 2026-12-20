export const CREATION_CATEGORIES = ["Ebooks", "Stories", "Art", "Audio", "Music"] as const;
export type CreationCategory = (typeof CREATION_CATEGORIES)[number];
export type CreationReviewStatus = "draft" | "pending" | "approved" | "changes_requested" | "rejected";

export interface CreationDraftInput {
  title: string;
  category: CreationCategory;
  description: string;
  price: number;
  file: File;
}

const EXTENSIONS_BY_CATEGORY: Record<CreationCategory, string[]> = {
  Ebooks: ["epub", "pdf", "doc", "docx", "txt", "rtf"],
  Stories: ["html", "ppt", "pptx", "pdf", "epub", "doc", "docx", "txt"],
  Art: ["png", "jpg", "jpeg", "webp", "gif", "svg"],
  Audio: ["mp3", "mp2", "ogg", "opus", "wav", "wave", "aac", "m4a", "mp4", "flac", "aif", "aiff", "amr", "3gp", "3g2", "mid", "midi", "caf", "wma", "ac3", "ape", "mka"],
  Music: ["mp3", "mp2", "ogg", "opus", "wav", "wave", "aac", "m4a", "mp4", "flac", "aif", "aiff", "amr", "3gp", "3g2", "mid", "midi", "caf", "wma", "ac3", "ape", "mka"],
};

export const MAX_CREATION_FILE_BYTES = 50 * 1024 * 1024;

export function validateCreationDraft(input: CreationDraftInput): string | null {
  const title = input.title.trim();
  if (title.length < 1 || title.length > 160) return "Title must be between 1 and 160 characters.";
  if (!CREATION_CATEGORIES.includes(input.category)) return "Choose a valid creation category.";
  if (input.description.trim().length > 5000) return "Description must be 5,000 characters or fewer.";
  if (!Number.isFinite(input.price) || input.price < 0) return "Price cannot be negative.";
  if (!input.file || input.file.size < 1) return "Choose a file to upload.";
  if (input.file.size > MAX_CREATION_FILE_BYTES) return "Files must be 50 MB or smaller.";
  const extension = input.file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!EXTENSIONS_BY_CATEGORY[input.category].includes(extension)) {
    return `That file type is not supported in ${input.category}.`;
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
