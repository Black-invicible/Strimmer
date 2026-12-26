import { supabase } from "../../../core/lib/supabase";
import { validatePostBody } from "../domain/post";

const POST_MEDIA_BUCKET = "strimmer-post-media";
const CREATIONS_BUCKET = "strimmer-creations";
const MAX_POST_MEDIA_BYTES = 100 * 1024 * 1024;

const RETRYABLE_UPLOAD_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);

function isRetryableUploadFailure(error: unknown): boolean {
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) return true;
  if (!error || typeof error !== "object") return false;
  const candidate = error as {
    status?: number | string;
    statusCode?: number | string;
    message?: string;
    originalError?: unknown;
    cause?: unknown;
  };
  if (candidate.message && /failed to fetch|fetch failed|networkerror|network request failed/i.test(candidate.message)) return true;
  const status = Number(candidate.statusCode ?? candidate.status);
  return RETRYABLE_UPLOAD_STATUS_CODES.has(status)
    || (candidate.originalError !== undefined && isRetryableUploadFailure(candidate.originalError))
    || (candidate.cause !== undefined && isRetryableUploadFailure(candidate.cause));
}

const waitBeforeUploadRetry = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

/**
 * Mobile connections can drop a large upload after the browser's CORS preflight.
 * Reuse one object path and upsert on retries so a successful upload whose
 * response was lost can safely be repeated without creating duplicate objects.
 */
export async function uploadPostMediaWithRetry(
  upload: (upsert: boolean) => Promise<{ error?: unknown | null }>,
  wait: (milliseconds: number) => Promise<void> = waitBeforeUploadRetry,
): Promise<void> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await upload(attempt > 0);
      if (!result.error) return;
      lastError = result.error;
      if (!isRetryableUploadFailure(result.error)) throw result.error;
    } catch (error) {
      lastError = error;
      if (!isRetryableUploadFailure(error) || attempt === 2) throw error;
    }
    if (attempt < 2) await wait(700 * (attempt + 1));
  }
  throw lastError instanceof Error ? lastError : new Error("The media upload could not be completed.");
}

export async function getSocialFeed(postIds?: string[], authorIds?: string[]) {
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData.user?.id;
  const blockedIds = userId
    ? (await supabase.from("strimmer_user_blocks").select("blocked_id").eq("blocker_id", userId)).data?.map((row) => row.blocked_id) ?? []
    : [];
  let feedQuery = (supabase as any)
    .from("social_posts")
    .select("id, author_id, body, creation_id, media_path, media_type, visibility, created_at, profiles!social_posts_author_id_fkey(id, display_name, username, avatar_url), creations!social_posts_creation_id_fkey(id,title,category,description,file_path,file_name,mime_type,cover_image_path,chapter_sale_enabled)")
    .eq("visibility", "public").eq("moderation_status", "visible");
  if (postIds) feedQuery = feedQuery.in("id", postIds).order("created_at", { ascending: false }).limit(100);
  else {
    if (authorIds) feedQuery = feedQuery.in("author_id", authorIds);
    feedQuery = feedQuery.order("created_at", { ascending: false }).limit(80);
  }
  const { data, error } = await feedQuery;

  if (error) throw new Error(error.message);

  const visiblePosts = ((data ?? []) as any[]).filter((post: any) => !blockedIds.includes(post.author_id));
  return await Promise.all((postIds ? visiblePosts : visiblePosts.slice(0, 40)).map(async (post: any) => {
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
}

export async function publishPost(authorId: string, body: string, file?: File | null) {
  const cleanBody = body.trim();
  if (!cleanBody && !file) throw new Error("Write something or add an image/video before publishing.");
  if (cleanBody.length > 5000) throw new Error("Posts can contain up to 5,000 characters.");

  let stage = "validating your post";
  let mediaPath: string | null = null;
  let mediaType: "image" | "video" | null = null;
  let postInserted = false;

  try {
    if (file) {
      stage = "uploading your photo or video";
      mediaType = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : null;
      if (!mediaType) throw new Error("Choose an image or video file.");
      if (file.size > MAX_POST_MEDIA_BYTES) throw new Error("Images and videos must be 100 MB or smaller.");
      const extension = (file.name.split(".").pop() || (mediaType === "image" ? "jpg" : "mp4"))
        .toLowerCase().replace(/[^a-z0-9]/g, "");
      const uploadPath = `${authorId}/${crypto.randomUUID()}.${extension}`;
      mediaPath = uploadPath;
      await uploadPostMediaWithRetry((upsert) =>
        supabase.storage.from(POST_MEDIA_BUCKET).upload(uploadPath, file, {
          contentType: file.type,
          upsert,
        }),
      );
    }

    stage = "saving the post";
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

    if (error) throw new Error(error.message);
    postInserted = true;

    const creation = data.creations;
    let creationUrl: string | null = null;
    if (creation?.file_path && !creation.chapter_sale_enabled) {
      stage = "preparing the attached creation";
      const { data: signed, error: signedError } = await supabase.storage.from(CREATIONS_BUCKET).createSignedUrl(creation.file_path, 3600);
      if (signedError) throw new Error(signedError.message);
      creationUrl = signed?.signedUrl ?? null;
    }
    return {
      ...data,
      media_url: mediaPath ? supabase.storage.from(POST_MEDIA_BUCKET).getPublicUrl(mediaPath).data.publicUrl : null,
      creation: creation ? { ...creation, file_url: creationUrl, cover_image_url: null } : null,
    };
  } catch (cause) {
    const networkResponseWasLost = cause instanceof TypeError && /fetch/i.test(cause.message);
    if (mediaPath && !postInserted && !(networkResponseWasLost && stage === "saving the post")) {
      // Best-effort cleanup; never hide the original publish failure.
      try { await supabase.storage.from(POST_MEDIA_BUCKET).remove([mediaPath]); } catch { /* ignore cleanup failure */ }
    }
    if (networkResponseWasLost) {
      throw new Error(postInserted
        ? `Your post was saved, but the app lost its connection while ${stage}. Refresh the feed; do not publish it again.`
        : `Connection failed while ${stage}. Your post may not have been saved; refresh the feed before retrying to avoid duplicates.`);
    }
    throw cause;
  }
}

export async function updateSocialPost(postId: string, body: string) {
  const value = body.trim();
  if (!value || value.length > 5000) throw new Error("Posts must contain between 1 and 5,000 characters.");
  const { error } = await supabase.from("social_posts").update({ body: value, updated_at: new Date().toISOString() }).eq("id", postId);
  if (error) throw new Error(error.message);
}

export async function deleteSocialPost(postId: string) {
  const { error } = await supabase.from("social_posts").delete().eq("id", postId);
  if (error) throw new Error(error.message);
}

export async function getSavedPostIds(userId: string): Promise<string[]> {
  const { data, error } = await (supabase as any).from("strimmer_saved_posts").select("post_id").eq("user_id", userId).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row: { post_id: string }) => row.post_id);
}

export async function setPostSaved(postId: string, userId: string, saved: boolean) {
  const result = saved
    ? await (supabase as any).from("strimmer_saved_posts").upsert({ user_id: userId, post_id: postId }, { onConflict: "user_id,post_id" })
    : await (supabase as any).from("strimmer_saved_posts").delete().eq("user_id", userId).eq("post_id", postId);
  if (result.error) throw new Error(result.error.message);
}

export async function getFollowingCreatorIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from("creator_follows").select("creator_id").eq("follower_id", userId);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => row.creator_id);
}

