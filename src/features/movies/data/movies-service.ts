import { supabase } from "../../../core/lib/supabase";

const db = supabase as any;
export const MOVIE_BUCKET = "strimmer-movies";

export type Movie = {
  id: string;
  title: string;
  synopsis: string;
  genre: string;
  release_year: number | null;
  duration_minutes: number;
  rating: number;
  review_count: number;
  poster_path: string | null;
  video_path: string | null;
  trending: boolean;
  is_new: boolean;
  created_at: string;
  posterUrl?: string | null;
};

/** A short-lived link to a file in the private movies bucket. */
export async function signedMovieUrl(path: string | null, seconds = 3600): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabase.storage.from(MOVIE_BUCKET).createSignedUrl(path, seconds);
  if (error) return null;
  return data.signedUrl;
}

/** Published titles only. Row-level security enforces this on the server too. */
export async function listMovies(): Promise<Movie[]> {
  const { data, error } = await db.from("strimmer_movies")
    .select("*").eq("status", "published")
    .order("trending", { ascending: false }).order("created_at", { ascending: false })
    .limit(60);
  if (error) throw new Error("Movies could not be loaded. Please try again.");
  const rows = (data ?? []) as Movie[];
  return Promise.all(rows.map(async (movie) => ({ ...movie, posterUrl: await signedMovieUrl(movie.poster_path) })));
}

export async function getMovie(id: string): Promise<Movie | null> {
  const { data, error } = await db.from("strimmer_movies")
    .select("*").eq("id", id).eq("status", "published").maybeSingle();
  if (error) throw new Error("This movie could not be loaded.");
  if (!data) return null;
  const movie = data as Movie;
  return { ...movie, posterUrl: await signedMovieUrl(movie.poster_path) };
}

export function formatDuration(minutes: number): string {
  if (!minutes) return "";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours}h ${rest}m` : `${rest}m`;
}
