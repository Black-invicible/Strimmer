import { describe, expect, it } from "vitest";
import { filterWatchMedia, type WatchMediaItem } from "../domain/watch";

const items: WatchMediaItem[] = [
  { id: "music-1", category: "Music", title: "Midnight Roads", description: "Original instrumental", creator: { id: "c1", display_name: "Ada", username: "ada", avatar_url: null } },
  { id: "audio-1", category: "Audio", title: "Design Notes", description: "A creator talk", creator: { id: "c2", display_name: "Tunde", username: "tunde", avatar_url: null } },
  { id: "ebook-1", category: "Ebooks", title: "The Long Story", description: "A book", creator: { id: "c3", display_name: "Mira", username: "mira", avatar_url: null } },
];

describe("filterWatchMedia", () => {
  it("shows only audio and music in the all view", () => {
    expect(filterWatchMedia(items, "All", "").map((item) => item.id)).toEqual(["music-1", "audio-1"]);
  });

  it("filters by selected media category", () => {
    expect(filterWatchMedia(items, "Music", "").map((item) => item.id)).toEqual(["music-1"]);
  });

  it("searches titles, descriptions and creator names case-insensitively", () => {
    expect(filterWatchMedia(items, "All", "TUNDE").map((item) => item.id)).toEqual(["audio-1"]);
    expect(filterWatchMedia(items, "All", "instrumental").map((item) => item.id)).toEqual(["music-1"]);
  });

  it("returns an empty list when no media matches", () => {
    expect(filterWatchMedia(items, "Audio", "not found")).toEqual([]);
  });
});
