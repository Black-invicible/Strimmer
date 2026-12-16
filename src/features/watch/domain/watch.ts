import type { MarketplaceCreation } from "../../marketplace/domain/marketplace";

export type WatchMediaKind = "All" | "Audio" | "Music";
export type WatchMediaItem = Pick<MarketplaceCreation, "id" | "category" | "title" | "description" | "creator">;

export function filterWatchMedia<T extends WatchMediaItem>(items: T[], kind: WatchMediaKind, query: string): T[] {
  const search = query.trim().toLocaleLowerCase();
  return items.filter((item) => {
    if (item.category !== "Audio" && item.category !== "Music") return false;
    const matchesKind = kind === "All" || item.category === kind;
    const matchesSearch = !search || [
      item.title,
      item.description,
      item.creator.display_name,
      item.creator.username ?? "",
    ].some((value) => value.toLocaleLowerCase().includes(search));
    return matchesKind && matchesSearch;
  });
}
