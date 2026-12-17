import { supabase } from "../../../core/lib/supabase";
import { validatePostBody } from "../domain/post";

const POST_MEDIA_BUCKET = "strimmer-post-media";
const CREATIONS_BUCKET = "strimmer-creations";
const MAX_POST_MEDIA_BYTES = 100 * 1024 * 1024;

export async function getSocialFeed() {
  const { data, error } = await supabase
    .from("social_posts")
    .select("id, author_id, body, creation_id, media_path, media_type, visibility, created_at, profiles!social_posts_author_id_fkey(id, display_name, username, avatar_url), creations!social_posts_creation_id_fkey(id,title,category,description,file_path,file_name,mime_type,cover_image_path,chapter_sale_enabled)")
    .eq("visibility", "public")
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) throw new Error(error.message);

  const socialItems = await Promise.all((data ?? []).map(async (post) => {
    let mediaUrl: string | null = null;
    let creationUrl: string | null = null;
    let coverImageUrl: string | null = null;

    // New feed uploads are public image/video objects. Older linked creations
    // (HTML stories, PDFs, PowerPoints, audio) live in the private creations bucket.
    if (post.media_path && (post.media_type === "image" || post.media_type === "video")) {
      mediaUrl = supabase.storage.from(POST_MEDIA_BUCKET).getPublicUrl(post.media_path).data.publicUrl;
    }

    const creation = post.creations;
    if (creation?.file_path && !creation.chapter_sale_enabled) {
      const { data: signed, error: signedError } = await supabase.storage
        .from(CREATIONS_BUCKET).createSignedUrl(creation.file_path, 60);
      if (!signedError) creationUrl = signed.signedUrl;
    }
    if (creation?.cover_image_path) {
      const { data: cover } = await supabase.storage
        .from(CREATIONS_BUCKET).createSignedUrl(creation.cover_image_path, 3600);
      coverImageUrl = cover?.signedUrl ?? null;
    }

    return {
      ...post,
      media_url: mediaUrl,
      creation: creation ? { ...creation, file_url: creationUrl, cover_image_url: coverImageUrl } : null,
    };
  }));

  // Approved publications are first-class Home feed items, even when the
  // creator did not separately create a social post for them.
  const { data: creations, error: creationsError } = await supabase
    .from("creations")
    .select("id,creator_id,title,category,description,price,file_path,file_name,mime_type,cover_image_path,chapter_sale_enabled,created_at,profiles!creations_creator_id_fkey(id,display_name,username,avatar_url)")
    .eq("status", "published")
    .eq("review_status", "approved")
    .order("created_at", { ascending: false })
    .limit(40);
  if (creationsError) throw new Error(creationsError.message);

  const alreadyInFeed = new Set((data ?? []).map((post) => post.creation_id).filter((id): id is string => Boolean(id)));
  const creationItems = await Promise.all((creations ?? []).filter((creation) => !alreadyInFeed.has(creation.id)).map(async (creation) => {
    let coverImageUrl: string | null = null;
    if (creation.cover_image_path) {
      const { data: cover } = await supabase.storage.from(CREATIONS_BUCKET)
        .createSignedUrl(creation.cover_image_path, 3600);
      coverImageUrl = cover?.signedUrl ?? null;
    }
    const isPaid = Number(creation.price) > 0 || creation.chapter_sale_enabled;
    return {
      id: `creation-${creation.id}`,
      author_id: creation.creator_id,
      body: creation.description || "",
      creation_id: creation.id,
      media_path: null,
      media_type: null,
      visibility: "public",
      created_at: creation.created_at,
      profiles: creation.profiles,
      media_url: coverImageUrl,
      feed_creation: true,
      stream_price: Number(creation.price) || 0,
      creation: {
        id: creation.id,
        title: creation.title,
        category: creation.category,
        description: creation.description,
        file_path: creation.file_path,
        file_name: creation.file_name,
        mime_type: creation.mime_type,
        cover_image_path: creation.cover_image_path,
        chapter_sale_enabled: creation.chapter_sale_enabled,
        file_url: null,
        cover_image_url: coverImageUrl,
        stream_paid: isPaid,
      },
    };
  }));

  return [...socialItems, ...creationItems]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 80) as unknown as Array<(typeof socialItems)[number] & { feed_creation?: boolean; stream_price?: number; creation?: ((typeof socialItems)[number]["creation"] & { stream_paid?: boolean }) | null }>;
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
    .select("id, author_id, body, creation_id, media_path, media_type, visibility, created_at, profiles!social_posts_author_id_fkey(id, display_name, username, avatar_url), creations!social_posts_creation_id_fkey(id,title,category,description,file_path,file_name,mime_type,cover_image_path,chapter_sale_enabled)")
    .single();

  if (error) {
    if (mediaPath) await supabase.storage.from(POST_MEDIA_BUCKET).remove([mediaPath]);
    throw new Error(error.message);
  }
  const creation = data.creations;
  let creationUrl: string | null = null;
  if (creation?.file_path && !creation.chapter_sale_enabled) {
    const { data: signed } = await supabase.storage.from(CREATIONS_BUCKET).createSignedUrl(creation.file_path, 3600);
    creationUrl = signed?.signedUrl ?? null;
  }
  return {
    ...data,
    media_url: mediaPath ? supabase.storage.from(POST_MEDIA_BUCKET).getPublicUrl(mediaPath).data.publicUrl : null,
    creation: creation ? { ...creation, file_url: creationUrl, cover_image_url: null } : null,
  };
}
