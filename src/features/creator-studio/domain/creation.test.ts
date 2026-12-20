import { describe, expect, it } from "vitest";
import { formatFileSize, validateCreationDraft } from "./creation";

function fakeFile(name: string, size = 100): File {
  return { name, size, type: "application/octet-stream" } as File;
}

const base = { title: "My work", category: "Stories" as const, description: "A story", price: 0, file: fakeFile("story.html") };

describe("creation draft validation", () => {
  it("accepts HTML stories and PowerPoint presentations", () => {
    expect(validateCreationDraft(base)).toBeNull();
    expect(validateCreationDraft({ ...base, file: fakeFile("slides.pptx") })).toBeNull();
  });
  it("accepts common audio formats including M4A and Opus", () => {
    expect(validateCreationDraft({ ...base, category: "Audio", file: fakeFile("voice.m4a") })).toBeNull();
    expect(validateCreationDraft({ ...base, category: "Music", file: fakeFile("track.opus") })).toBeNull();
    expect(validateCreationDraft({ ...base, category: "Music", file: fakeFile("recording.aiff") })).toBeNull();
  });
  it("rejects unsupported category and file combinations", () => {
    expect(validateCreationDraft({ ...base, category: "Music", file: fakeFile("story.html") })).toContain("not supported");
  });
  it("rejects oversized files and negative prices", () => {
    expect(validateCreationDraft({ ...base, file: fakeFile("story.html", 50 * 1024 * 1024 + 1) })).toContain("50 MB");
    expect(validateCreationDraft({ ...base, price: -1 })).toContain("negative");
  });
  it("formats file sizes for creator listings", () => {
    expect(formatFileSize(1024 * 1024)).toBe("1.0 MB");
  });
});
