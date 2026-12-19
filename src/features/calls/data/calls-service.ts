import { supabase } from "../../../core/lib/supabase";

const db = supabase as any;

export type CallKind = "audio" | "video";
export type CallSession = {
  id: string;
  conversation_id: string;
  caller_id: string;
  callee_id: string;
  call_type: CallKind;
  status: "ringing" | "accepted" | "declined" | "missed" | "ended" | "cancelled";
  created_at: string;
  answered_at: string | null;
  ended_at: string | null;
  ended_by: string | null;
  duration_seconds: number | null;
};
export type CallSignal = {
  id: string;
  call_id: string;
  sender_id: string;
  recipient_id: string;
  signal_type: "offer" | "answer" | "ice-candidate" | "hangup";
  payload: Record<string, unknown>;
  created_at: string;
};

export async function createDirectCall(conversationId: string, callerId: string, calleeId: string, callType: CallKind) {
  if (!conversationId || !callerId || !calleeId || callerId === calleeId) throw new Error("Choose a valid Strimmer conversation.");
  const { data, error } = await db.from("strimmer_calls")
    .insert({ conversation_id: conversationId, caller_id: callerId, callee_id: calleeId, call_type: callType })
    .select("*").single();
  if (error) throw error;
  return data as CallSession;
}
export async function getCall(callId: string) {
  const { data, error } = await db.from("strimmer_calls").select("*").eq("id", callId).single();
  if (error) throw error;
  return data as CallSession;
}
export async function updateCall(callId: string, values: Record<string, unknown>) {
  const { data, error } = await db.from("strimmer_calls").update(values).eq("id", callId).select("*").single();
  if (error) throw error;
  return data as CallSession;
}
export async function sendCallSignal(callId: string, senderId: string, recipientId: string, type: CallSignal["signal_type"], payload: Record<string, unknown> = {}) {
  const { error } = await db.from("strimmer_call_signals").insert({
    call_id: callId, sender_id: senderId, recipient_id: recipientId, signal_type: type, payload
  });
  if (error) throw error;
}
export async function getCallSignals(callId: string) {
  const { data, error } = await db.from("strimmer_call_signals").select("*").eq("call_id", callId).order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as CallSignal[];
}
export async function addCallMessage(conversationId: string, senderId: string, callId: string, callType: CallKind) {
  const base = window.location.origin;
  const label = callType === "video" ? "video" : "audio";
  const body = `📞 ${label === "video" ? "Video" : "Audio"} call started · Join call: ${base}/calls/${callId}`;
  const { error } = await db.from("direct_messages").insert({
    conversation_id: conversationId, sender_id: senderId, body, message_type: "text",
    client_message_id: crypto.randomUUID()
  });
  if (error) throw error;
}
