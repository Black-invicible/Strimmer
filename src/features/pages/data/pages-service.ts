import { supabase } from "../../../core/lib/supabase";

const db = supabase as any;

export type StrimmerPage = {
  id: string;
  owner_id: string;
  name: string;
  category: string;
  description: string;
  avatar_url: string | null;
  cover_url: string | null;
  created_at: string;
  followers: number;
  following: boolean;
};

export async function listPages(userId: string | null): Promise<StrimmerPage[]> {
  const [pagesResult, followersResult] = await Promise.all([
    db.from("strimmer_pages").select("*").order("created_at", { ascending: false }).limit(200),
    db.from("strimmer_page_followers").select("page_id,user_id").limit(5000),
  ]);
  if (pagesResult.error) throw new Error("Pages could not be loaded. Please try again.");
  const counts = new Map<string, number>();
  const mine = new Set<string>();
  for (const row of (followersResult.data ?? []) as { page_id: string; user_id: string }[]) {
    counts.set(row.page_id, (counts.get(row.page_id) ?? 0) + 1);
    if (userId && row.user_id === userId) mine.add(row.page_id);
  }
  return ((pagesResult.data ?? []) as Omit<StrimmerPage, "followers" | "following">[]).map((page) => ({
    ...page,
    followers: counts.get(page.id) ?? 0,
    following: mine.has(page.id),
  }));
}

export async function createPage(ownerId: string, values: { name: string; category: string; description: string }): Promise<void> {
  const { error } = await db.from("strimmer_pages").insert({ owner_id: ownerId, ...values });
  if (error) {
    console.error("Strimmer page creation failed:", error);
    const detail = typeof error.message === "string" ? error.message : "Database rejected the request.";
    throw new Error(`The page could not be created: ${detail}`);
  }
}

export async function setPageFollow(pageId: string, userId: string, follow: boolean): Promise<void> {
  const request = follow
    ? db.from("strimmer_page_followers").insert({ page_id: pageId, user_id: userId })
    : db.from("strimmer_page_followers").delete().eq("page_id", pageId).eq("user_id", userId);
  const { error } = await request;
  if (error) throw new Error("Could not update following. Please try again.");
}

export type PagePost = {
  id: string;
  page_id: string;
  author_id: string;
  body: string;
  created_at: string;
  page_name: string;
  page_avatar: string | null;
};

/** Posts from the pages the member follows, plus their own pages. */
export async function listFeedPosts(pages: StrimmerPage[], userId: string | null): Promise<PagePost[]> {
  const ids = pages.filter((page) => page.following || (userId && page.owner_id === userId)).map((page) => page.id);
  if (ids.length === 0) return [];
  const { data, error } = await db.from("strimmer_page_posts")
    .select("id,page_id,author_id,body,created_at")
    .in("page_id", ids).order("created_at", { ascending: false }).limit(60);
  if (error) throw new Error("Page posts could not be loaded.");
  const byId = new Map(pages.map((page) => [page.id, page]));
  return ((data ?? []) as Omit<PagePost, "page_name" | "page_avatar">[]).map((row) => ({
    ...row,
    page_name: byId.get(row.page_id)?.name ?? "Page",
    page_avatar: byId.get(row.page_id)?.avatar_url ?? null,
  }));
}

export async function createPagePost(pageId: string, authorId: string, body: string): Promise<void> {
  const { error } = await db.from("strimmer_page_posts").insert({ page_id: pageId, author_id: authorId, body });
  if (error) throw new Error("The post could not be published. Only the page owner can post.");
}

export async function deletePagePost(postId: string): Promise<void> {
  const { error } = await db.from("strimmer_page_posts").delete().eq("id", postId);
  if (error) throw new Error("The post could not be deleted.");
}
