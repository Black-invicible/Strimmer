import { supabase } from "../../../core/lib/supabase";

export type PostReaction = "like" | "love" | "laugh" | "wow" | "sad" | "angry";

export interface PostEngagement {
  likes: number;
  loves: number;
  reactions: Record<string, number>;
  comments: number;
  myReaction: PostReaction | null;
}

export async function getPostEngagement(postIds: string[], userId?: string): Promise<Record<string, PostEngagement>> {
  if (postIds.length === 0) return {};
  const [reactionsResult, commentsResult] = await Promise.all([
    supabase.from("post_reactions").select("post_id,user_id,reaction").in("post_id", postIds),
    supabase.from("post_comments").select("post_id").in("post_id", postIds),
  ]);
  if (reactionsResult.error) throw new Error(reactionsResult.error.message);
  if (commentsResult.error) throw new Error(commentsResult.error.message);

  const result: Record<string, PostEngagement> = {};
  for (const id of postIds) result[id] = { likes: 0, loves: 0, reactions: {}, comments: 0, myReaction: null };
  for (const row of reactionsResult.data ?? []) {
    const item = result[row.post_id];
    if (!item) continue;
    if (row.reaction === "like") item.likes += 1;
    if (row.reaction === "love") item.loves += 1;
    item.reactions[row.reaction] = (item.reactions[row.reaction] ?? 0) + 1;
    if (userId && row.user_id === userId && (["like","love","laugh","wow","sad","angry"] as string[]).includes(row.reaction)) {
      item.myReaction = row.reaction as PostReaction;
    }
  }
  for (const row of commentsResult.data ?? []) {
    if (result[row.post_id]) result[row.post_id].comments += 1;
  }
  return result;
}

export async function setPostReaction(postId: string, userId: string, reaction: PostReaction | null) {
  if (reaction === null) {
    const { error } = await supabase.from("post_reactions").delete().eq("post_id", postId).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await supabase.from("post_reactions").upsert(
    { post_id: postId, user_id: userId, reaction },
    { onConflict: "post_id,user_id" },
  );
  if (error) throw new Error(error.message);
}

export async function getPostComments(postId: string) {
  const { data, error } = await supabase
    .from("post_comments")
    .select("id,post_id,author_id,parent_comment_id,body,created_at,profiles!post_comments_author_id_fkey(display_name,username,avatar_url)")
    .eq("post_id", postId)
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function addPostComment(postId: string, authorId: string, body: string, parentCommentId: string | null = null) {
  const value = body.trim();
  if (!value) throw new Error("Write a comment first.");
  if (value.length > 2000) throw new Error("Comments can contain up to 2,000 characters.");
  const { data, error } = await supabase
    .from("post_comments")
    .insert({ post_id: postId, author_id: authorId, body: value, parent_comment_id: parentCommentId })
    .select("id,post_id,author_id,parent_comment_id,body,created_at,profiles!post_comments_author_id_fkey(display_name,username,avatar_url)")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updatePostComment(commentId: string, body: string) {
  const value = body.trim();
  if (!value || value.length > 2000) throw new Error("Comments must contain between 1 and 2,000 characters.");
  const { error } = await supabase.from("post_comments").update({ body: value }).eq("id", commentId);
  if (error) throw new Error(error.message);
}

export async function deletePostComment(commentId: string) {
  const { error } = await supabase.from("post_comments").delete().eq("id", commentId);
  if (error) throw new Error(error.message);
}
