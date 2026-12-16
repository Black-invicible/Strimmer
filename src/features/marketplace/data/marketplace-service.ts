import { supabase } from "../../../core/lib/supabase";
import type { Database } from "../../../core/database.types";
import type { MarketplaceCreation } from "../domain/marketplace";

type CreationRow = Database["public"]["Tables"]["creations"]["Row"];
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

export async function getPublishedMarketplaceCreations(): Promise<MarketplaceCreation[]> {
  const { data, error } = await supabase
    .from("creations")
    .select("id,creator_id,title,category,description,price,status,file_path,file_name,file_size,mime_type,created_at,updated_at,cover_image_path,cover_image_name,review_status")
    .eq("status", "published")
    .eq("review_status", "approved")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as CreationRow[];
  if (rows.length === 0) return [];

  const creatorIds = [...new Set(rows.map((row) => row.creator_id))];
  const { data: profiles, error: profileError } = await supabase
    .from("profiles")
    .select("id,display_name,username,avatar_url")
    .in("id", creatorIds);
  if (profileError) throw new Error(profileError.message);

  const profileMap = new Map((profiles ?? []).map((profile) => [profile.id, profile as Pick<ProfileRow, "id" | "display_name" | "username" | "avatar_url">]));
  return rows.flatMap((row) => {
    const creator = profileMap.get(row.creator_id);
    return creator ? [{ ...row, creator }] : [];
  });
}

export async function getFreeCreationDownloadUrl(filePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from("strimmer-creations").createSignedUrl(filePath, 60);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}
