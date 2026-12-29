import { supabase } from "../../../core/lib/supabase";
import type { AccountCategoryBadgeItem, PublicProfileSummary } from "../domain/public-profile";

const PROFILE_FIELDS = "id,username,display_name,avatar_url,bio,created_at";

export async function searchPublicProfiles(searchTerm: string): Promise<{
  profiles: PublicProfileSummary[];
  followedIds: Set<string>;
  badgesByUser: Map<string, string[]>;
}> {
  const term = searchTerm.trim().replace(/[%_,().]/g, " ").replace(/\s+/g, " ");
  let profiles: PublicProfileSummary[];

  if (term.length === 1) {
    return { profiles: [], followedIds: new Set<string>(), badgesByUser: new Map<string, string[]>() };
  }

  if (term.length >= 2) {
    const pattern = `%${term}%`;
    const [byName, byUsername] = await Promise.all([
      supabase.from("profiles").select(PROFILE_FIELDS).ilike("display_name", pattern).limit(30),
      supabase.from("profiles").select(PROFILE_FIELDS).ilike("username", pattern).limit(30),
    ]);
    if (byName.error) throw byName.error;
    if (byUsername.error) throw byUsername.error;

    const unique = new Map<string, PublicProfileSummary>();
    for (const profile of [...(byName.data ?? []), ...(byUsername.data ?? [])]) {
      unique.set(profile.id, profile as PublicProfileSummary);
    }
    profiles = [...unique.values()];
  } else {
    profiles = await fetchProfiles();
  }

  const ids = profiles.map((profile) => profile.id);
  if (!ids.length) {
    return { profiles, followedIds: new Set<string>(), badgesByUser: new Map<string, string[]>() };
  }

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

  const badgesByUser = new Map<string, string[]>();
  (badges ?? []).forEach((badge: AccountCategoryBadgeItem) => {
    const existing = badgesByUser.get(badge.user_id) ?? [];
    existing.push(badge.display_label);
    badgesByUser.set(badge.user_id, existing);
  });

  return {
    profiles,
    followedIds: new Set(follows.map((item) => item.creator_id)),
    badgesByUser,
  };
}

async function fetchProfiles(): Promise<PublicProfileSummary[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_FIELDS)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  return (data ?? []) as PublicProfileSummary[];
}

export async function getPublicProfile(userId: string, viewerId: string | null) {
  const [
    profileResult,
    creationsResult,
    postsResult,
    followersResult,
    followingResult,
    badgesResult,
    followingStateResult,
  ] = await Promise.all([
    supabase.from("profiles").select(PROFILE_FIELDS).eq("id", userId).maybeSingle(),
    supabase.from("creations").select("id,title,category,description,price,created_at").eq("creator_id", userId).eq("status", "published").eq("review_status", "approved").order("created_at", { ascending: false }).limit(12),
    supabase.from("social_posts").select("id,body,created_at,media_path,media_type").eq("author_id", userId).eq("visibility", "public").order("created_at", { ascending: false }).limit(12),
    supabase.from("creator_follows").select("follower_id", { count: "exact", head: true }).eq("creator_id", userId),
    supabase.from("creator_follows").select("creator_id", { count: "exact", head: true }).eq("follower_id", userId),
    supabase.from("strimmer_account_categories").select("id,category,display_label,status").eq("user_id", userId).eq("status", "active"),
    viewerId && viewerId !== userId
      ? supabase.from("creator_follows").select("creator_id").eq("follower_id", viewerId).eq("creator_id", userId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (profileResult.error) throw profileResult.error;
  if (creationsResult.error) throw creationsResult.error;
  if (postsResult.error) throw postsResult.error;
  if (followersResult.error) throw followersResult.error;
  if (followingResult.error) throw followingResult.error;
  if (badgesResult.error) throw badgesResult.error;
  if (followingStateResult.error) throw followingStateResult.error;

  const posts = (postsResult.data ?? []).map((post) => {
    const media = post.media_path && (post.media_type === "image" || post.media_type === "video")
      ? supabase.storage.from("strimmer-post-media").getPublicUrl(post.media_path).data.publicUrl
      : null;
    return { id: post.id, body: post.body ?? "", created_at: post.created_at, media_url: media, media_type: media ? (post.media_type as "image" | "video") : null };
  });

  return {
    profile: profileResult.data as PublicProfileSummary | null,
    creations: creationsResult.data ?? [],
    posts,
    followers: followersResult.count ?? 0,
    following: followingResult.count ?? 0,
    badges: (badgesResult.data ?? []).map((item) => item.display_label),
    isFollowing: Boolean(followingStateResult.data),
  };
}

export async function setProfileFollow(viewerId: string, profileId: string, shouldFollow: boolean): Promise<void> {
  if (!viewerId) throw new Error("Sign in to follow Strimmer members.");
  if (viewerId === profileId) throw new Error("You cannot follow your own profile.");

  if (shouldFollow) {
    const { error } = await supabase.from("creator_follows").insert({ follower_id: viewerId, creator_id: profileId });
    if (error && error.code !== "23505") throw error;
  } else {
    const { error } = await supabase.from("creator_follows").delete().eq("follower_id", viewerId).eq("creator_id", profileId);
    if (error) throw error;
  }
}
