import { supabase } from "../../../core/lib/supabase";

const db = supabase as any;

export interface StudyTopic {
  id: string;
  creator_id: string;
  title: string;
  description: string;
  cover_image_url: string | null;
  category: string;
  status: string;
  created_at: string;
  creator: { display_name: string; username: string | null };
}
export interface StudyTopicComment {
  id: string;
  author_id: string;
  body: string;
  created_at: string;
  author: { display_name: string; username: string | null };
}
export interface StudyTopicNote {
  id: string;
  title: string;
  content: string;
  note_order: number;
  created_at: string;
}

export const STUDY_REACTIONS = ["❤️", "🔥", "👏", "💡", "🚀"] as const;

export async function getStudyTopics(): Promise<StudyTopic[]> {
  const { data, error } = await db.from("study_topics")
    .select("id,creator_id,title,description,cover_image_url,category,status,created_at")
    .eq("status", "published").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const ids = [...new Set((data ?? []).map((item: any) => item.creator_id))];
  const { data: profiles, error: profileError } = await db.from("profiles")
    .select("id,display_name,username").in("id", ids);
  if (profileError) throw new Error(profileError.message);
  const byId = new Map((profiles ?? []).map((p: any) => [p.id, p]));
  return (data ?? []).map((item: any) => {
    const profile = byId.get(item.creator_id) as any;
    return { ...item, creator: { display_name: profile?.display_name || "Strimmer creator", username: profile?.username ?? null } };
  });
}

export async function getStudyTopicDiscussion(topicId: string) {
  const [{ data: comments, error: commentError }, { data: reactions, error: reactionError }, { data: notes, error: noteError }] = await Promise.all([
    db.from("study_topic_comments").select("id,author_id,body,created_at").eq("topic_id", topicId).order("created_at", { ascending: true }),
    db.from("study_topic_reactions").select("user_id,reaction").eq("topic_id", topicId),
    db.from("study_topic_notes").select("id,title,content,note_order,created_at").eq("topic_id", topicId).order("note_order", { ascending: true }),
  ]);
  if (commentError) throw new Error(commentError.message);
  if (reactionError) throw new Error(reactionError.message);
  if (noteError) throw new Error(noteError.message);
  const authorIds = [...new Set((comments ?? []).map((item: any) => item.author_id))];
  const { data: profiles, error: profileError } = authorIds.length
    ? await db.from("profiles").select("id,display_name,username").in("id", authorIds)
    : { data: [], error: null };
  if (profileError) throw new Error(profileError.message);
  const byId = new Map((profiles ?? []).map((p: any) => [p.id, p]));
  return {
    comments: (comments ?? []).map((item: any) => {
      const author = byId.get(item.author_id) as any;
      return { ...item, author: { display_name: author?.display_name || "Strimmer member", username: author?.username ?? null } };
    }) as StudyTopicComment[],
    reactions: (reactions ?? []) as Array<{ user_id: string; reaction: string }>,
    notes: (notes ?? []) as StudyTopicNote[],
  };
}

export async function addStudyTopicComment(topicId: string, authorId: string, body: string) {
  const { error } = await db.from("study_topic_comments").insert({ topic_id: topicId, author_id: authorId, body: body.trim() });
  if (error) throw new Error(error.message);
}

export async function setStudyTopicReaction(topicId: string, userId: string, reaction: string, currentReaction?: string) {
  if (currentReaction === reaction) {
    const { error } = await db.from("study_topic_reactions").delete().eq("topic_id", topicId).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await db.from("study_topic_reactions").upsert({ topic_id: topicId, user_id: userId, reaction }, { onConflict: "topic_id,user_id" });
  if (error) throw new Error(error.message);
}

export async function addStudyTopicNote(topicId: string, authorId: string, title: string, content: string, noteOrder: number) {
  const { error } = await db.from("study_topic_notes").insert({
    topic_id: topicId, author_id: authorId, title: title.trim(), content: content.trim(), note_order: noteOrder,
  });
  if (error) throw new Error(error.message);
}
