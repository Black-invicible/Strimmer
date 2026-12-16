// Messaging data layer. Uses Strimmer's existing direct-message tables.
export function createMessagingService(db) {
  if (!db) throw new Error("Messaging requires the shared Supabase client.");
  const data = async (query) => {
    const result = await query;
    if (result.error) throw result.error;
    return result.data;
  };

  async function getOrCreateConversation(viewerId, otherUserId) {
    if (!viewerId || !otherUserId || viewerId === otherUserId) {
      throw new Error("Choose another signed-in Strimmer member.");
    }
    const [user_a, user_b] = [viewerId, otherUserId].sort();
    const existing = await data(db.from("direct_conversations").select("*")
      .eq("user_a", user_a).eq("user_b", user_b).maybeSingle());
    if (existing) return existing;
    const created = await db.from("direct_conversations")
      .insert({ user_a, user_b }).select().single();
    if (!created.error) return created.data;
    if (created.error.code !== "23505") throw created.error;
    return data(db.from("direct_conversations").select("*")
      .eq("user_a", user_a).eq("user_b", user_b).single());
  }

  async function getInbox(viewerId) {
    if (!viewerId) return { conversations: [], profiles: new Map(), latestMessages: new Map() };
    // Separate participant queries are more reliable across PostgREST clients
    // than a combined OR expression, while RLS still limits rows to this viewer.
    const [asUserA, asUserB] = await Promise.all([
      data(db.from("direct_conversations").select("*").eq("user_a", viewerId)),
      data(db.from("direct_conversations").select("*").eq("user_b", viewerId))
    ]);
    const conversations = [...new Map(
      [...(asUserA || []), ...(asUserB || [])].map(row => [row.id, row])
    ).values()].sort((a, b) => {
      const aTime = a.last_message_at ? new Date(a.last_message_at).getTime() : 0;
      const bTime = b.last_message_at ? new Date(b.last_message_at).getTime() : 0;
      return bTime - aTime;
    });
    if (!conversations.length) return { conversations, profiles: new Map(), latestMessages: new Map() };
    const otherIds = [...new Set(conversations.map(c => c.user_a === viewerId ? c.user_b : c.user_a))];
    const [profileRows, messageRows] = await Promise.all([
      data(db.from("profiles").select("id,username,display_name,avatar_url,is_business,business_name,business_category").in("id", otherIds)),
      data(db.from("direct_messages").select("id,conversation_id,sender_id,body,message_type,created_at,read_at")
        .in("conversation_id", conversations.map(c => c.id))
        .order("created_at", { ascending: false }).limit(300))
    ]);
    const profiles = new Map((profileRows || []).map(p => [p.id, p]));
    const latestMessages = new Map();
    (messageRows || []).forEach(m => { if (!latestMessages.has(m.conversation_id)) latestMessages.set(m.conversation_id, m); });
    return { conversations, profiles, latestMessages };
  }

  async function listMessages(conversationId, search = "") {
    if (!conversationId) return [];
    let query = db.from("direct_messages").select("*").eq("conversation_id", conversationId)
      .order("created_at", { ascending: true }).limit(150);
    if (search) query = query.ilike("body", "%" + search + "%");
    return (await data(query)) || [];
  }

  async function getMessagesByIds(messageIds) {
    if (!messageIds?.length) return [];
    return (await data(db.from("direct_messages")
      .select("id,body,message_type,deleted_at,created_at")
      .in("id", messageIds))) || [];
  }

  async function getMessage(messageId, conversationId) {
    if (!messageId || !conversationId) return null;
    return data(db.from("direct_messages").select("*").eq("id", messageId)
      .eq("conversation_id", conversationId).maybeSingle());
  }

  async function sendMessageRecord(payload) {
    if (!payload?.conversation_id || !payload?.sender_id || !String(payload.body || "").trim()) {
      throw new Error("A conversation, sender and message content are required.");
    }
    return data(db.from("direct_messages").upsert(payload, {
      onConflict: "client_message_id", ignoreDuplicates: true
    }));
  }

  async function markDelivered(messageIds, timestamp = new Date().toISOString()) {
    if (!messageIds?.length) return;
    return data(db.from("direct_messages").update({ delivered_at: timestamp }).in("id", messageIds));
  }

  async function markRead(messageIds, timestamp = new Date().toISOString()) {
    if (!messageIds?.length) return;
    return data(db.from("direct_messages").update({ read_at: timestamp }).in("id", messageIds));
  }

  async function getReactions(messageIds) {
    if (!messageIds?.length) return [];
    return (await data(db.from("direct_message_reactions")
      .select("message_id,user_id,reaction").in("message_id", messageIds))) || [];
  }

  async function getStars(userId, messageIds) {
    if (!userId || !messageIds?.length) return [];
    return (await data(db.from("direct_message_stars").select("message_id")
      .eq("user_id", userId).in("message_id", messageIds))) || [];
  }

  async function toggleReaction(messageId, userId, reaction) {
    if (!messageId || !userId || !reaction) throw new Error("A message and reaction are required.");
    return data(db.from("direct_message_reactions")
      .upsert({ message_id: messageId, user_id: userId, reaction }, { onConflict: "message_id,user_id" }));
  }

  async function listSavedMessages(userId, conversationId) {
    if (!userId || !conversationId) return [];
    return (await data(db.from("direct_message_stars").select("message_id,created_at")
      .eq("user_id", userId).eq("conversation_id", conversationId)
      .order("created_at", { ascending: false }).limit(100))) || [];
  }

  async function toggleSavedMessage(userId, messageId, conversationId) {
    if (!userId || !messageId || !conversationId) throw new Error("A message and conversation are required.");
    const existing = await data(db.from("direct_message_stars").select("message_id")
      .eq("user_id", userId).eq("message_id", messageId).maybeSingle());
    if (existing) return data(db.from("direct_message_stars").delete()
      .eq("user_id", userId).eq("message_id", messageId));
    return data(db.from("direct_message_stars").insert({
      user_id: userId, message_id: messageId, conversation_id: conversationId
    }));
  }

  async function editMessage(messageId, body) {
    if (!messageId || !String(body || "").trim()) throw new Error("Message text cannot be empty.");
    return data(db.from("direct_messages").update({
      body: String(body).trim(), edited_at: new Date().toISOString()
    }).eq("id", messageId));
  }

  async function deleteMessage(messageId) {
    if (!messageId) throw new Error("A message is required.");
    return data(db.from("direct_messages").update({
      body: "", deleted_at: new Date().toISOString()
    }).eq("id", messageId));
  }

  async function togglePin(messageId, pinned) {
    if (!messageId) throw new Error("A message is required.");
    return data(db.from("direct_messages").update({
      pinned_at: pinned ? null : new Date().toISOString()
    }).eq("id", messageId));
  }

  return Object.freeze({
    getOrCreateConversation, getInbox, listMessages, getMessage, getMessagesByIds, sendMessageRecord,
    markDelivered, markRead, getReactions, getStars, toggleReaction, listSavedMessages,
    toggleSavedMessage, editMessage, deleteMessage, togglePin
  });
}
