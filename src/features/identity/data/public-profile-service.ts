import { supabase } from "../../../core/lib/supabase";
import type { AccountCategoryBadgeItem, PublicProfileSummary } from "../domain/public-profile";

const PROFILE_FIELDS = "id,username,display_name,avatar_url,bio,created_at";

export async function searchPublicProfiles(searchTerm: string): Promise<{
  profiles: PublicProfileSummary[];
  followedIds: Set<string>;
  badgesByUser: Map<string, string[]>;
}> {
  const term = searchTerm.trim().replace(/[%_,().]/g, " ").replace(/\s+/g, " ");
  let profiles: Awaited<ReturnType<typeof fetchProfiles>>;
  if (term.length >= 2) {
    const pattern = `%${term}%`;
    const [byName, byUsername] = await Promise.all([
      supabase.from("profiles").select(PROFILE_FIELDS).ilike("display_name", pattern).limit(30),
      supabase.from("profiles").select(PROFILE_FIELDS).ilike("username", pattern).limit(30),
    ]);
    if (byName.error) throw byName.error;
    if (byUsername.error) throw byUsername.error;
    const unique = new Map<string, PublicProfileSummary>();
    for (const profile of [...(byName.data ?? []), ...(byUsername.data ?? [])]) unique.set(profile.id, profile);
    profiles = [...unique.values()];
  } else {
    profiles = await fetchProfiles();
  }

  const ids = profiles.map((profile) => profile.id);
  if (!ids.length) return { profiles, followedIds: new Set(), badgesByUser: new Map() };

  const { data: { user } } = await supabase.auth.getUser();
  let follows: { creator_id: string }[] = [];
  if (user) {
    const { data, error } = await supabase
      .from("creator_follows")
      .select("creator_id")
      .eq("follower_id", user.id)
      .in("creator_id", ids);
    if (error) throw error;
    follows = data ?? [];
  }

  const { data: badges, error: badgeError } = await supabase
    .from("strimmer_account_categories")
    .select("user_id,display_label")
    .eq("status", "active")
    .in("user_id", ids);
  if (badgeError) throw badgeError;
