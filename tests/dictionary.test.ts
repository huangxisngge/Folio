import { describe, expect, it } from "vitest";
import { lookupWord } from "@/lib/dictionary";

describe("bilingual dictionary", () => {
  it("returns a Chinese gloss for a common word", async () => {
    const result = await lookupWord("lesson");
    expect(result.chinese).toContain("课");
    expect(result.phonetic).toBeTruthy();
    expect(result.definitions.length).toBeGreaterThan(0);
    expect(result.found).toBe(true);
  });

  it("keeps curated Chinese context notes ahead of the generic dictionary", async () => {
    const result = await lookupWord("deliberate");
    expect(result.chinese).toContain("有意");
    expect(result.found).toBe(true);
  });
});
