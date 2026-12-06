import { describe, expect, it } from "vitest";
import {
  countTextParagraphs,
  reflowFlatText,
} from "@/lib/document-text";

describe("document text formatting", () => {
  it("reconstructs readable paragraphs from flat PDF text", () => {
    const text = [
      "Reading carefully helps learners retain vocabulary.",
      "A thoughtful reader notices context and asks questions.",
      "Reviewing saved words makes the learning durable.",
      "Digital tools should support attention rather than interrupt it.",
      "A good reading session ends with a short retrieval exercise.",
      "These small habits turn input into usable knowledge.",
    ].join(" ");
    const formatted = reflowFlatText(text, 2);
    expect(countTextParagraphs(formatted)).toBe(3);
    expect(formatted).toContain("\n\n");
  });

  it("leaves short text unchanged", () => {
    expect(reflowFlatText("A short lesson.", 3)).toBe("A short lesson.");
  });
});
