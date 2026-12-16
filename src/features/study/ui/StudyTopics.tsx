import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../../core/lib/supabase";

type Topic = { id: string; title: string; description: string; cover_image_url: string | null; category: string; created_at: string; creator_id: string };
type Comment = { id: string; author_id: string; body: string; created_at: string; author: string };
type Reaction = { reaction: string; count: number; mine: boolean };
type Note = { id: string; title: string; content: string; note_order: number; created_at: string; media_path: string | null; media_type: "video" | "html" | null; media_file_name: string | null; media_url?: string | null };
const REACTIONS = ["❤️", "🔥", "💡", "👏", "🚀", "💯"];

export function StudyTopics({ user, onSignIn }: { user: User | null; onSignIn: () => void }) {
  const [topic, setTopic] = useState<Topic | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState("");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteFile, setNoteFile] = useState<File | null>(null);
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
        (supabase.from("study_topic_notes" as any) as any).select("id,title,content,note_order,created_at,media_path,media_type,media_file_name").eq("topic_id", selected.id).order("note_order", { ascending: true }),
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
      const notesWithUrls = await Promise.all(((noteRows ?? []) as Note[]).map(async (note) => {
        if (!note.media_path) return { ...note, media_url: null };
        const { data: signed, error: signedError } = await supabase.storage.from("strimmer-creations").createSignedUrl(note.media_path, 3600);
        if (signedError) return { ...note, media_url: null };
        return { ...note, media_url: signed.signedUrl };
      }));
      setNotes(notesWithUrls);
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
    if (!topic || user.id !== topic.creator_id || !noteTitle.trim() || (!noteContent.trim() && !noteFile) || busy) return;
    setBusy(true); setError(""); setNotice("");
    let uploadedPath: string | null = null;
    try {
      let mediaType: "video" | "html" | null = null;
      if (noteFile) {
        const isVideo = noteFile.type.startsWith("video/");
        const isHtml = noteFile.type === "text/html" || /\.html?$/i.test(noteFile.name);
        if (!isVideo && !isHtml) throw new Error("Choose an MP4, WebM or MOV video, or an HTML slide file.");
        if (noteFile.size > 50 * 1024 * 1024) throw new Error("Study videos and HTML slides must be 50 MB or smaller.");
        mediaType = isVideo ? "video" : "html";
        const extension = (noteFile.name.split(".").pop() || (isVideo ? "mp4" : "html")).toLowerCase().replace(/[^a-z0-9]/g, "");
        uploadedPath = user.id + "/study/" + topic.id + "/" + crypto.randomUUID() + "." + extension;
        const { error: uploadError } = await supabase.storage.from("strimmer-creations").upload(uploadedPath, noteFile, {
          contentType: noteFile.type || (isHtml ? "text/html" : "video/mp4"),
          upsert: false,
        });
        if (uploadError) throw uploadError;
      }
      const { error: insertError } = await (supabase.from("study_topic_notes" as any) as any).insert({
        topic_id: topic.id,
        author_id: user.id,
        title: noteTitle.trim(),
        content: noteContent.trim() || (mediaType === "video" ? "Video lesson" : "Interactive HTML slides"),
        note_order: notes.length + 1,
        media_path: uploadedPath,
        media_type: mediaType,
        media_file_name: noteFile?.name ?? null,
      });
      if (insertError) throw insertError;
      setNoteTitle(""); setNoteContent(""); setNoteFile(null);
      const fileInput = document.getElementById("study-note-media") as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";
      await refresh(); setNotice("Your lesson has been published.");
    } catch (cause) {
      if (uploadedPath) await supabase.storage.from("strimmer-creations").remove([uploadedPath]);
      setError(cause instanceof Error ? cause.message : "Your lesson could not be published.");
    } finally { setBusy(false); }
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
          {!notes.length ? <p className="study-topic-empty-comments">The first notes will be added here as we begin the lessons.</p> : <div className="study-topic-note-list">{notes.map((note) => <article className="study-topic-note" key={note.id}><span>LESSON {String(note.note_order).padStart(2,"0")}</span><h5>{note.title}</h5>{note.content && <p>{note.content}</p>}{note.media_url && note.media_type === "video" && <video className="study-topic-video" src={note.media_url} controls playsInline preload="metadata" />}{note.media_url && note.media_type === "html" && <div className="study-topic-slides"><div className="study-topic-media-label">INTERACTIVE HTML SLIDES · {note.media_file_name}</div><iframe src={note.media_url} title={note.title + " slides"} loading="lazy" sandbox="allow-scripts allow-same-origin allow-forms" /></div>}{note.media_path && !note.media_url && <p className="study-topic-media-unavailable">Lesson media is currently unavailable. Refresh the page to try again.</p>}</article>)}</div>}
          {user?.id === topic.creator_id && <form className="study-topic-note-form" onSubmit={(event) => void publishNote(event)}><h5>Add learning notes</h5><input required maxLength={180} value={noteTitle} onChange={(event) => setNoteTitle(event.target.value)} placeholder="Note title" /><textarea maxLength={30000} rows={6} value={noteContent} onChange={(event) => setNoteContent(event.target.value)} placeholder="Write the lesson notes or explanation here (optional when uploading a video or HTML slide file)…" /><label className="study-topic-upload-label" htmlFor="study-note-media">Attach a video lesson or HTML slides (max 50 MB)</label><input id="study-note-media" type="file" accept="video/mp4,video/webm,video/quicktime,.html,.htm,text/html" onChange={(event) => setNoteFile(event.target.files?.[0] ?? null)} /><small>{noteFile ? "Selected: " + noteFile.name : "Supported: MP4, WebM, MOV and HTML files."}</small><button className="button button-gold" type="submit" disabled={busy}>{busy ? "Publishing…" : "Publish lesson"}</button></form>}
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
