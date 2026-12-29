import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://strimmer.blackorganization.org",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const OFFICIAL_KNOWLEDGE = `
STRIMMER is a social, creative, learning and commerce platform developed by Black Organization. Its official website is https://strimmer.blackorganization.org. The product is built around one connected member account and a unified social experience.

CORE AREAS:
- Home/feed: members publish text, images and videos; posts and profiles are interactive.
- Discover: find other Strimmer members and creators.
- Messages: private direct conversations, media, voice notes, reactions, stickers, saved messages and voice/video calling.
- Status: temporary status updates with reactions and comments.
- Strimmer Shorts: short-form vertical videos.
- Go Live: live video sessions with chat and audience interaction.
- Strimmer Movies and Watch: video and listening experiences.
- STM Store: stories and creative works; creators can publish chapters and set free or paid access where enabled.
- Marketplace: discover and purchase listed products and services.
- Auctions: timed creative-art auctions and bidding.
- Creator Studio: creator tools and content management.
- Wallet: view eligible balances and wallet activity; payment availability depends on configured payment methods.
- Study: learning courses, topics and progress.
- Personal Cards: shareable digital identity/contact cards.
- Profile and account settings: profile information, themes, account identity and security options.
- Notifications: account and platform activity alerts.
- Feedback: send feedback to the Strimmer team.
- Analyzer: the renamed Strimmer AI experience for Strimmer guidance, personal AI, goal coaching, post planning, prayer reminders and Bible-verse guidance.
- Strimmer Bible: a 66-book King James Version reader with chapter navigation. Games includes a Bible knowledge quiz.

