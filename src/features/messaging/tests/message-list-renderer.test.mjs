import test from "node:test";
import assert from "node:assert/strict";
import { createMessageListRenderer } from "../ui/message-list-renderer.js";
import { createConversationListRenderer } from "../ui/conversation-list-renderer.js";
import { formatVoiceDuration } from "../ui/message-voice-renderer.js";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);

test("renders text, reply, reactions, saved state and delivery receipts", async () => {
  const render = createMessageListRenderer({ escapeHtml });
  const messages = [
    { id: "m1", sender_id: "other", body: "Hello", message_type: "text", created_at: "2026-01-01T00:00:00Z" },
    { id: "m2", sender_id: "me", body: "Hi", message_type: "text", reply_to_message_id: "m1", read_at: "2026-01-01T00:01:00Z", created_at: "2026-01-01T00:02:00Z" }
  ];
  const html = await render(messages, {
    viewerId: "me",
    reactions: [{ message_id: "m1", reaction: "❤️" }, { message_id: "m1", reaction: "❤️" }],
    starredIds: new Set(["m2"])
  });
  assert.match(html, /Hello/);
  assert.match(html, /Hi/);
  assert.match(html, /message-reply-quote/);
  assert.match(html, /❤️ 2/);
  assert.match(html, /is-read/);
  assert.match(html, /★ Saved/);
});

test("escapes message content and preserves deleted-message presentation", async () => {
  const render = createMessageListRenderer({ escapeHtml });
  const html = await render([
    { id: "m1", sender_id: "other", body: "<script>alert(1)</script>", message_type: "text", created_at: "2026-01-01T00:00:00Z" },
    { id: "m2", sender_id: "other", body: "", message_type: "text", deleted_at: "2026-01-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z" }
  ]);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /This message was deleted/);
});

test("renders private attachment and voice media through injected renderers", async () => {
  const render = createMessageListRenderer({
    escapeHtml,
    renderMedia: async message => '<img alt="private" data-path="' + escapeHtml(message.attachment_path) + '">',
    renderVoice: async message => '<audio data-path="' + escapeHtml(message.attachment_path) + '"></audio>'
  });
  const html = await render([
    { id: "i1", sender_id: "me", message_type: "image", attachment_path: "u/photo.jpg" },
    { id: "v1", sender_id: "me", message_type: "voice", attachment_path: "u/voice.webm" }
  ], { viewerId: "me" });
  assert.match(html, /photo.jpg/);
  assert.match(html, /voice.webm/);
});

test("formats voice durations safely", () => {
  assert.equal(formatVoiceDuration(0), "0:00");
  assert.equal(formatVoiceDuration(65.9), "1:05");
  assert.equal(formatVoiceDuration(-4), "0:00");
});

test("renders inbox previews, unread state, active conversation and business marker", () => {
  const render = createConversationListRenderer({ escapeHtml, initials: value => value.slice(0, 1).toUpperCase() });
  const html = render({
    conversations: [{ id: "c1", user_a: "me", user_b: "other" }],
    profiles: new Map([["other", { id: "other", display_name: "Ada", username: "ada", is_business: true }]]),
    latestMessages: new Map([["c1", { sender_id: "other", body: "New work", message_type: "text", created_at: "2026-01-01T00:00:00Z" }]]),
    statusIds: new Set(["other"]), viewerId: "me", activeConversation: "c1"
  });
  assert.match(html, /data-conversation="c1"/);
  assert.match(html, /class="conversation-item active"/);
  assert.match(html, /Ada/);
  assert.match(html, /New work/);
  assert.match(html, /conversation-unread/);
  assert.match(html, /BUSINESS/);
  assert.match(html, /has-active-status/);
});
