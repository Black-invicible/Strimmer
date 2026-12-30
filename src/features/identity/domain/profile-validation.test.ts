import { describe, expect, it } from "vitest";
import { validateProfile } from "./profile-validation";
import type { ProfileFormValues } from "./profile";

const validProfile: ProfileFormValues = {
  username: "black_creator",
  displayName: "Black Creator",
  bio: "Artist and creator on Strimmer.",
  isBusiness: false,
  businessName: "",
  businessCategory: "",
  businessDescription: "",
  businessPhone: "",
  businessWebsite: "",
  address: "",
};

describe("validateProfile", () => {
  it("accepts a valid personal profile", () => {
    expect(validateProfile(validProfile)).toBeNull();
  });

  it("rejects usernames that are too short or contain invalid characters", () => {
    expect(validateProfile({ ...validProfile, username: "ab" })).toMatch(/Username/);
    expect(validateProfile({ ...validProfile, username: "bad name" })).toMatch(/Username/);
  });

  it("rejects an empty business name when business mode is enabled", () => {
    expect(validateProfile({ ...validProfile, isBusiness: true })).toMatch(/business or organisation name/);
  });

  it("accepts a business profile with a name and valid website", () => {
    expect(validateProfile({
      ...validProfile,
      isBusiness: true,
      businessName: "Black Organization",
      businessWebsite: "https://blackorganization.org",
    })).toBeNull();
  });

  it("rejects an invalid website protocol", () => {
    expect(validateProfile({ ...validProfile, businessWebsite: "javascript:alert(1)" })).toMatch(/http/);
  });

  it("rejects bios longer than 280 characters", () => {
    expect(validateProfile({ ...validProfile, bio: "x".repeat(281) })).toMatch(/280/);
  });
});
