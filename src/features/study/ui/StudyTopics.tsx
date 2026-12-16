import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../../core/lib/supabase";

type Topic = { id: string; title: string; description: string; cover_image_url: string | null; category: string; created_at: string; creator_id: string };
type Comment = { id: string; author_id: string; body: string; created_at: string; author: string };
type Reaction = { reaction: string; count: number; mine: boolean };
type Note = { id: string; title: string; content: string; note_order: number; created_at: string };
const REACTIONS = ["❤️", "🔥", "💡", "👏", "🚀", "💯"];

export function StudyTopics({ user, onSignIn }: { user: User | null; onSignIn: () => void }) {
  const [topic, setTopic] = useState<Topic | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState("");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data: topics, error: topicError } = await (supabase.from("study_topics" as any) as any)
        .select("id,title,description,cover_image_url,category,created_at,creator_id")
        .eq("status", "published").order("created_at", { ascending: false }).limit(1);
      if (topicError) throw topicError;
      const selected = (topics ?? [])[0] as Topic | undefined;
      setTopic(selected ?? null);
      if (!selected) { setComments([]); setReactions([]); setNotes([]); return; }
      const [{ data: commentRows, error: commentError }, { data: reactionRows, error: reactionError }, { data: noteRows, error: noteError }] = await Promise.all([
        (supabase.from("study_topic_comments" as any) as any).select("id,author_id,body,created_at").eq("topic_id", selected.id).order("created_at", { ascending: true }).limit(100),
        (supabase.from("study_topic_reactions" as any) as any).select("user_id,reaction").eq("topic_id", selected.id),
        (supabase.from("study_topic_notes" as any) as any).select("id,title,content,note_order,created_at").eq("topic_id", selected.id).order("note_order", { ascending: true }),
      ]);
      if (commentError) throw commentError;
      if (reactionError) throw reactionError;
      if (noteError) throw noteError;
      const ids: string[] = Array.from(new Set<string>((commentRows ?? []).map((row: any) => String(row.author_id))));
      const { data: profiles, error: profileError } = ids.length
        ? await (supabase.from("profiles").select("id,display_name,username") as any).in("id", ids as string[])
        : { data: [], error: null };
      if (profileError) throw profileError;
      const names = new Map((profiles ?? []).map((p: any) => [p.id, p.display_name || p.username || "Strimmer member"]));
      setComments((commentRows ?? []).map((row: any) => ({ ...row, author: names.get(row.author_id) || "Strimmer member" })));
      setNotes((noteRows ?? []) as Note[]);
      setReactions(REACTIONS.map((reaction) => {
        const matches = (reactionRows ?? []).filter((row: any) => row.reaction === reaction);
        return { reaction, count: matches.length, mine: Boolean(user && matches.some((row: any) => row.user_id === user.id)) };
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Study discussion could not be loaded.");
    } finally { setLoading(false); }
  }, [user]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function postComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) { onSignIn(); return; }
    const body = draft.trim();
    if (!topic || !body || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: insertError } = await (supabase.from("study_topic_comments" as any) as any)
        .insert({ topic_id: topic.id, author_id: user.id, body });
      if (insertError) throw insertError;
      setDraft(""); await refresh(); setNotice("Your comment has been published.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your comment could not be published."); }
    finally { setBusy(false); }
  }

  async function publishNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) { onSignIn(); return; }
    if (!topic || user.id !== topic.creator_id || !noteTitle.trim() || !noteContent.trim() || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: insertError } = await (supabase.from("study_topic_notes" as any) as any).insert({
        topic_id: topic.id, author_id: user.id, title: noteTitle.trim(), content: noteContent.trim(), note_order: notes.length + 1,
      });
      if (insertError) throw insertError;
      setNoteTitle(""); setNoteContent(""); await refresh(); setNotice("Your learning note is now published.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your learning note could not be published."); }
    finally { setBusy(false); }
  }

  async function toggleReaction(reaction: string) {
    if (!user) { onSignIn(); return; }
    if (!topic || busy) return;
    setBusy(true); setError("");
    try {
      const current = reactions.find((item) => item.reaction === reaction);
      const action = (supabase.from("study_topic_reactions" as any) as any);
      const result = current?.mine
        ? await action.delete().eq("topic_id", topic.id).eq("user_id", user.id)
        : await action.upsert({ topic_id: topic.id, user_id: user.id, reaction }, { onConflict: "topic_id,user_id" });
      if (result.error) throw result.error;
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your reaction could not be saved."); }
    finally { setBusy(false); }
  }

  return <section className="study-topics-section" aria-labelledby="study-topics-title">
    <div className="study-topics-heading"><div><p className="eyebrow">STRIMMER STUDY · COMMUNITY DISCUSSIONS</p><h2 id="study-topics-title">Let's learn together.</h2><p>Explore a topic, share your thoughts, ask questions and react to the discussion.</p></div><button className="text-button" type="button" onClick={() => void refresh()}>Refresh ↻</button></div>
    {error && <p className="global-error" role="alert">{error}</p>}
    {notice && <p className="social-notice" role="status">{notice}</p>}
    {loading ? <p className="identity-muted">Loading Study topics…</p> : !topic ? <div className="study-empty"><h3>No discussions have been published yet.</h3></div> : <article className="study-topic-card">
      {topic.cover_image_url && <img className="study-topic-cover" src={topic.cover_image_url} alt={topic.title + " Strimmer Study artwork"} />}
      <div className="study-topic-body">
        <div className="study-topic-meta"><span>{topic.category}</span><span>Community topic</span></div>
        <h3>{topic.title}</h3><p className="study-topic-description">{topic.description}</p>
        <div className="study-topic-note-preview"><strong>Our learning journey starts here</strong><p>We will build the notes together, step by step — from what programming means to choosing a first language, writing your first code, solving problems and building real projects.</p></div>
        <section className="study-topic-notes"><div className="study-topic-section-heading"><h4>Learning notes</h4><span>{notes.length} published</span></div>
          {!notes.length ? <p className="study-topic-empty-comments">The first notes will be added here as we begin the lessons.</p> : <div className="study-topic-note-list">{notes.map((note) => <article className="study-topic-note" key={note.id}><span>NOTE {String(note.note_order).padStart(2,"0")}</span><h5>{note.title}</h5><p>{note.content}</p></article>)}</div>}
          {user?.id === topic.creator_id && <form className="study-topic-note-form" onSubmit={(event) => void publishNote(event)}><h5>Add learning notes</h5><input required maxLength={180} value={noteTitle} onChange={(event) => setNoteTitle(event.target.value)} placeholder="Note title" /><textarea required maxLength={30000} rows={6} value={noteContent} onChange={(event) => setNoteContent(event.target.value)} placeholder="Write the lesson notes here…" /><button className="button button-gold" type="submit" disabled={busy}>{busy ? "Publishing…" : "Publish note"}</button></form>}
        </section>
        <div className="study-topic-reactions" aria-label="Topic reactions">{reactions.map((item) => <button type="button" key={item.reaction} className={item.mine ? "study-topic-reaction is-active" : "study-topic-reaction"} onClick={() => void toggleReaction(item.reaction)} disabled={busy} aria-pressed={item.mine}>{item.reaction}<span>{item.count}</span></button>)}</div>
        <div className="study-topic-comments"><h4>Discussion <span>{comments.length}</span></h4>
          <form className="study-topic-comment-form" onSubmit={(event) => void postComment(event)}><input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} placeholder={user ? "Ask a question or share your thoughts…" : "Sign in to join the discussion"} aria-label="Write a comment" /><button className="button button-gold" type="submit" disabled={busy || !draft.trim()}>{busy ? "Posting…" : "Comment"}</button></form>
          {!comments.length ? <p className="study-topic-empty-comments">Be the first to start the conversation.</p> : <div className="study-topic-comment-list">{comments.map((comment) => <div className="study-topic-comment" key={comment.id}><div className="study-topic-comment-avatar">{comment.author.slice(0, 1).toUpperCase()}</div><div><strong>{comment.author}</strong><p>{comment.body}</p><time>{new Date(comment.created_at).toLocaleString()}</time></div></div>)}</div>}
        </div>
      </div>
    </article>}
  </section>;
}
