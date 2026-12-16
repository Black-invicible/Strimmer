import type { Database } from "../../../core/database.types";

export type MarketplaceCategory = "All" | "Ebooks" | "Stories" | "Art" | "Audio" | "Music";
export type MarketplaceCreation = Database["public"]["Tables"]["creations"]["Row"] & {
  chapter_sale_enabled: boolean;
  creator: { id: string; display_name: string; username: string | null; avatar_url: string | null };
};

export interface MarketplacePurchase {
  id: string;
  amount: number;
  currency: string;
  status: string;
  paid_at: string | null;
  created_at: string;
  creation: Pick<Database["public"]["Tables"]["creations"]["Row"], "id" | "title" | "category" | "file_path" | "file_name" | "mime_type" | "chapter_sale_enabled"> | null;
}

export const MARKETPLACE_CATEGORIES: MarketplaceCategory[] = ["All", "Ebooks", "Stories", "Art", "Audio", "Music"];

export function filterMarketplaceCreations(
  items: MarketplaceCreation[],
  category: MarketplaceCategory,
  search: string,
  priceFilter: "all" | "free" | "paid",
): MarketplaceCreation[] {
  const query = search.trim().toLocaleLowerCase();
  return items.filter((item) => {
    const categoryMatches = category === "All" || item.category === category;
    const priceMatches = priceFilter === "all" || (priceFilter === "free" ? Number(item.price) === 0 : Number(item.price) > 0);
    const textMatches = !query || [item.title, item.description, item.creator.display_name, item.creator.username ?? ""]
      .some((value) => value.toLocaleLowerCase().includes(query));
    return categoryMatches && priceMatches && textMatches;
  });
}

export function formatNaira(value: number): string {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
}
