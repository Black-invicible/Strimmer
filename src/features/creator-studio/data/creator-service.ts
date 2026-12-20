import { supabase } from "../../../core/lib/supabase";
import type { Database } from "../../../core/database.types";
import { validateCreationDraft, type CreationDraftInput, type CreationReviewStatus } from "../domain/creation";

const CREATIONS_BUCKET = "strimmer-creations";
const MIME_BY_EXTENSION: Record<string, string> = {
  epub: "application/epub+zip", pdf: "application/pdf", doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain", rtf: "text/rtf", html: "text/html", ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml",
  mp3: "audio/mpeg", mp2: "audio/mpeg", ogg: "audio/ogg", opus: "audio/opus", wav: "audio/wav", wave: "audio/wav", aac: "audio/aac", flac: "audio/flac", m4a: "audio/mp4", mp4: "audio/mp4", aif: "audio/aiff", aiff: "audio/aiff", amr: "audio/amr", "3gp": "audio/3gpp", "3g2": "audio/3gpp2", mid: "audio/midi", midi: "audio/midi", caf: "audio/x-caf", wma: "audio/x-ms-wma", ac3: "audio/ac3", ape: "audio/ape", mka: "audio/x-matroska",
};
type CreationRow = Database["public"]["Tables"]["creations"]["Row"];

export async function getMyCreations(creatorId: string): Promise<CreationRow[]> {
  const { data, error } = await supabase
    .from("creations")
    .select("*")
    .eq("creator_id", creatorId)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createCreationDraft(
  creatorId: string,
  input: CreationDraftInput,
  reviewStatus: CreationReviewStatus = "draft",
): Promise<CreationRow> {
  const validationError = validateCreationDraft(input);
  if (validationError) throw new Error(validationError);

  const creationId = crypto.randomUUID();
  const safeName = input.file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-100);
  const path = `${creatorId}/${creationId}/${safeName || "creation-file"}`;
  const extension = input.file.name.split(".").pop()?.toLowerCase() ?? "";
  const mimeType = MIME_BY_EXTENSION[extension];

  const { error: uploadError } = await supabase.storage
    .from(CREATIONS_BUCKET)
    .upload(path, input.file, { contentType: mimeType, cacheControl: "3600", upsert: false });
  if (uploadError) throw new Error(uploadError.message);

  const insert: Database["public"]["Tables"]["creations"]["Insert"] = {
    id: creationId,
    creator_id: creatorId,
    title: input.title.trim(),
    category: input.category,
    description: input.description.trim(),
    price: input.price,
    status: "draft",
    review_status: reviewStatus,
    file_path: path,
    file_name: input.file.name,
    file_size: input.file.size,
    mime_type: mimeType,
  };

  const { data, error } = await supabase.from("creations").insert(insert).select("*").single();
  if (error) {
    await supabase.storage.from(CREATIONS_BUCKET).remove([path]);
    throw new Error(error.message);
  }
  return data;
}

export async function deleteCreationDraft(creatorId: string, creation: CreationRow): Promise<void> {
  if (creation.status !== "draft") throw new Error("Only drafts can be deleted from Creator Studio.");
  const { error } = await supabase.from("creations").delete().eq("id", creation.id).eq("creator_id", creatorId);
  if (error) throw new Error(error.message);
  if (creation.file_path) {
    const { error: storageError } = await supabase.storage.from(CREATIONS_BUCKET).remove([creation.file_path]);
    if (storageError) throw new Error(`Draft deleted, but its file could not be removed: ${storageError.message}`);
  }
}


export type CreatorEarningsSummary = {
  total_sales: number;
  creator_earnings: number;
  platform_fees: number;
  paid_orders: number;
  reserved_payouts: number;
  available_balance: number;
};
export type CreatorPayoutProfile = { bank_name: string; account_name: string; account_last4: string; status: string } | null;
export type CreatorSale = {
  id: string; amount: number; currency: string; status: string; paid_at: string | null; created_at: string;
  creation: { title: string; category: string } | null;
};
export type CreatorPayoutRequest = {
  id: string; amount: number; currency: string; status: string; requested_at: string; processed_at: string | null; transfer_status: string | null;
};

export async function getCreatorEarningsSummary(): Promise<CreatorEarningsSummary> {
  const { data, error } = await supabase.rpc("strimmer_marketplace_earnings_summary");
  if (error) throw new Error(error.message);
  return data?.[0] ?? { total_sales: 0, creator_earnings: 0, platform_fees: 0, paid_orders: 0, reserved_payouts: 0, available_balance: 0 };
}

export async function getCreatorSales(creatorId: string): Promise<CreatorSale[]> {
  const { data, error } = await supabase.from("strimmer_marketplace_orders")
    .select("id,amount,currency,status,paid_at,created_at,creations(title,category)")
    .eq("seller_id", creatorId).order("created_at", { ascending: false }).limit(10);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as Array<CreatorSale & { creations: CreatorSale["creation"] }>)
    .map(({ creations, ...sale }) => ({ ...sale, creation: creations }));
}

