import { describe, expect, it } from "vitest";
import { scheduleReview } from "@/lib/srs";

const NOW = new Date("2026-11-17T08:00:00.000Z").getTime();
const base = {
  repetitions: 1,
  intervalDays: 3,
  easeFactor: 2.5,
};

describe("scheduleReview", () => {
  it("returns a forgotten word in ten minutes and lowers ease", () => {
    const result = scheduleReview(base, "forgot", NOW);
    expect(result.mastery).toBe(0);
    expect(result.repetitions).toBe(0);
    expect(result.intervalDays).toBe(1);
    expect(result.easeFactor).toBe(2.3);
    expect(result.reviewDueAt).toBe(NOW + 10 * 60 * 1000);
  });

  it("gives a fuzzy word a short expanding interval", () => {
    const result = scheduleReview(base, "fuzzy", NOW);
    expect(result.mastery).toBe(1);
    expect(result.repetitions).toBe(2);
    expect(result.intervalDays).toBe(3);
    expect(result.easeFactor).toBe(2.35);
  });

  it("uses six days for the second successful review", () => {
    const result = scheduleReview(
      { repetitions: 1, intervalDays: 1, easeFactor: 2.5 },
      "mastered",
      NOW,
    );
    expect(result.mastery).toBe(2);
    expect(result.intervalDays).toBe(6);
    expect(result.easeFactor).toBe(2.6);
    expect(result.reviewDueAt).toBe(NOW + 6 * 24 * 60 * 60 * 1000);
  });

  it("never lowers ease below 1.3", () => {
    const result = scheduleReview(
      { repetitions: 2, intervalDays: 4, easeFactor: 1.3 },
      "fuzzy",
      NOW,
    );
    expect(result.easeFactor).toBe(1.3);
  });
});
