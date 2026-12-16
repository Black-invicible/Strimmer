import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import type { StrimmerProfile } from "../../identity/domain/profile";
import { getSocialFeed, publishTextPost } from "../data/social-service";

type FeedPost = Awaited<ReturnType<typeof getSocialFeed>>[number];

interface SocialFeedPageProps {
  user: User | null;
  profile: StrimmerProfile | null;
  onSignIn: () => void;
}

function formatPostDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function SocialFeedPage({ user, profile, onSignIn }: SocialFeedPageProps) {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setPosts(await getSocialFeed());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The feed could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function handlePublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    setPublishing(true);
    setError("");
    setNotice("");
    try {
      const created = await publishTextPost(user.id, body);
      setPosts((current) => [created, ...current]);
      setBody("");
      setNotice("Your post is now published.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your post could not be published.");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <main className="social-feed-page">
      <button className="text-button" type="button" onClick={() => window.location.assign("/")}>← Back to Strimmer</button>
      <section className="social-feed-heading">
        <p className="eyebrow">The community</p>
        <h1>Your world. Your voice.</h1>
        <p>Discover what people across Strimmer are sharing.</p>
      </section>

      <section className="social-feed-column" aria-label="Social feed">
        <form className="social-composer" onSubmit={(event) => void handlePublish(event)}>
          <div className="social-composer-avatar">
            {profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : (profile?.display_name || user?.email || "S").slice(0, 1).toUpperCase()}
          </div>
          <div className="social-composer-main">
            <label htmlFor="social-post-body">{user ? `Share something, ${profile?.display_name || "creator"}…` : "Join the conversation…"}</label>
            <textarea
              id="social-post-body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              maxLength={5000}
              rows={4}
              placeholder="What's happening in your creative world?"
              disabled={!user || publishing}
            />
            <div className="social-composer-footer">
              <span>{body.length.toLocaleString()} / 5,000</span>
              {user ? (
                <button className="button button-gold" type="submit" disabled={publishing || !body.trim()}>
                  {publishing ? "Publishing…" : "Publish post"}
                </button>
              ) : (
                <button className="button button-gold" type="button" onClick={onSignIn}>Sign in to post</button>
              )}
            </div>
          </div>
        </form>

        {error && <p className="global-error" role="alert">{error}</p>}
        {notice && <p className="social-notice" role="status">{notice}</p>}

        <div className="social-feed-toolbar">
          <h2>Latest public posts</h2>
          <button className="text-button" type="button" onClick={() => void refresh()} disabled={loading}>Refresh</button>
        </div>

        {loading ? <p className="identity-muted">Loading the community feed…</p> : posts.length === 0 ? (
          <div className="social-empty"><h3>The feed starts here.</h3><p>Be among the first to share something with the Strimmer community.</p></div>
        ) : (
          <div className="social-post-list">
            {posts.map((post) => {
              const author = post.profiles;
              return (
                <article className="social-post-card" key={post.id}>
                  <div className="social-post-author">
                    <div className="social-post-avatar">
                      {author?.avatar_url ? <img src={author.avatar_url} alt="" /> : (author?.display_name || "S").slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <strong>{author?.display_name || "Strimmer member"}</strong>
                      <span>{author?.username ? `@${author.username}` : "Community member"} · <time dateTime={post.created_at}>{formatPostDate(post.created_at)}</time></span>
                    </div>
                  </div>
                  <p className="social-post-body">{post.body}</p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
