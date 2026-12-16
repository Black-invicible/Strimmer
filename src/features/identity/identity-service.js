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
  const [byUsername, byName] = await Promise.all([
    supabase.from("profiles").select(PROFILE_FIELDS).ilike("username", pattern).limit(safeLimit),
    supabase.from("profiles").select(PROFILE_FIELDS).ilike("display_name", pattern).limit(safeLimit)
  ]);
  if (byUsername.error) throw byUsername.error;
  if (byName.error) throw byName.error;
  const unique = new Map();
  for (const profile of [...(byUsername.data || []), ...(byName.data || [])]) unique.set(profile.id, profile);
  return [...unique.values()].sort((a, b) => (a.display_name || "").localeCompare(b.display_name || "")).slice(0, safeLimit);
}
