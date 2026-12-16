import { supabase } from "../../../core/lib/supabase";
import { validatePostBody } from "../domain/post";

const POST_MEDIA_BUCKET = "strimmer-post-media";
const MAX_POST_MEDIA_BYTES = 100 * 1024 * 1024;

function withMediaUrl<T extends { media_path: string | null }>(post: T) {
  return {
    ...post,
    media_url: post.media_path
      ? supabase.storage.from(POST_MEDIA_BUCKET).getPublicUrl(post.media_path).data.publicUrl
      : null,
  };
}

export async function getSocialFeed() {
  const { data, error } = await supabase
    .from("social_posts")
    .select("id, author_id, body, media_path, media_type, visibility, created_at, profiles!social_posts_author_id_fkey(id, display_name, username, avatar_url)")
    .eq("visibility", "public")
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) throw new Error(error.message);
  return (data ?? []).map(withMediaUrl);
}

export async function publishPost(authorId: string, body: string, file?: File | null) {
  const cleanBody = body.trim();
  if (!cleanBody && !file) throw new Error("Write something or add an image/video before publishing.");
  if (cleanBody.length > 5000) throw new Error("Posts can contain up to 5,000 characters.");

  let mediaPath: string | null = null;
  let mediaType: "image" | "video" | null = null;

  if (file) {
    mediaType = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : null;
    if (!mediaType) throw new Error("Choose an image or video file.");
    if (file.size > MAX_POST_MEDIA_BYTES) throw new Error("Images and videos must be 100 MB or smaller.");
    const extension = (file.name.split(".").pop() || (mediaType === "image" ? "jpg" : "mp4"))
      .toLowerCase().replace(/[^a-z0-9]/g, "");
    mediaPath = `${authorId}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from(POST_MEDIA_BUCKET).upload(mediaPath, file, {
      contentType: file.type,
      upsert: false,
    });
    if (uploadError) throw new Error(uploadError.message);
  }

  const { data, error } = await supabase
    .from("social_posts")
    .insert({
      author_id: authorId,
      body: cleanBody,
      media_path: mediaPath,
      media_type: mediaType,
      visibility: "public",
    })
    .select("id, author_id, body, media_path, media_type, visibility, created_at, profiles!social_posts_author_id_fkey(id, display_name, username, avatar_url)")
    .single();

  if (error) {
    if (mediaPath) await supabase.storage.from(POST_MEDIA_BUCKET).remove([mediaPath]);
    throw new Error(error.message);
  }
  return withMediaUrl(data);
}
