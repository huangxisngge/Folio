import { describe, expect, it } from "vitest";
import {
  calculateDifficulty,
  difficultyLabel,
  readingMinutes,
} from "@/lib/difficulty";

describe("calculateDifficulty", () => {
  it("produces a stable score and a level between one and five", () => {
    const result = calculateDifficulty(
      "Reading with attention improves comprehension. A deliberate reader uses context to understand unfamiliar vocabulary.",
    );
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(1);
    expect(result.level).toBeGreaterThanOrEqual(1);
    expect(result.level).toBeLessThanOrEqual(5);
  });

  it("uses mastered words when a personal vocabulary set is supplied", () => {
    const text =
      "Cognitive consistency supports meaningful vocabulary retention and deliberate retrieval.";
    const base = calculateDifficulty(text);
    const personal = calculateDifficulty(
      text,
      new Set([
        "cognitive",
        "consistency",
        "supports",
        "meaningful",
        "vocabulary",
        "retention",
        "deliberate",
        "retrieval",
      ]),
    );
    expect(personal.score).toBeLessThan(base.score);
  });

  it("maps levels to CEFR-like labels", () => {
    expect(difficultyLabel(1)).toBe("A2");
    expect(difficultyLabel(5)).toBe("C2");
  });

  it("estimates at least one minute for short text", () => {
    expect(readingMinutes("A very short article.")).toBe(1);
  });
});
