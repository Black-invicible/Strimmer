// Strimmer identity data access layer (incremental migration).
// Keep this service limited to fields already used by the existing profile UI.
import { supabase } from "../../shared/lib/supabase-client.js";

const PROFILE_FIELDS = "id,username,display_name,avatar_url,bio";

export async function getProfileById(userId) {
  if (!userId) throw new TypeError("A profile user ID is required.");
  const { data, error } = await supabase.from("profiles").select(PROFILE_FIELDS).eq("id", userId).maybeSingle();
  if (error) throw error;
  return data || null;
}

export async function getCurrentProfile() {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) return null;
  return getProfileById(user.id);
}

export async function searchProfiles(searchTerm, limit = 20) {
  const term = String(searchTerm || "").trim().replace(/[,%()]/g, " ");
  if (term.length < 2) return [];
  const safeLimit = Math.max(1, Math.min(Number(limit) || 20, 50));
  const pattern = "%" + term + "%";
  const { data, error } = await supabase.from("profiles").select(PROFILE_FIELDS)
    .or("username.ilike." + pattern + ",display_name.ilike." + pattern)
    .order("display_name", { ascending: true }).limit(safeLimit);
  if (error) throw error;
  return data || [];
}
