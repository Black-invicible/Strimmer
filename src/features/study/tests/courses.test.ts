import { describe, expect, it } from "vitest";
import { getCourseCompletionLabel, getCourseCompletionPercent } from "../domain/courses";

describe("Study course progress", () => {
  it("calculates rounded course completion percentage", () => {
    expect(getCourseCompletionPercent({ completed_lessons: 2, total_lessons: 3 })).toBe(67);
  });
  it("handles empty courses without dividing by zero", () => {
    expect(getCourseCompletionPercent({ completed_lessons: 0, total_lessons: 0 })).toBe(0);
  });
  it("clamps invalid completion values", () => {
    expect(getCourseCompletionPercent({ completed_lessons: 8, total_lessons: 4 })).toBe(100);
    expect(getCourseCompletionPercent({ completed_lessons: -1, total_lessons: 4 })).toBe(0);
  });
  it("formats learner progress", () => {
    expect(getCourseCompletionLabel({ completed_lessons: 2, total_lessons: 5 })).toBe("2 / 5 lessons completed");
  });
});
