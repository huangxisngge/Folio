"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Brain,
  CheckCircle2,
  Eye,
  LoaderCircle,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { SpeechButton } from "@/components/speech-button";
import { getDb } from "@/lib/db";
import { formatRelativeDate, toLocalDateKey } from "@/lib/date";
import { nextReviewLabel, scheduleReview } from "@/lib/srs";
import type { ReviewRating, ReviewLog, Vocabulary } from "@/lib/types";

export default function ReviewPage() {
  const [revealedForId, setRevealedForId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [clock] = useState(() => Date.now());
  const db = typeof window === "undefined" ? null : getDb();
  const due = useLiveQuery(
    async () => {
      if (!db) return [];
      return db.vocabulary.where("reviewDueAt").belowOrEqual(Date.now()).toArray();
    },
    [db],
  );
  const allWords = useLiveQuery(
    () => (db ? db.vocabulary.toArray() : []),
    [db],
  );
  const logs = useLiveQuery(
    () => (db ? db.reviewLogs.toArray() : []),
    [db],
  );
  const current = due?.[0];
  const context = useLiveQuery(async () => {
    if (!db || !current) return null;
    const link = await db.articleVocabulary
      .where("vocabularyId")
      .equals(current.id)
      .first();
    if (!link) return null;
    const article = await db.articles.get(link.articleId);
    return { sentence: link.contextSentence, article };
  }, [db, current?.id]);

  useEffect(() => {
    if (!db || !current || current.chinese) return;
    void fetch(`/api/dictionary?word=${encodeURIComponent(current.word)}&v=2`)
      .then((response) => response.json())
      .then(async (data: Vocabulary & { found?: boolean }) => {
        if (!data.found || !data.chinese) return;
        await db.vocabulary.update(current.id, {
          phonetic: data.phonetic || current.phonetic,
          chinese: data.chinese,
          definitions: data.definitions?.length
            ? data.definitions
            : current.definitions,
          dictionarySource: "ECDICT (MIT) / WordNet 3.0 / CMU Pronouncing Dictionary",
          updatedAt: Date.now(),
        });
      })
      .catch(() => undefined);
  }, [db, current]);

  const today = toLocalDateKey();
  const reviewedToday = ((logs ?? []) as ReviewLog[]).filter(
    (log) => toLocalDateKey(new Date(log.reviewedAt)) === today,
  ).length;
  const futureWords = ((allWords ?? []) as Vocabulary[])
    .filter((word) => word.reviewDueAt > clock)
    .sort((a, b) => a.reviewDueAt - b.reviewDueAt);

  async function rate(rating: ReviewRating) {
    if (!db || !current || busy) return;
    setBusy(true);
    const update = scheduleReview(current, rating);
    try {
      await db.transaction("rw", db.vocabulary, db.reviewLogs, async () => {
        await db.vocabulary.update(current.id, update as Partial<Vocabulary>);
        await db.reviewLogs.add({
          vocabularyId: current.id,
          articleId: context?.article?.id,
          rating,
          previousInterval: current.intervalDays,
          nextInterval: update.intervalDays,
          reviewedAt: Date.now(),
        });
      });
      setRevealedForId(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-wrap">
      <div className="page-topline justify-end">
        <Link className="button button-secondary" href="/vocabulary">
          查看全部生词
        </Link>
      </div>

      <div className="review-shell">
        <section className="surface flashcard">
          {due === undefined ? (
            <LoaderCircle className="animate-spin" size={23} />
          ) : current ? (
            <div className="w-full">
              <div className="mb-5 flex items-center justify-center gap-2 text-[9px] uppercase tracking-[0.14em] text-[#8b9089]">
                <Brain size={13} /> 在当前语境中回忆
              </div>
              <h2 className="flashcard-word">{current.word}</h2>
              <p className="flashcard-phonetic">
                {current.phonetic ? `/${current.phonetic}/` : "本地词典词条"}
              </p>
              <div className="mt-3">
                <SpeechButton text={current.word} label="听发音" />
              </div>
              {context?.sentence && (
                <blockquote className="flashcard-context">
                  “{context.sentence}”
                </blockquote>
              )}

              {revealedForId === current.id ? (
                <div className="reveal-box">
                  <h3>{current.chinese || current.definitions[0]?.meaning}</h3>
                  {current.chinese && current.definitions[0]?.meaning && (
                    <p>{current.definitions[0].meaning}</p>
                  )}
                  {current.definitions[0]?.examples[0] && (
                    <p className="text-[12px] italic">
                      “{current.definitions[0].examples[0]}”
                    </p>
                  )}
                </div>
              ) : (
                <button
                  className="button button-secondary mt-6"
                  onClick={() => setRevealedForId(current.id)}
                  type="button"
                >
                  <Eye size={15} /> 揭晓释义
                </button>
              )}

              {revealedForId === current.id && (
                <div className="rating-row">
                  <button
                    className="rating-button forgot"
                    disabled={busy}
                    onClick={() => void rate("forgot")}
                    type="button"
                  >
                    <RotateCcw size={16} />
                    忘记
                  </button>
                  <button
                    className="rating-button fuzzy"
                    disabled={busy}
                    onClick={() => void rate("fuzzy")}
                    type="button"
                  >
                    <Sparkles size={16} />
                    模糊
                  </button>
                  <button
                    className="rating-button mastered"
                    disabled={busy}
                    onClick={() => void rate("mastered")}
                    type="button"
                  >
                    <CheckCircle2 size={16} />
                    掌握
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div>
              <div className="empty-icon"><CheckCircle2 size={23} /></div>
              <h2 className="font-serif text-[27px] font-normal">今天的卡片清空了</h2>
              <p className="mx-auto mt-2 max-w-[400px] text-[12px] leading-6 text-[#6e766e]">
                {futureWords[0]
                  ? `下一张卡片将在 ${formatRelativeDate(futureWords[0].reviewDueAt)} 出现。`
                  : "去阅读并保存一些新词，它们会自动进入复习计划。"}
              </p>
              <Link className="button button-primary mt-5" href="/">
                回去阅读
              </Link>
            </div>
          )}
        </section>

        <aside className="review-side">
          <div className="surface review-index">
            <div>
              <strong>{due?.length ?? 0}</strong>
              <span>待复习</span>
            </div>
            <div className="text-right">
              <strong>{reviewedToday}</strong>
              <span>今日已完成</span>
            </div>
          </div>
          {context?.article && (
            <div className="surface review-tip">
              <h3>本次语境</h3>
              <p className="mb-3">来自《{context.article.title}》</p>
              <Link
                className="text-[10px] font-semibold text-[#4d7c64]"
                href={`/reader/${context.article.id}`}
              >
                打开原文
              </Link>
            </div>
          )}
          <div className="surface review-tip">
            <h3>接下来的卡片</h3>
            {futureWords.slice(0, 3).map((word) => (
              <div
                className="flex items-center justify-between border-t border-[#ded7c9] py-2.5 text-[10px]"
                key={word.id}
              >
                <span className="font-serif text-[13px] text-[#26352d]">
                  {word.word}
                </span>
                <span className="text-[#858b84]">
                  {nextReviewLabel(word)}
                </span>
              </div>
            ))}
            {futureWords.length === 0 && (
              <p className="mt-3">保存生词后，间隔计划会显示在这里。</p>
            )}
          </div>
        </aside>
      </div>

    </div>
  );
}