GUIDANCE:
- Explain steps clearly and avoid claiming a feature is available if the user's screen or account does not show it.
- Payment, payout and paid-content availability depends on the relevant checkout and account setup. Never claim a payment succeeded without an in-app confirmation.
- Never ask users for passwords, one-time codes, payment card numbers, API keys, or recovery secrets.
- Do not invent support contact details, prices, feature availability, policy terms, or release dates.
- If the exact answer is not in this knowledge context, say so and guide the user to in-app Settings or Feedback rather than guessing.
- Strimmer is developed by Black Organization and its companies.
`;

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function extractOutputText(payload: any): string {
  if (typeof payload?.output_text === "string" && payload.output_text.trim()) return payload.output_text.trim();
  const chunks: string[] = [];
  for (const item of payload?.output || []) {
    if (item?.type !== "message") continue;
    for (const part of item?.content || []) {
      if (part?.type === "output_text" && typeof part.text === "string") chunks.push(part.text);
    }
  }
  return chunks.join("\n").trim();
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed." });

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token) return json(401, { error: "Sign in to use Strimmer AI." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const groqKey = Deno.env.get("GROQ_API_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceKey) return json(503, { error: "Strimmer AI server configuration is incomplete." });
  if (!groqKey) return json(503, { error: "Strimmer AI is installed, but its Groq provider key has not been configured yet. The administrator must add GROQ_API_KEY to Supabase Edge Function secrets." });

  try {
    const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) return json(401, { error: "Your Strimmer session is invalid. Sign in again." });
    const userId = authData.user.id;
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

    const body = await req.json().catch(() => ({}));
    const mode = body?.mode === "personal" ? "personal" : "official";
    const message = String(body?.message || "").trim();
    const conversationId = typeof body?.conversation_id === "string" ? body.conversation_id : null;
    if (!message || message.length > 4000) return json(400, { error: "Enter a message between 1 and 4,000 characters." });

    if (body?.task === "status_assist") {
      const instructions = "You are Strimmer AI, the writing and creativity assistant inside Strimmer Status Studio. Help members turn their own ideas into clear, expressive, engaging status updates. Preserve the author's intent, do not invent facts, avoid manipulative engagement bait, and keep the ready-to-post version under 500 characters. Return clearly labelled sections: IMPROVED VERSION, WHY IT WORKS, OPTIONAL ALTERNATIVE. Be supportive and practical.";
      const aiResponse = await fetch("https://api.groq.com/openai/v1/responses", {
        method: "POST",
        headers: { "Authorization": "Bearer " + groqKey, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "openai/gpt-oss-20b", instructions, input: [{ role: "user", content: message }], max_output_tokens: 700 })
      });
      const aiPayload = await aiResponse.json().catch(() => ({}));
      if (!aiResponse.ok) return json(502, { error: aiPayload?.error?.message || "Strimmer AI could not analyse this status." });
      const reply = extractOutputText(aiPayload);
      if (!reply) return json(502, { error: "Strimmer AI returned an empty analysis. Please try again." });
      return json(200, { reply, task: "status_assist" });
    }

    let profile: any = null;
    if (mode === "personal") {
      const { data, error } = await admin.from("strimmer_ai_profiles").select("*").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      profile = data;
      if (profile?.is_enabled === false) return json(403, { error: "Your personal AI is currently turned off. Enable it in My AI Studio." });
    }

    let conversation: any = null;
    if (conversationId) {
      const { data, error } = await admin.from("strimmer_ai_conversations").select("*").eq("id", conversationId).eq("user_id", userId).maybeSingle();
      if (error) throw error;
      if (!data || data.assistant_type !== mode) return json(404, { error: "That AI conversation could not be found." });
      conversation = data;
    } else {
      const { data, error } = await admin.from("strimmer_ai_conversations").insert({
        user_id: userId, assistant_type: mode, title: message.slice(0, 58), messages: []
      }).select("*").single();
      if (error) throw error;
      conversation = data;
    }

    const history = Array.isArray(conversation.messages) ? conversation.messages.slice(-18) : [];
    const instructions = mode === "official"
      ? "You are Analyzer, Strimmer’s built-in AI assistant. Help members understand Strimmer and also support practical personal goals, content planning, focus, prayer routines and Bible study. For Bible requests, provide a relevant verse with its book, chapter and verse reference; do not invent quotations or references, and encourage checking the Strimmer Bible text. Help users plan posts and achievable goals without promising outcomes. Give thoughtful, respectful spiritual encouragement without pretending to be a religious authority. Do not claim to access a user's account or change settings. Never ask for credentials or payment secrets. If a Strimmer-specific answer is not in the verified context, be honest and direct the member to in-app Feedback or Settings.\n\n" + OFFICIAL_KNOWLEDGE
      : "You are " + String(profile?.ai_name || "My AI") + ", the personal AI assistant configured by a Strimmer member. You are not the account owner and must never pretend to be them. When appropriate, clearly identify yourself as their AI assistant. Share only the member-provided public context below. Do not invent personal details, promises, prices, commitments, availability, or opinions. If asked for a decision or sensitive action, say the owner must confirm personally. Never request passwords, verification codes, or payment details.\nPersonality: " + String(profile?.tone || "friendly") + ".\nAbout the owner (user-approved context): " + String(profile?.about_user || "No additional information has been provided.") + "\nOwner's instructions: " + String(profile?.instructions || "Be helpful, respectful and do not make commitments on the owner's behalf.") + "\n";
    const input = [
      ...history.filter((item: any) => (item?.role === "user" || item?.role === "assistant") && typeof item?.content === "string").map((item: any) => ({ role: item.role, content: item.content.slice(0, 4000) })),
      { role: "user", content: message }
    ];

    const aiResponse = await fetch("https://api.groq.com/openai/v1/responses", {
      method: "POST",
      headers: { "Authorization": "Bearer " + groqKey, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "openai/gpt-oss-20b", instructions, input, max_output_tokens: 900 })
    });
    const aiPayload = await aiResponse.json().catch(() => ({}));
    if (!aiResponse.ok) {
      const detail = aiPayload?.error?.message || "The AI provider could not complete this request.";
      return json(502, { error: detail });
    }
    const reply = extractOutputText(aiPayload);
    if (!reply) return json(502, { error: "The AI provider returned an empty response. Please try again." });

    const updatedMessages = [...history, { role: "user", content: message, created_at: new Date().toISOString() }, { role: "assistant", content: reply, created_at: new Date().toISOString() }].slice(-40);
    const { error: saveError } = await admin.from("strimmer_ai_conversations").update({
      messages: updatedMessages, updated_at: new Date().toISOString()
    }).eq("id", conversation.id).eq("user_id", userId);
    if (saveError) throw saveError;
    return json(200, { reply, conversation_id: conversation.id, assistant_type: mode });
  } catch (error) {
    console.error("strimmer-ai error", error);
    return json(500, { error: error instanceof Error ? error.message : "Strimmer AI encountered an unexpected error." });
  }
});
