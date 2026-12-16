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
    const conversations = await data(db.from("direct_conversations").select("*")
      .or("user_a.eq." + viewerId + ",user_b.eq." + viewerId)
      .order("last_message_at", { ascending: false })) || [];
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

  return Object.freeze({ getOrCreateConversation, getInbox, listMessages, getMessage, sendMessageRecord });
}
