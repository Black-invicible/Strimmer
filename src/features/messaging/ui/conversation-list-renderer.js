// Presentation helper for the Messages inbox list.
export function createConversationListRenderer({ escapeHtml = value => String(value ?? ""), initials = value => String(value || "?").slice(0, 1) } = {}) {
  const esc = value => escapeHtml(value);
  return function renderConversationList({
    conversations = [], profiles = new Map(), latestMessages = new Map(),
    statusIds = new Set(), viewerId, activeConversation = null
  } = {}) {
    return conversations.map(conversation => {
      const other = profiles.get(conversation.user_a === viewerId ? conversation.user_b : conversation.user_a) || {};
      const last = latestMessages.get(conversation.id);
      const name = other.display_name || other.username || "Member";
      const avatar = other.avatar_url ? '<img src="' + esc(other.avatar_url) + '" alt="">' : esc(initials(name));
      const preview = last
        ? (last.message_type === "voice" ? "🎙 Voice message" : last.message_type === "image" ? "▧ Photo"
          : last.message_type === "video" ? "▶ Video" : last.message_type === "file" ? "📎 Attachment" : last.body || "New message")
        : "Start your conversation";
      const time = last ? new Date(last.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
      const unread = Boolean(last && last.sender_id !== viewerId && !last.read_at);
      const userId = esc(other.id || "");
      const conversationId = esc(conversation.id);
      return '<button class="conversation-item ' + (activeConversation === conversation.id ? "active" : "") +
        '" data-conversation="' + conversationId + '" data-other="' + userId + '">' +
        '<span class="conversation-avatar-wrap ' + (statusIds.has(other.id) ? "has-active-status" : "") +
        '" data-profile-open="' + userId + '" role="button" tabindex="0" aria-label="Open ' + esc(name) + ' profile">' +
        '<span class="conversation-avatar">' + avatar + '</span><i class="conversation-online-dot"></i></span>' +
        '<span class="conversation-copy"><span class="conversation-topline"><strong data-profile-open="' + userId +
        '" role="link" tabindex="0">' + esc(name) + '</strong><time>' + esc(time) + '</time></span>' +
        '<span class="conversation-bottomline"><span class="conversation-preview">' + esc(preview) + '</span>' +
        (unread ? '<b class="conversation-unread">1</b>' : "") + '</span>' +
        (other.is_business ? '<small class="business-chat-label">BUSINESS</small>' : "") + '</span></button>';
    }).join("");
  };
}
