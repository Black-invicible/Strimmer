import { describe, expect, it } from "vitest";
import { filterMarketplaceCreations, formatNaira, type MarketplaceCreation } from "./marketplace";

const item = (overrides: Partial<MarketplaceCreation> = {}): MarketplaceCreation => ({
  id: "1", creator_id: "creator-1", title: "Lagos Stories", category: "Stories", description: "A collection of short stories",
  price: 0, status: "published", file_path: "creator-1/1/story.html", file_name: "story.html", file_size: 1024,
  mime_type: "text/html", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  cover_image_path: null, cover_image_name: null, review_status: "approved",
  creator: { id: "creator-1", display_name: "Black Author", username: "blackauthor", avatar_url: null },
  ...overrides,
});

describe("marketplace filtering", () => {
  const items = [item(), item({ id: "2", title: "Digital Art", category: "Art", price: 2500 })];
  it("filters by category", () => expect(filterMarketplaceCreations(items, "Art", "", "all")).toHaveLength(1));
  it("searches titles and creators without case sensitivity", () => expect(filterMarketplaceCreations(items, "All", "BLACK AUTHOR", "all")).toHaveLength(2));
  it("separates free and paid creations", () => {
    expect(filterMarketplaceCreations(items, "All", "", "free")).toHaveLength(1);
    expect(filterMarketplaceCreations(items, "All", "", "paid")).toHaveLength(1);
  });
  it("formats prices in Nigerian naira", () => expect(formatNaira(2500)).toContain("2,500"));
});
