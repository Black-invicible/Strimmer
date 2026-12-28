import { supabase } from "../../../core/lib/supabase";
import type { Database } from "../../../core/database.types";
import type { MarketplaceCreation } from "../domain/marketplace";

type CreationRow = Database["public"]["Tables"]["creations"]["Row"];
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

export interface MarketplacePurchase {
  id: string;
  amount: number;
  currency: string;
  status: string;
  paid_at: string | null;
  created_at: string;
  creation: Pick<CreationRow, "id" | "title" | "category" | "file_path" | "file_name" | "mime_type" | "chapter_sale_enabled"> | null;
}

export async function getPublishedMarketplaceCreations(): Promise<MarketplaceCreation[]> {
  const { data, error } = await (supabase as any)
    .from("creations")
    .select("id,creator_id,title,category,description,price,status,file_path,file_name,file_size,mime_type,created_at,updated_at,cover_image_path,cover_image_name,review_status,chapter_sale_enabled,genre,author_name,love_count")
    .eq("status", "published")
    .eq("review_status", "approved")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as CreationRow[];
  if (rows.length === 0) return [];

  const creatorIds = [...new Set(rows.map((row) => row.creator_id))];
  const { data: profiles, error: profileError } = await supabase
    .from("profiles")
    .select("id,display_name,username,avatar_url")
    .in("id", creatorIds);
  if (profileError) throw new Error(profileError.message);

  const profileMap = new Map((profiles ?? []).map((profile) => [profile.id, profile as Pick<ProfileRow, "id" | "display_name" | "username" | "avatar_url">]));
  return rows.flatMap((row) => {
    const creator = profileMap.get(row.creator_id);
    return creator ? [{ ...row, creator }] : [];
  });
}

export async function getFreeCreationDownloadUrl(creationId: string, filePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from("strimmer-creations").createSignedUrl(filePath, 60);
  if (error) throw new Error(error.message);
  try { await recordCreationEvent(creationId, "download"); } catch { /* Tracking must never block a valid free download. */ }
  return data.signedUrl;
}

export async function initializeMarketplaceCheckout(creationId: string): Promise<{ alreadyPaid: boolean; orderId: string; amount: number; checkoutUrl?: string }> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw new Error(sessionError.message);
  if (!sessionData.session) throw new Error("Sign in before purchasing a creation.");

  const { data, error } = await supabase.functions.invoke("strimmer-art-payments", { body: { action: "initialize_marketplace", creation_id: creationId } });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(String(data.error));
  if (data?.already_paid) return { alreadyPaid: true, orderId: String(data.order_id), amount: 0 };
  if (!data?.order_id || !data?.checkout_url) throw new Error("Paystack split checkout could not be prepared.");
  return { alreadyPaid: false, orderId: String(data.order_id), amount: Number(data.amount || 0), checkoutUrl: String(data.checkout_url) };
}

export async function submitManualPaymentReceipt(
  target: { targetType: "marketplace" | "chapter"; targetId: string; amount: number },
  senderName: string,
  transferReference: string,
  file: File,
): Promise<void> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw new Error(sessionError.message);
  const user = sessionData.session?.user;
  if (!user) throw new Error("Sign in to submit a payment receipt.");
  const sender = senderName.trim();
  const reference = transferReference.trim();
  if (sender.length < 2 || sender.length > 120) throw new Error("Enter the name on the sending account.");
  if (reference.length < 3 || reference.length > 120) throw new Error("Enter a valid OPay transaction reference.");
  const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
  if (!file || !allowed.includes(file.type) || file.size <= 0 || file.size > 5 * 1024 * 1024) {
    throw new Error("Upload a JPG, PNG, WEBP or PDF receipt up to 5 MB.");
  }

  const { data: prior, error: priorError } = await (supabase as any)
    .from("strimmer_manual_payment_submissions")
    .select("id,status")
    .eq("target_type", target.targetType)
    .eq("target_id", target.targetId)
    .eq("buyer_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (priorError) throw new Error(priorError.message);
  if (prior?.status === "pending_review") throw new Error("Your receipt is already awaiting verification.");
  if (prior?.status === "approved") throw new Error("This payment has already been approved.");

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "receipt";
  const path = user.id + "/" + target.targetId + "/" + crypto.randomUUID() + "-" + safeName;
  const { error: uploadError } = await supabase.storage.from("strimmer-payment-receipts").upload(path, file, {
    contentType: file.type, upsert: false,
  });
  if (uploadError) throw new Error(uploadError.message);

  const { error: insertError } = await (supabase as any).from("strimmer_manual_payment_submissions").insert({
    target_type: target.targetType,
    target_id: target.targetId,
    buyer_id: user.id,
    amount: target.amount,
    currency: "NGN",
    sender_name: sender,
    transfer_reference: reference,
    receipt_path: path,
    status: "pending_review",
  });
  if (insertError) {
    await supabase.storage.from("strimmer-payment-receipts").remove([path]);
    throw new Error(insertError.message);
  }
}

export async function verifyMarketplacePayment(reference: string): Promise<{ verified: boolean; orderId?: string }> {
  const { data, error } = await supabase.functions.invoke("strimmer-art-payments", {
    body: { action: "verify_marketplace", reference },
  });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(String(data.error));
  if (!data?.verified) throw new Error("Paystack has not confirmed this payment yet.");
  return { verified: true, orderId: data.order_id ? String(data.order_id) : undefined };
}

export async function getMyMarketplacePurchases(): Promise<MarketplacePurchase[]> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw new Error(sessionError.message);
  if (!sessionData.session) throw new Error("Sign in to view your purchases.");
  const { data, error } = await supabase
    .from("strimmer_marketplace_orders")
    .select("id,amount,currency,status,paid_at,created_at,creations(id,title,category,file_path,file_name,mime_type)")
    .eq("buyer_id", sessionData.session.user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as Array<MarketplacePurchase & { creations: MarketplacePurchase["creation"] }>)
    .map(({ creations, ...order }) => ({ ...order, creation: creations }));
}

export async function getPurchasedCreationDownloadUrl(creationId: string, filePath: string, fileName: string): Promise<string> {
  const { data, error } = await supabase.storage.from("strimmer-creations")
    .createSignedUrl(filePath, 300, { download: fileName || true });
  if (error) throw new Error(error.message);
  try { await recordCreationEvent(creationId, "download"); } catch { /* Tracking must never block a verified purchase download. */ }
  return data.signedUrl;
}

function getAnalyticsSessionId(): string {
  const key = "strimmer-analytics-session";
  const existing = window.sessionStorage.getItem(key);
  if (existing) return existing;
  const created = crypto.randomUUID();
  window.sessionStorage.setItem(key, created);
  return created;
}

export async function recordCreationEvent(creationId: string, eventType: "view" | "download"): Promise<void> {
  const { error } = await supabase.rpc("strimmer_record_creation_event", {
    p_creation_id: creationId,
    p_event_type: eventType,
    p_session_id: getAnalyticsSessionId(),
  });
  if (error) throw new Error(error.message);
}
