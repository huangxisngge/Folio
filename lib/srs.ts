import type { Mastery, ReviewRating, Vocabulary } from "@/lib/types";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface SrsUpdate {
  mastery: Mastery;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  reviewDueAt: number;
  lastRating: ReviewRating;
  lastReviewedAt: number;
  updatedAt: number;
}

export function scheduleReview(
  vocabulary: Pick<
    Vocabulary,
    "repetitions" | "intervalDays" | "easeFactor"
  >,
  rating: ReviewRating,
  now = Date.now(),
): SrsUpdate {
  let repetitions = vocabulary.repetitions;
  let intervalDays = vocabulary.intervalDays;
  let easeFactor = vocabulary.easeFactor;
  let mastery: Mastery;
  let dueAt = now + DAY_MS;

  if (rating === "forgot") {
    repetitions = 0;
    intervalDays = 1;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
    mastery = 0;
    dueAt = now + 10 * 60 * 1000;
  } else if (rating === "fuzzy") {
    intervalDays =
      repetitions === 0
        ? 1
        : repetitions === 1
          ? 3
          : Math.max(intervalDays + 2, intervalDays * Math.min(easeFactor, 2.2));
    repetitions += 1;
    easeFactor = Math.max(1.3, easeFactor - 0.15);
    mastery = 1;
    dueAt = now + intervalDays * DAY_MS;
  } else {
    intervalDays =
      repetitions === 0
        ? 1
        : repetitions === 1
          ? 6
          : Math.max(6, intervalDays * easeFactor);
    repetitions += 1;
    easeFactor = Math.min(2.8, easeFactor + 0.1);
    mastery = 2;
    dueAt = now + intervalDays * DAY_MS;
  }

  return {
    mastery,
    repetitions,
    intervalDays: Math.round(intervalDays * 10) / 10,
    easeFactor: Math.round(easeFactor * 100) / 100,
    reviewDueAt: Math.round(dueAt),
    lastRating: rating,
    lastReviewedAt: now,
    updatedAt: now,
  };
}

export function isDue(vocabulary: Vocabulary, now = Date.now()): boolean {
  return vocabulary.reviewDueAt <= now;
}

export function nextReviewLabel(vocabulary: Vocabulary, now = Date.now()): string {
  const difference = vocabulary.reviewDueAt - now;
  if (difference <= 0) return "现在复习";
  const hours = Math.ceil(difference / (60 * 60 * 1000));
  if (hours < 24) return `${hours} 小时后`;
  const days = Math.ceil(hours / 24);
  return `${days} 天后`;
}

export function masteryLabel(mastery: Mastery): string {
  if (mastery === 2) return "已掌握";
  if (mastery === 1) return "模糊";
  return "待巩固";
}
