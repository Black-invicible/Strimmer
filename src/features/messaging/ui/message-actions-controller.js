// Event controller for direct-message actions and natural chat gestures.
export function createMessageActionsController({
  host, messaging, getConversationId, getViewerId, toast = () => {},
  loadMessages = async () => {}, onReply = () => {}, onReact = () => {},
  onForward = async () => {}, confirmAction = message => globalThis.confirm(message),
  promptForward = message => globalThis.prompt(message)
} = {}) {
  if (!host || !messaging || !getConversationId || !getViewerId) {
    throw new Error("Message actions require a host, messaging service and current chat context.");
  }

  async function handleAction(button) {
    const id = button.dataset.id;
    const action = button.dataset.chatAction;
    if (action === "menu") {
      const bubble = button.closest(".chat-bubble");
      const menu = bubble?.querySelector("[data-message-menu]");
      const opening = menu?.classList.contains("hidden");
      host.querySelectorAll("[data-message-menu]").forEach(node => node.classList.add("hidden"));
      host.querySelectorAll(".message-more-button").forEach(node => node.setAttribute("aria-expanded", "false"));
      if (menu && opening) {
        menu.classList.remove("hidden");
        button.setAttribute("aria-expanded", "true");
      }
      return;
    }

    const message = await messaging.getMessage(id, getConversationId());
    if (!message) throw new Error("Message not found in this conversation.");
    if (action === "reply") { onReply(message); return; }
    if (action === "react") { onReact(id); return; }
    if (action === "copy") {
      await navigator.clipboard?.writeText(message.body || "");
      toast("Message copied.");
      return;
    }
    if (action === "hide") {
      const hidden = JSON.parse(localStorage.getItem("strimmer-hidden-messages") || "[]");
      if (!hidden.includes(String(id))) hidden.push(String(id));
      localStorage.setItem("strimmer-hidden-messages", JSON.stringify(hidden));
      await loadMessages();
      toast("Hidden from your chat view.");
      return;
    }
    if (action === "forward") {
      if (!["text", "sticker"].includes(message.message_type) || message.deleted_at) {
        throw new Error("Only text messages and stickers can be forwarded for now.");
      }
      await onForward(message);
      return;
    }
    if (action === "edit") {
      if (message.sender_id !== getViewerId() || !["text", "sticker"].includes(message.message_type)) {
        throw new Error("You can only edit your own text messages and stickers.");
      }
      const body = globalThis.prompt("Edit message:", message.body);
      if (body === null) return;
      if (!body.trim()) throw new Error("Message cannot be empty.");
      await messaging.editMessage(id, body);
    } else if (action === "delete") {
      if (message.sender_id !== getViewerId()) throw new Error("You can only delete your own messages.");
      if (!confirmAction("Delete this message for everyone?")) return;
      await messaging.deleteMessage(id);
    } else if (action === "pin") {
      await messaging.togglePin(id, message.pinned_at);
    } else if (action === "star") {
      await messaging.toggleSavedMessage(getViewerId(), id, getConversationId());
    } else {
      return;
    }
    await loadMessages();
  }

  host.addEventListener("click", async event => {
    const button = event.target.closest("[data-chat-action]");
    if (button) {
      try { await handleAction(button); }
      catch (error) { toast(error.message || "Message action failed."); }
      return;
    }
    host.querySelectorAll("[data-message-menu]").forEach(node => node.classList.add("hidden"));
    host.querySelectorAll(".message-more-button").forEach(node => node.setAttribute("aria-expanded", "false"));
  });

  let start = null;
  let longPressTimer = null;
  let longPressed = false;
  host.addEventListener("pointerdown", event => {
    const bubble = event.target.closest(".chat-bubble[data-message-id]");
    if (!bubble || event.target.closest("button,a,input,video,audio")) return;
    start = { id: bubble.dataset.messageId, x: event.clientX, y: event.clientY };
    longPressed = false;
    clearTimeout(longPressTimer);
    longPressTimer = setTimeout(() => {
      longPressed = true;
      bubble.querySelector(".message-more-button")?.click();
      if (navigator.vibrate) navigator.vibrate(18);
    }, 520);
  });
  host.addEventListener("pointermove", event => {
    if (start && (Math.abs(event.clientX - start.x) > 12 || Math.abs(event.clientY - start.y) > 12)) {
      clearTimeout(longPressTimer);
    }
  });
  host.addEventListener("pointerup", event => {
    clearTimeout(longPressTimer);
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!longPressed && dx > 65 && Math.abs(dy) < 55) {
      const bubble = host.querySelector('[data-message-id="' + CSS.escape(start.id) + '"]');
      bubble?.querySelector('[data-chat-action="reply"]')?.click();
    }
    start = null;
  });
  host.addEventListener("pointercancel", () => { clearTimeout(longPressTimer); start = null; });
  host.addEventListener("dblclick", async event => {
    const bubble = event.target.closest("[data-message-id]");
    if (!bubble) return;
    try { await onReact(bubble.dataset.messageId, "❤️"); }
    catch (error) { toast(error.message || "Reaction could not be added."); }
  });
  host.addEventListener("contextmenu", event => {
    const bubble = event.target.closest("[data-message-id]");
    if (!bubble) return;
    event.preventDefault();
    onReact(bubble.dataset.messageId, null);
  });

  return Object.freeze({ handleAction });
}
