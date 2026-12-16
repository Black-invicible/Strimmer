import { supabase } from "../../../core/lib/supabase";
import { validatePostBody } from "../domain/post";

export async function getSocialFeed() {
  const { data, error } = await supabase
    .from("social_posts")
    .select("id, author_id, body, media_path, media_type, visibility, created_at, profiles!social_posts_author_id_fkey(id, display_name, username, avatar_url)")
    .eq("visibility", "public")
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function publishTextPost(authorId: string, body: string) {
  const validationError = validatePostBody(body);
  if (validationError) throw new Error(validationError);

  const { data, error } = await supabase
    .from("social_posts")
    .insert({ author_id: authorId, body: body.trim(), visibility: "public" })
    .select("id, author_id, body, media_path, media_type, visibility, created_at, profiles!social_posts_author_id_fkey(id,display_name, username, avatar_url)")
    .single();

  if (error) throw new Error(error.message);
  return data;
}
