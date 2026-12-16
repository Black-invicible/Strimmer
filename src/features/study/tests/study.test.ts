import { describe, expect, it } from "vitest";
import { filterStudyResources, getStudySummary, type StudyProgress } from "../domain/study";
import type { MarketplaceCreation } from "../../marketplace/domain/marketplace";

const resources = [
  { id: "book-1", category: "Ebooks", title: "Learning Design", description: "Design foundations", creator: { id: "c1", display_name: "Ada", username: "ada", avatar_url: null } },
  { id: "story-1", category: "Stories", title: "A Story of Code", description: "A beginner coding guide", creator: { id: "c2", display_name: "Tunde", username: "tunde", avatar_url: null } },
  { id: "art-1", category: "Art", title: "Poster", description: "An artwork", creator: { id: "c3", display_name: "Mira", username: "mira", avatar_url: null } },
] as unknown as MarketplaceCreation[];

const progress: StudyProgress[] = [
  { id: "p1", user_id: "u1", creation_id: "book-1", status: "completed", progress_percent: 100, last_opened_at: null, completed_at: "2026-12-16T00:00:00Z", created_at: "", updated_at: "" },
  { id: "p2", user_id: "u1", creation_id: "story-1", status: "in_progress", progress_percent: 0, last_opened_at: null, completed_at: null, created_at: "", updated_at: "" },
];

describe("Study resource library", () => {
  it("only includes ebooks and stories", () => {
    expect(filterStudyResources(resources, [], "All", "").map((item) => item.id)).toEqual(["book-1", "story-1"]);
  });
  it("filters by learner status", () => {
    expect(filterStudyResources(resources, progress, "Completed", "").map((item) => item.id)).toEqual(["book-1"]);
    expect(filterStudyResources(resources, progress, "In progress", "").map((item) => item.id)).toEqual(["story-1"]);
  });
  it("searches resource metadata and creator names", () => {
    expect(filterStudyResources(resources, [], "All", "tunde").map((item) => item.id)).toEqual(["story-1"]);
    expect(filterStudyResources(resources, [], "All", "coding").map((item) => item.id)).toEqual(["story-1"]);
  });
  it("ignores leading and trailing spaces in searches", () => {
    expect(filterStudyResources(resources, [], "All", "  learning design  ").map((item) => item.id)).toEqual(["book-1"]);
  });
  it("summarizes started and completed resources", () => {
    expect(getStudySummary(progress)).toEqual({ started: 2, completed: 1, inProgress: 1 });
  });
});