export async function getCreatorPayoutProfile(creatorId: string): Promise<CreatorPayoutProfile> {
  const { data, error } = await supabase.from("strimmer_art_payout_profiles")
    .select("bank_name,account_name,account_last4,status").eq("user_id", creatorId).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function getCreatorPayoutRequests(creatorId: string): Promise<CreatorPayoutRequest[]> {
  const { data, error } = await supabase.from("strimmer_marketplace_payout_requests")
    .select("id,amount,currency,status,requested_at,processed_at,transfer_status")
    .eq("seller_id", creatorId).order("requested_at", { ascending: false }).limit(20);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function requestCreatorMarketplacePayout(amount: number): Promise<CreatorPayoutRequest> {
  const { data, error } = await supabase.rpc("strimmer_request_marketplace_payout", { p_amount: amount });
  if (error) throw new Error(error.message);
  return data as CreatorPayoutRequest;
}


export type CreatorAnalyticsPeriod = "7d" | "30d" | "90d" | "all";
export type CreatorProductPerformance = {
  creation_id: string;
  title: string;
  category: string;
  orders: number;
  gross_sales: number;
  creator_earnings: number;
  buyers: number;
  views: number;
  downloads: number;
};
export type CreatorDailyPerformance = { day: string; orders: number; gross_sales: number; creator_earnings: number };
export type CreatorAnalytics = {
  period: CreatorAnalyticsPeriod;
  total_orders: number;
  gross_sales: number;
  creator_earnings: number;
  unique_buyers: number;
  products: CreatorProductPerformance[];
  daily: CreatorDailyPerformance[];
  data_limited: boolean;
};

type AnalyticsOrder = {
  id: string;
  creation_id: string;
  buyer_id: string;
  amount: number;
  creator_net: number;
  paid_at: string | null;
  created_at: string;
  creations: { title: string; category: string } | null;
};

export async function getCreatorAnalytics(creatorId: string, period: CreatorAnalyticsPeriod): Promise<CreatorAnalytics> {
  const [ordersResult, contentResult] = await Promise.all([supabase.from("strimmer_marketplace_orders")
    .select("id,creation_id,buyer_id,amount,creator_net,paid_at,created_at,creations(title,category)")
    .eq("seller_id", creatorId).eq("status", "paid").not("paid_at", "is", null)
    .order("paid_at", { ascending: false }).limit(2000), supabase.rpc("strimmer_creator_creation_analytics", { p_period: period })]);
  if (ordersResult.error) throw new Error(ordersResult.error.message);
  // Keep sales reporting available before the event-tracking migration is applied.
  const rows = (ordersResult.data ?? []) as unknown as AnalyticsOrder[];
  const contentRows = contentResult.error ? [] : (contentResult.data ?? []);
  const now = Date.now();
  const windowMs = period === "7d" ? 7 * 86400000 : period === "30d" ? 30 * 86400000 : period === "90d" ? 90 * 86400000 : null;
  const filtered = rows.filter((row) => {
    if (!windowMs) return true;
    const timestamp = new Date(row.paid_at ?? row.created_at).getTime();
    return Number.isFinite(timestamp) && timestamp >= now - windowMs;
  });

  const products = new Map<string, CreatorProductPerformance>();
  const days = new Map<string, CreatorDailyPerformance>();
  const buyers = new Set<string>();
  let grossSales = 0;
  let creatorEarnings = 0;
  for (const row of filtered) {
    const amount = Number(row.amount) || 0;
    const net = Number(row.creator_net) || 0;
    const date = new Date(row.paid_at ?? row.created_at);
    const day = date.toISOString().slice(0, 10);
    grossSales += amount;
    creatorEarnings += net;
    buyers.add(row.buyer_id);

    const product = products.get(row.creation_id) ?? {
      creation_id: row.creation_id,
      title: row.creations?.title ?? "Deleted creation",
      category: row.creations?.category ?? "Creation",
      orders: 0, gross_sales: 0, creator_earnings: 0, buyers: 0, views: 0, downloads: 0,
    };
    product.orders += 1;
    product.gross_sales += amount;
    product.creator_earnings += net;
    products.set(row.creation_id, product);

    const daily = days.get(day) ?? { day, orders: 0, gross_sales: 0, creator_earnings: 0 };
    daily.orders += 1;
    daily.gross_sales += amount;
    daily.creator_earnings += net;
    days.set(day, daily);
  }
  for (const product of products.values()) {
    product.buyers = new Set(filtered.filter((row) => row.creation_id === product.creation_id).map((row) => row.buyer_id)).size;
  }
  for (const content of contentRows) {
    const product = products.get(content.creation_id) ?? {
      creation_id: content.creation_id, title: content.title, category: content.category,
      orders: 0, gross_sales: 0, creator_earnings: 0, buyers: 0, views: 0, downloads: 0,
    };
    product.views = Number(content.views) || 0;
    product.downloads = Number(content.downloads) || 0;
    products.set(content.creation_id, product);
  }
  return {
    period,
    total_orders: filtered.length,
    gross_sales: grossSales,
    creator_earnings: creatorEarnings,
    unique_buyers: buyers.size,
    products: [...products.values()].sort((a, b) => b.creator_earnings - a.creator_earnings),
    daily: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)).slice(-30),
    data_limited: rows.length === 2000,
  };
}


export type CreatorAudiencePeriod = "7d" | "30d" | "90d";
export type CreatorAudienceDaily = {
  day: string;
  follows: number;
  reactions: number;
  comments: number;
  posts: number;
};
export type CreatorAudienceInsights = {
  period: CreatorAudiencePeriod;
  total_followers: number;
  new_followers: number;
  previous_period_followers: number;
  public_posts: number;
  reactions: number;
  comments: number;
  engaged_audience: number;
  daily: CreatorAudienceDaily[];
};

export async function getCreatorAudienceInsights(period: CreatorAudiencePeriod): Promise<CreatorAudienceInsights> {
  const { data, error } = await supabase.rpc("strimmer_creator_audience_insights", { p_period: period });
  if (error) throw new Error(error.message);
  return data as unknown as CreatorAudienceInsights;
}
