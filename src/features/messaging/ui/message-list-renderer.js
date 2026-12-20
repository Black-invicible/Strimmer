// Pure presentation boundary for the direct-message timeline.
export function createMessageListRenderer({ escapeHtml = value => String(value ?? ""), renderMedia = async () => "", renderVoice = () => "" } = {}) {
  const esc = value => escapeHtml(value);
  // Linkify only after HTML escaping so user text can never inject markup.
  const urlPattern = /((?:https?:\/\/|www\.)[^\s<]+|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?:\/[^\s<]*)?)/gi;
  const linkify = value => String(value ?? "").replace(urlPattern, raw => {
    const url = raw.replace(/[.,!?;:)}\]]+$/, "");
    const trailing = raw.slice(url.length);
    if (!url) return raw;
    const href = /^https?:\/\//i.test(url) ? url : "https://" + url;
    return '<a class="strimmer-auto-link" href="' + href + '" target="_blank" rel="noopener noreferrer">' + url + '</a>' + trailing;
  });

  return async function renderMessageList(messages, { reactions = [], starredIds = new Set(), viewerId } = {}) {
    return (await Promise.all((messages || []).map(async message => {
      const rows = reactions.filter(row => row.message_id === message.id);
      const grouped = [...new Set(rows.map(row => row.reaction))].map(reaction =>
        '<span class="chat-reaction-pill">' + esc(reaction) + ' ' + rows.filter(row => row.reaction === reaction).length + '</span>'
      ).join("");
      const mine = message.sender_id === viewerId;
      const sticker = message.message_type === "sticker";
      const reply = (messages || []).find(row => row.id === message.reply_to_message_id);
      let media = "";
      if (!message.deleted_at && message.message_type === "voice" && message.attachment_path) {
        media = await renderVoice(message);
      } else if (!message.deleted_at && ["image", "video", "file"].includes(message.message_type) && message.attachment_path) {
        media = await renderMedia(message);
      }
      const body = message.deleted_at
        ? '<em class="message-deleted">This message was deleted</em>'
        : (message.message_type === "voice"
          ? '<span class="voice-note-label">🎙 Voice message</span>' + media
          : (["image", "video", "file"].includes(message.message_type)
            ? media
            : (sticker ? (/^https:\/\//i.test(String(message.body || "")) ? '<img class="chat-sticker-image" src="' + esc(message.body) + '" alt="Strimmer sticker" loading="lazy" />' : '<span class="chat-sticker-art">' + esc(message.body) + '</span>') : linkify(esc(message.body)))));
      const quote = reply ? '<div class="message-reply-quote">↪ ' + (reply.deleted_at ? esc("Deleted message") : linkify(esc(String(reply.body || "").slice(0, 120)))) + '</div>' : "";
      const id = esc(message.id);
      const actions = '<div class="message-action-wrap"><button class="message-more-button" type="button" data-chat-action="menu" data-id="' + id + '" aria-label="Message options" aria-expanded="false">⌄</button><div class="message-action-row hidden" data-message-menu="' + id + '">' +
        '<button data-chat-action="reply" data-id="' + id + '">↩ Reply</button><button data-chat-action="react" data-id="' + id + '">☺ React</button><button data-chat-action="forward" data-id="' + id + '">⇢ Forward</button><button data-chat-action="copy" data-id="' + id + '">▢ Copy</button>' +
        (mine && !message.deleted_at && ["text", "sticker"].includes(message.message_type) ? '<button data-chat-action="edit" data-id="' + id + '">✎ Edit</button><button data-chat-action="delete" data-id="' + id + '">⌫ Delete for everyone</button>' : "") +
        '<button data-chat-action="pin" data-id="' + id + '">' + (message.pinned_at ? "📌 Unpin" : "📌 Pin") + '</button><button data-chat-action="hide" data-id="' + id + '">◌ Hide for me</button></div></div>';
      const receipt = mine ? '<span class="message-receipt ' + (message.read_at ? "is-read" : message.delivered_at ? "is-delivered" : "is-sent") + '">' + (message.read_at || message.delivered_at ? "✓✓" : "✓") + '</span>' : "";
      const date = message.created_at ? new Date(message.created_at).toLocaleString() : "";
      return '<div class="chat-bubble ' + (mine ? "mine" : "") + (sticker ? " chat-sticker-bubble" : "") + '" data-message-id="' + id + '">' +
        (message.pinned_at ? '<small class="message-pinned">📌 Pinned</small>' : "") + quote + body +
        '<time>' + esc(date) + (message.edited_at && !message.deleted_at ? " · edited" : "") + '</time>' + receipt +
        '<div class="chat-message-reactions">' + grouped + '</div>' + actions +
        '<button class="message-star-toggle" data-chat-action="star" data-id="' + id + '">' + (starredIds.has(message.id) ? "★ Saved" : "☆ Save") + '</button></div>';
    }))).join("");
  };
}