export async function getBlockedStrimmerUsers(userId: string): Promise<Array<{ id: string; display_name: string | null; username: string | null; avatar_url: string | null }>> {
  const { data: blocks, error } = await supabase.from("strimmer_user_blocks").select("blocked_id,created_at").eq("blocker_id", userId).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const ids = (blocks ?? []).map((row) => row.blocked_id);
  if (!ids.length) return [];
  const { data: profiles, error: profileError } = await supabase.from("profiles").select("id,display_name,username,avatar_url").in("id", ids);
  if (profileError) throw new Error(profileError.message);
  const byId = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  return ids.map((id) => byId.get(id)).filter((profile): profile is NonNullable<typeof profile> => Boolean(profile));
}

export async function unblockStrimmerUser(blockedId: string, blockerId: string) {
  const { error } = await supabase.from("strimmer_user_blocks").delete().eq("blocker_id", blockerId).eq("blocked_id", blockedId);
  if (error) throw new Error(error.message);
}

export async function blockStrimmerUser(blockedId: string, blockerId: string) {
  if (blockedId === blockerId) throw new Error("You cannot block your own account.");
  const { error } = await supabase.from("strimmer_user_blocks").upsert({ blocker_id: blockerId, blocked_id: blockedId }, { onConflict: "blocker_id,blocked_id" });
  if (error) throw new Error(error.message);
}

export async function reportStrimmerUser(targetUserId: string, reporterId: string, reason: "spam" | "harassment" | "impersonation" | "inappropriate" | "other", details: string, postId?: string) {
  if (targetUserId === reporterId) throw new Error("You cannot report your own account.");
  const { error } = await (supabase as any).from("strimmer_user_reports").insert({ reporter_id: reporterId, target_user_id: targetUserId, reason, details: details.trim().slice(0, 1500), post_id: postId ?? null });
  if (error) throw new Error(error.message);
}

export async function searchSocialPosts(term: string) {
  const value = term.trim().replace(/^#/, "").slice(0, 60);
  if (!value) return [];
  const [{ data: matchingPosts, error: postError }, { data: matchingTags, error: tagError }] = await Promise.all([
    (supabase as any).from("social_posts").select("id").eq("visibility", "public").eq("moderation_status", "visible").ilike("body", "%" + value + "%").order("created_at", { ascending: false }).limit(40),
    (supabase as any).from("strimmer_post_hashtags").select("post_id").ilike("hashtag", value.toLowerCase()).limit(40),
  ]);
  if (postError) throw new Error(postError.message);
  if (tagError) throw new Error(tagError.message);
  const ids = [...new Set([...(matchingPosts ?? []).map((row: any) => row.id), ...(matchingTags ?? []).map((row: any) => row.post_id)])];
  return ids.length ? getSocialFeed(ids) : [];
}

export async function getTrendingHashtags(): Promise<Array<{ hashtag: string; post_count: number }>> {
  const { data, error } = await (supabase as any).rpc("strimmer_trending_hashtags", { p_limit: 12 });
  if (error) throw new Error(error.message);
  return (data ?? []) as Array<{ hashtag: string; post_count: number }>;
}

export async function searchStrimmerProfiles(term: string) {
  const value = term.trim().replace(/^@/, "").slice(0, 40);
  if (!value) return [];
  const { data, error } = await supabase.from("profiles")
    .select("id,display_name,username,avatar_url,bio")
    .or("username.ilike.%"+value+"%,display_name.ilike.%"+value+"%")
    .limit(20);
  if (error) throw new Error(error.message);
  return data ?? [];
}
