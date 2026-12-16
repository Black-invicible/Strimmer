import { describe, expect, it } from "vitest";
import { validatePostBody } from "./post";

describe("validatePostBody", () => {
  it("rejects empty posts", () => {
    expect(validatePostBody("   ")).toBe("Write something before publishing.");
  });

  it("accepts ordinary text", () => {
    expect(validatePostBody("A new chapter begins.")).toBeNull();
  });

  it("enforces the database 5,000 character limit", () => {
    expect(validatePostBody("x".repeat(5001))).toContain("5,000");
  });
});
