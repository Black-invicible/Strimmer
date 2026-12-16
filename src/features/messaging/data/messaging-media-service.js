// Private storage operations for direct-message media.
export function createMessagingMediaService(client) {
  if (!client) throw new Error("Messaging media requires the shared Supabase client.");
  const attachmentBucket = "strimmer-chat-media";
  const voiceBucket = "strimmer-voice-notes";
  const maxAttachmentBytes = 25 * 1024 * 1024;
  const allowedTypes = new Set([
    "image/jpeg", "image/png", "image/webp", "image/gif",
    "video/mp4", "video/webm", "video/quicktime",
    "application/pdf", "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "text/plain", "text/rtf", "application/rtf", "text/csv",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ]);

  function mimeFor(file) {
    if (file.type) return file.type;
    const ext = String(file.name || "").split(".").pop().toLowerCase();
    return ({
      jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
      gif: "image/gif", mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime",
      pdf: "application/pdf", doc: "application/msword",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ppt: "application/vnd.ms-powerpoint",
      pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      txt: "text/plain", rtf: "text/rtf", csv: "text/csv",
      xls: "application/vnd.ms-excel",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    })[ext] || "";
  }

  async function uploadAttachment(file, ownerPath) {
    const mime = mimeFor(file);
    if (!allowedTypes.has(mime)) throw new Error("File type not supported. Choose an image, video, PDF, Word, PowerPoint, Excel, CSV or text file.");
    if (!file.size) throw new Error("This file is empty.");
    if (file.size > maxAttachmentBytes) throw new Error("This file is too large. The maximum size is 25 MB.");
    const safeName = String(file.name || "attachment").replace(/[\\/]/g, "_")
      .replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 100) || "attachment";
    const path = ownerPath + "/" + crypto.randomUUID() + "-" + safeName;
    const { error } = await client.storage.from(attachmentBucket).upload(path, file, {
      contentType: mime, upsert: false
    });
    if (error) throw error;
    return { path, mime, name: safeName, type: mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : "file" };
  }

  async function uploadVoiceNote(blob, path) {
    if (!blob?.size) throw new Error("The recording is empty. Please record again.");
    const mime = (blob.type || "audio/webm").split(";")[0];
    const { error } = await client.storage.from(voiceBucket).upload(path, blob, { contentType: mime, upsert: false });
    if (error) throw new Error("Audio upload failed: " + error.message);
    return { path, mime };
  }

  async function createSignedUrl(bucket, path, expiresIn = 3600) {
    if (![attachmentBucket, voiceBucket].includes(bucket) || !path) return null;
    const { data, error } = await client.storage.from(bucket).createSignedUrl(path, expiresIn);
    if (error) throw error;
    return data?.signedUrl || null;
  }

  async function remove(bucket, paths) {
    if (![attachmentBucket, voiceBucket].includes(bucket) || !paths?.length) return;
    const { error } = await client.storage.from(bucket).remove(paths);
    if (error) throw error;
  }

  return Object.freeze({ uploadAttachment, uploadVoiceNote, createSignedUrl, remove });
}
