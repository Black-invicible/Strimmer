import * as tus from "tus-js-client";
import { supabase } from "../../../core/lib/supabase";
import { getSupabaseConfig } from "../../../core/config/env";
import { MOVIE_BUCKET, type Movie } from "./movies-service";

const db = supabase as any;
export const MAX_POSTER_BYTES = 8 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export type AdminMovie = Movie & { status: "draft" | "published"; updated_at?: string };
export type MovieFields = {
  title: string;
  synopsis: string;
  genre: string;
  release_year: number | null;
  duration_minutes: number;
  rating: number;
  review_count: number;
  trending: boolean;
  is_new: boolean;
  status: "draft" | "published";
};
export type MovieFiles = { poster_path?: string | null; video_path?: string | null };

/** The database also checks this, so a non-admin cannot use the screen to write. */
export async function isCurrentUserAdmin(): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data, error } = await db.from("strimmer_admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  return !error && Boolean(data);
}

export async function listAllMovies(): Promise<AdminMovie[]> {
  const { data, error } = await db.from("strimmer_movies").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error("Titles could not be loaded.");
  return (data ?? []) as AdminMovie[];
}

function safeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-80);
}

export async function uploadMovieFile(movieId: string, kind: "poster" | "video", file: File): Promise<string> {
  const label = kind === "poster" ? "Poster" : "Video";
  const limit = kind === "poster" ? MAX_POSTER_BYTES : MAX_VIDEO_BYTES;
  if (file.size > limit) throw new Error(`${label} must be ${limit / 1024 / 1024} MB or smaller.`);
  const path = `${movieId}/${kind}-${Date.now()}-${safeFileName(file.name)}`;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const extensionMime: Record<string, string> = {
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
    mp4: "video/mp4", m4v: "video/x-m4v", webm: "video/webm", mov: "video/quicktime",
  };
  const contentType = file.type || extensionMime[extension] || (kind === "poster" ? "image/jpeg" : "video/mp4");

  // Standard upload is ideal for posters and small files. Larger movie files
  // use TUS so a mobile connection can resume interrupted transfers.
  if (kind === "video" && file.size > 6 * 1024 * 1024) {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error("Your session expired. Sign in again before uploading the movie.");
    const { url, publishableKey } = getSupabaseConfig();
    const projectRef = new URL(url).hostname.split(".")[0];
    try {
      await new Promise<void>((resolve, reject) => {
        const upload = new tus.Upload(file, {
          endpoint: `https://${projectRef}.storage.supabase.co/storage/v1/upload/resumable`,
          retryDelays: [0, 3000, 5000, 10000, 20000],
          chunkSize: 6 * 1024 * 1024,
          headers: { authorization: `Bearer ${session.access_token}`, apikey: publishableKey, "x-upsert": "false" },
          uploadDataDuringCreation: true,
          removeFingerprintOnSuccess: true,
          metadata: { bucketName: MOVIE_BUCKET, objectName: path, contentType, cacheControl: "3600" },
          onError: reject,
          onSuccess: () => resolve(),
        });
        void upload.findPreviousUploads().then((previousUploads) => {
          if (previousUploads.length) upload.resumeFromPreviousUpload(previousUploads[0]);
          upload.start();
        }).catch(reject);
      });
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause);
      throw new Error(`${label} upload failed: ${detail}`);
    }
  } else {
    const { error } = await supabase.storage.from(MOVIE_BUCKET).upload(path, file, { contentType, upsert: false });
    if (error) throw new Error(`${label} upload failed: ${error.message}`);
  }
  return path;
}

/**
 * Creates or updates a title, uploads any new files, and removes the files they replace.
 * Returns the title id.
 */
export async function saveMovie(
  id: string | null,
  fields: MovieFields,
  files: { poster?: File | null; video?: File | null },
  previous: MovieFiles,
): Promise<string> {
  let movieId = id;
  if (!movieId) {
    const { data, error } = await db.from("strimmer_movies").insert({ ...fields }).select("id").single();
    if (error || !data) throw new Error("The title could not be created.");
    movieId = data.id as string;
  } else {
    const { error } = await db.from("strimmer_movies").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", movieId);
    if (error) throw new Error("The title could not be saved.");
  }

  const paths: MovieFiles = {};
  const replaced: string[] = [];
  if (files.poster) {
    paths.poster_path = await uploadMovieFile(movieId, "poster", files.poster);
    if (previous.poster_path) replaced.push(previous.poster_path);
  }
  if (files.video) {
    paths.video_path = await uploadMovieFile(movieId, "video", files.video);
    if (previous.video_path) replaced.push(previous.video_path);
  }
  if (Object.keys(paths).length) {
    const { error } = await db.from("strimmer_movies").update(paths).eq("id", movieId);
    if (error) throw new Error("Files uploaded, but they could not be linked to the title.");
  }
  if (replaced.length) await supabase.storage.from(MOVIE_BUCKET).remove(replaced);
  return movieId;
}

export async function deleteMovie(movie: AdminMovie): Promise<void> {
  const files = [movie.poster_path, movie.video_path].filter(Boolean) as string[];
  if (files.length) await supabase.storage.from(MOVIE_BUCKET).remove(files);
  const { error } = await db.from("strimmer_movies").delete().eq("id", movie.id);
  if (error) throw new Error("The title could not be deleted.");
}
