import * as tus from "tus-js-client";
import { supabase } from "../../../core/lib/supabase";
import { getSupabaseConfig } from "../../../core/config/env";

const MEDIA_BUCKET = "strimmer-post-media";
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_DURATION_SECONDS = 60;
const ALLOWED_MIME_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime", "video/x-m4v"]);

function resolveVideoMimeType(file: File): string {
  if (ALLOWED_MIME_TYPES.has(file.type)) return file.type;
  const extension = file.name.split(".").pop()?.toLowerCase();
  const byExtension: Record<string, string> = { mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime", m4v: "video/x-m4v" };
  return file.type ? "" : byExtension[extension ?? ""] ?? "";
}

export interface ShortComment {
  id: string;
  short_id: string;
  author_id: string;
  body: string;
  created_at: string;
  profiles: { display_name: string; username: string | null; avatar_url: string | null } | null;
}
export interface ShortItem {
  id: string;
  creator_id: string;
  caption: string;
  tags: string[];
  video_path: string;
  mime_type: string;
  duration_seconds: number;
  visibility: string;
  created_at: string;
  video_url: string;
  profiles: { id: string; username: string | null; display_name: string; avatar_url: string | null } | null;
  likes: number;
  comments_count: number;
  liked_by_me: boolean;
  saved_by_me: boolean;
}

export async function getShorts(userId?: string, mode: "for-you" | "following" | "saved" = "for-you", followingIds: string[] = []): Promise<ShortItem[]> {
  // RLS already limits this query to public Shorts, the signed-in creator's
  // own Shorts, and Shorts from creators they follow. Do not hard-filter to
  // public here or the creator/followers cannot see follower-only posts.
  const { data, error } = await supabase.from("shorts")
    .select("id,creator_id,caption,tags,video_path,mime_type,duration_seconds,visibility,created_at,profiles!shorts_creator_id_fkey(id,username,display_name,avatar_url)")
    .order("created_at", { ascending: false }).limit(60);
  if (error) throw new Error("Could not load Shorts: " + error.message);
  const ids = (data ?? []).map((row) => row.id);
  if (!ids.length) return [];
  const [reactions, comments, saves] = await Promise.all([
    supabase.from("short_reactions").select("short_id,user_id").in("short_id", ids),
    supabase.from("short_comments").select("short_id").in("short_id", ids),
    userId ? supabase.from("short_saves").select("short_id").eq("user_id", userId).in("short_id", ids) : Promise.resolve({ data: [], error: null }),
  ]);
  if (reactions.error) throw new Error("Could not load Short reactions: " + reactions.error.message);
  if (comments.error) throw new Error("Could not load Short comments: " + comments.error.message);
  if (saves.error) throw new Error("Could not load saved Shorts: " + saves.error.message);
  return (data ?? []).map((row) => {
    const ownReactions = (reactions.data ?? []).filter((item) => item.short_id === row.id);
    return {
      ...row,
      video_url: supabase.storage.from(MEDIA_BUCKET).getPublicUrl(row.video_path).data.publicUrl,
      likes: ownReactions.length,
      comments_count: (comments.data ?? []).filter((item) => item.short_id === row.id).length,
      liked_by_me: Boolean(userId && ownReactions.some((item) => item.user_id === userId)),
      saved_by_me: Boolean((saves.data ?? []).some((item) => item.short_id === row.id)),
    };
  });
}

export async function publishShort(userId: string, file: File, caption: string, tags: string[], duration: number) {
  if (!file.type.startsWith("video/")) throw new Error("Choose a video file.");
  if (file.size > MAX_VIDEO_BYTES) throw new Error("Videos must be 100 MB or smaller.");
  if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_DURATION_SECONDS) throw new Error("Strimmer Shorts videos must be 60 seconds or less.");
  const allowed = ["video/mp4", "video/webm", "video/quicktime", "video/x-m4v"];
  if (!allowed.includes(file.type)) throw new Error("Use an MP4, WebM or MOV video.");
  const extension = (file.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = userId + "/short-" + crypto.randomUUID() + "." + extension;

  const { error: uploadError } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
    contentType: file.type, upsert: false, cacheControl: "3600",
  });
  if (uploadError) {
    throw new Error("Video upload failed: " + uploadError.message);
  }

  const payload = {
    creator_id: userId,
    caption: caption.trim().slice(0, 2200),
    tags: tags.map((tag) => tag.replace(/^#/, "").trim()).filter(Boolean).slice(0, 12),
    video_path: path,
    mime_type: mimeType,
    duration_seconds: Number(duration.toFixed(2)),
    visibility: "public",
  };
  const { data, error } = await supabase.from("shorts").insert(payload).select("id").single();
  if (error) {
    // A network timeout can happen after Postgres committed the insert.
    // Look for the unique uploaded path before deciding whether to clean up.
    const recovered = await supabase.from("shorts").select("id")
      .eq("creator_id", userId).eq("video_path", path).maybeSingle();
    if (recovered.data?.id) return { ...recovered.data, video_path: path, mime_type: mimeType };
    const responseWasLost = /fetch|network|timeout|connection/i.test(error.message);
    if (!responseWasLost && !recovered.error) {
      await supabase.storage.from(MEDIA_BUCKET).remove([path]).catch(() => undefined);
    }
    throw new Error(responseWasLost
      ? "The connection was interrupted while saving your Short. Refresh the feed before retrying; the upload may already have been saved."
      : "Your video uploaded, but the Short record could not be saved: " + error.message);
  }
  if (!data?.id) throw new Error("The video uploaded, but Strimmer did not confirm the published Short. Refresh before retrying.");
  return { ...data, video_path: path, mime_type: mimeType };
}

export async function setShortLike(shortId: string, userId: string, liked: boolean) {
  const query = supabase.from("short_reactions");
  const result = liked
    ? await query.upsert({ short_id: shortId, user_id: userId, reaction: "like" }, { onConflict: "short_id,user_id" })
    : await query.delete().eq("short_id", shortId).eq("user_id", userId);
  if (result.error) throw new Error(result.error.message);
}
export async function setShortSaved(shortId: string, userId: string, saved: boolean) {
  const result = saved
    ? await supabase.from("short_saves").insert({ short_id: shortId, user_id: userId })
    : await supabase.from("short_saves").delete().eq("short_id", shortId).eq("user_id", userId);
  if (result.error && !(saved && result.error.code === "23505")) throw new Error(result.error.message);
}
export async function getShortComments(shortId: string): Promise<ShortComment[]> {
  const { data, error } = await supabase.from("short_comments")
    .select("id,short_id,author_id,body,created_at,profiles!short_comments_author_id_fkey(display_name,username,avatar_url)")
    .eq("short_id", shortId).order("created_at", { ascending: true }).limit(100);
  if (error) throw new Error(error.message);
  return data ?? [];
}
export async function addShortComment(shortId: string, authorId: string, body: string) {
  const value = body.trim();
  if (!value) throw new Error("Write a comment first.");
  if (value.length > 1000) throw new Error("Comments can contain up to 1,000 characters.");
  const { data, error } = await supabase.from("short_comments")
    .insert({ short_id: shortId, author_id: authorId, body: value })
    .select("id,short_id,author_id,body,created_at,profiles!short_comments_author_id_fkey(display_name,username,avatar_url)").single();
  if (error) throw new Error(error.message);
  return data;
}
export async function followShortCreator(creatorId: string, followerId: string, following: boolean) {
  const result = following
    ? await supabase.from("creator_follows").insert({ creator_id: creatorId, follower_id: followerId })
    : await supabase.from("creator_follows").delete().eq("creator_id", creatorId).eq("follower_id", followerId);
  if (result.error && !(following && result.error.code === "23505")) throw new Error(result.error.message);
}
