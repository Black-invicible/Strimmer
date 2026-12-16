import { describe, expect, it } from "vitest";
import {
  ACCOUNT_CATEGORY_OPTIONS,
  getAccountCategoryCapabilities,
  getActiveAccountBadges,
  type AccountCategoryApplication,
} from "./account-category";

const application = (category: AccountCategoryApplication["category"], status: AccountCategoryApplication["status"]): AccountCategoryApplication => ({
  id: category,
  category,
  display_label: category,
  status,
  details: {},
  is_primary: false,
  submitted_at: "2026-12-16T00:00:00.000Z",
  reviewed_at: status === "pending" ? null : "2026-12-16T00:00:00.000Z",
});

describe("Strimmer account categories", () => {
  it("matches the ten categories already supported by the live database", () => {
    expect(ACCOUNT_CATEGORY_OPTIONS.map((item) => item.value)).toEqual([
      "study_kids", "study_teenager", "study_youth", "study_adult",
      "business_upcoming", "business_uprising", "religion", "artist", "creator", "organization",
    ]);
  });

  it("does not grant category indicators to pending applications", () => {
    const result = getAccountCategoryCapabilities([application("creator", "pending"), application("artist", "rejected")]);
    expect(result.canUseCreatorTools).toBe(false);
    expect(result.canUseArtistTools).toBe(false);
  });

  it("recognises only approved business identities", () => {
    expect(getAccountCategoryCapabilities([application("business_upcoming", "active")]).canUseBusinessTools).toBe(true);
    expect(getAccountCategoryCapabilities([application("business_uprising", "suspended")]).canUseBusinessTools).toBe(false);
  });

  it("returns public badge labels only for active categories", () => {
    expect(getActiveAccountBadges([
      { category: "creator", status: "active", display_label: "Creator" },
      { category: "artist", status: "pending", display_label: "Artist" },
    ])).toEqual(["Creator"]);
  });
});
