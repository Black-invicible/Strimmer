// Presentation helper for private direct-message attachments.
export function createMessageMediaRenderer({ mediaService, escapeHtml = value => String(value ?? "") } = {}) {
  if (!mediaService) throw new Error("Message media renderer requires the messaging media service.");
  const esc = value => escapeHtml(value);
  return async function renderMessageMedia(message) {
    if (!message?.attachment_path) return "";
    let signedUrl;
    try {
      signedUrl = await mediaService.createSignedUrl("strimmer-chat-media", message.attachment_path, 3600);
    } catch {
      return '<div class="chat-attachment-missing">Attachment unavailable</div>';
    }
    if (!signedUrl) return '<div class="chat-attachment-missing">Attachment unavailable</div>';
    const url = esc(signedUrl);
    const name = esc(message.attachment_name || "Attachment");
    const mime = esc(message.attachment_type || "Document");
    if (message.message_type === "image") {
      return '<a class="chat-attachment-image" href="' + url + '" target="_blank" rel="noopener"><img src="' + url + '" alt="' + name + '" loading="lazy"></a><small class="chat-attachment-name">' + name + '</small>';
    }
    if (message.message_type === "video") {
      return '<video class="chat-attachment-video" controls preload="metadata" src="' + url + '"></video><small class="chat-attachment-name">' + name + '</small>';
    }
    return '<a class="chat-attachment-file" href="' + url + '" target="_blank" rel="noopener" download="' + name + '"><span>📄</span><span><strong>' + name + '</strong><small>' + mime + '</small></span><span>↓</span></a>';
  };
}
