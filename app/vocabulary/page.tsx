"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRight,
  Clock3,
  Download,
  Search,
  Trash2,
  Volume2,
} from "lucide-react";
import { SpeechButton } from "@/components/speech-button";
import { exportStudyData, getDb } from "@/lib/db";
import { formatRelativeDate } from "@/lib/date";
import { masteryLabel } from "@/lib/srs";
import type { Article, Mastery, ReadingSession, Vocabulary } from "@/lib/types";
import { cn, nowMs } from "@/lib/utils";

type Filter = "all" | "due" | "fuzzy" | "mastered";

interface VocabularyContext {
  vocabulary: Vocabulary;
  contextSentence: string;
  articleId?: string;
  articleTitle?: string;
}

export default function VocabularyPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [clock, setClock] = useState(() => Date.now());
  const db = typeof window === "undefined" ? null : getDb();
  const upgradedWords = useRef(new Set<string>());
  const vocabulary = useLiveQuery(
    () => (db ? db.vocabulary.toArray() : []),
    [db],
  );
  const links = useLiveQuery(
    () => (db ? db.articleVocabulary.toArray() : []),
    [db],
  );
  const articles = useLiveQuery(
    () => (db ? db.articles.toArray() : []),
    [db],
  );
  const sessions = useLiveQuery(
    () => (db ? db.sessions.toArray() : []),
    [db],
  );

  const contexts = useMemo<VocabularyContext[]>(() => {
    const articleMap = new Map(
      ((articles ?? []) as Article[]).map((article) => [article.id, article]),
    );
    return ((vocabulary ?? []) as Vocabulary[]).map((word) => {
      const link = (links ?? []).find((item) => item.vocabularyId === word.id);
      const sourceArticle = link ? articleMap.get(link.articleId) : undefined;
      return {
        vocabulary: word,
        contextSentence: link?.contextSentence ?? "",
        articleId: sourceArticle?.id,
        articleTitle: sourceArticle?.title,
      };
    });
  }, [vocabulary, links, articles]);

  const overdue = contexts.filter(
    ({ vocabulary: word }) => word.reviewDueAt <= clock,
  ).length;
  const mastered = contexts.filter(
    ({ vocabulary: word }) => word.mastery === 2,
  ).length;
  const sessionMinutes = ((sessions ?? []) as ReadingSession[]).reduce(
    (sum, session) => sum + session.durationSeconds,
    0,
  );

  const visible = contexts.filter(({ vocabulary: word }) => {
    const matchesSearch =
      !query.trim() ||
      word.word.toLowerCase().includes(query.trim().toLowerCase()) ||
      word.chinese.includes(query.trim());
    if (!matchesSearch) return false;
    if (filter === "due") return word.reviewDueAt <= clock;
    if (filter === "fuzzy") return word.mastery === 1;
    if (filter === "mastered") return word.mastery === 2;
    return true;
  });

  async function removeWord(word: Vocabulary) {
    if (!db || !window.confirm(`从生词本删除 “${word.word}”？`)) return;
    await db.transaction(
      "rw",
      db.vocabulary,
      db.articleVocabulary,
      async () => {
        await db.vocabulary.delete(word.id);
        await db.articleVocabulary
          .where("vocabularyId")
          .equals(word.id)
          .delete();
      },
    );
  }

  async function updateMastery(word: Vocabulary, mastery: Mastery) {
    if (!db) return;
    const current = nowMs();
    await db.vocabulary.update(word.id, {
      mastery,
      reviewDueAt:
        mastery === 2
          ? current + 6 * 86_400_000
          : mastery === 1
            ? current + 86_400_000
            : current,
      repetitions: mastery === 0 ? 0 : mastery === 1 ? 1 : 2,
      intervalDays: mastery === 0 ? 0 : mastery === 1 ? 1 : 6,
      updatedAt: current,
    });
  }

  async function downloadBackup() {
    const data = await exportStudyData();
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `folio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  useEffect(() => {
    const timer = window.setInterval(() => setClock(nowMs()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!db) return;
    const missing = contexts
      .filter(
        ({ vocabulary: word }) =>
          !word.chinese &&
          word.definitions.length === 0 &&
          !upgradedWords.current.has(word.id),
      )
      .slice(0, 12);
    for (const { vocabulary: word } of missing) {
      upgradedWords.current.add(word.id);
      void fetch(`/api/dictionary?word=${encodeURIComponent(word.word)}&v=2`)
        .then((response) => response.json())
        .then(async (data: Vocabulary & { found?: boolean; error?: string }) => {
          if (!data.found || !data.chinese) return;
          await db.vocabulary.update(word.id, {
            phonetic: data.phonetic || word.phonetic,
            chinese: data.chinese,
            definitions: data.definitions?.length
              ? data.definitions
              : word.definitions,
            dictionarySource: "ECDICT (MIT) / WordNet 3.0 / CMU Pronouncing Dictionary",
            updatedAt: nowMs(),
          });
        })
        .catch(() => undefined);
    }
  }, [contexts, db]);

  return (
    <div className="page-wrap">
      <div className="page-topline">
        <div>
          <div className="eyebrow">VOCABULARY NOTEBOOK</div>
          <h1 className="page-title">你的生词，带着原句。</h1>
        </div>
        <div className="flex gap-2 max-[520px]:w-full">
          <button
            className="button button-secondary"
            onClick={() => void downloadBackup()}
            type="button"
          >
            <Download size={15} /> 导出备份
          </button>
          <Link className="button button-primary" href="/review">
            去复习 <ArrowRight size={15} />
          </Link>
        </div>
      </div>

      <section className="stats-grid">
        <div className="surface stat-card">
          <div className="stat-card-top">全部词汇</div>
          <div className="stat-value">{contexts.length}<small>词</small></div>
        </div>
        <div className="surface stat-card">
          <div className="stat-card-top">当前到期</div>
          <div className="stat-value">{overdue}<small>词</small></div>
        </div>
        <div className="surface stat-card">
          <div className="stat-card-top">已掌握</div>
          <div className="stat-value">{mastered}<small>词</small></div>
        </div>
        <div className="surface stat-card">
          <div className="stat-card-top">累计阅读</div>
          <div className="stat-value">
            {Math.round(sessionMinutes / 60)}
            <small>分钟</small>
          </div>
        </div>
      </section>

      <div className="filter-row">
        {(
          [
            ["all", "全部"],
            ["due", "今日到期"],
            ["fuzzy", "模糊"],
            ["mastered", "已掌握"],
          ] as Array<[Filter, string]>
        ).map(([value, label]) => (
          <button
            className={cn("filter-pill", filter === value && "is-active")}
            key={value}
            onClick={() => setFilter(value)}
            type="button"
          >
            {label}
          </button>
        ))}
        <div className="search-box">
          <Search size={14} />
          <input
            aria-label="搜索生词"
            className="input"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索单词或中文释义"
            type="search"
            value={query}
          />
        </div>
      </div>

      {visible.length > 0 ? (
        <div className="vocab-grid">
          {visible.map(({ vocabulary: word, contextSentence, articleId, articleTitle }) => (
            <article className="surface vocab-card" key={word.id}>
              <div className="vocab-card-top">
                <div>
                  <h2 className="vocab-word">{word.word}</h2>
                  <p className="phonetic">
                    {word.phonetic ? `/${word.phonetic}/` : "暂无音标"}
                  </p>
                </div>
                <div className="vocab-actions">
                  <SpeechButton compact text={word.word} />
                  <button
                    aria-label={`删除 ${word.word}`}
                    className="icon-button"
                    onClick={() => void removeWord(word)}
                    type="button"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <p className="vocab-translation">
                {word.chinese || word.definitions[0]?.meaning || "等待补充释义"}
              </p>
              {!word.chinese && word.definitions[0]?.meaning && (
                <p className="vocab-definition">
                  {word.definitions[0].meaning}
                </p>
              )}
              {contextSentence && (
                <blockquote className="vocab-context">
                  “{contextSentence}”
                </blockquote>
              )}
              <div className="vocab-card-footer">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`soft-badge mastery-${word.mastery}`}
                  >
                    {masteryLabel(word.mastery)}
                  </span>
                  <span className="flex items-center gap-1 text-[9px] text-[#7c827a]">
                    <Clock3 size={10} /> {formatRelativeDate(word.reviewDueAt)}
                  </span>
                </div>
                {articleId && (
                  <Link
                    className="text-[9px] font-semibold text-[#4d7c64]"
                    href={`/reader/${articleId}`}
                  >
                    回到原文
                  </Link>
                )}
              </div>
              <div className="mastery-row mt-3">
                {(
                  [
                    [0, "待巩固"],
                    [1, "模糊"],
                    [2, "掌握"],
                  ] as Array<[Mastery, string]>
                ).map(([mastery, label]) => (
                  <button
                    className={cn(word.mastery === mastery && "is-active")}
                    key={mastery}
                    onClick={() => void updateMastery(word, mastery)}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
              {articleTitle && (
                <p className="mt-3 truncate text-[8px] text-[#9a9e97]">
                  来自《{articleTitle}》
                </p>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="surface empty-state">
          <div>
            <div className="empty-icon"><Volume2 size={22} /></div>
            <h3>{contexts.length ? "没有符合条件的生词" : "生词本还是空的"}</h3>
            <p>
              {contexts.length
                ? "换一个筛选条件，或清除搜索内容。"
                : "阅读时选中一个词，加入生词本后，这里会保留它的音标、释义和原句。"}
            </p>
            <Link className="button button-primary" href="/">
              去阅读
            </Link>
          </div>
        </div>
      )}

    </div>
  );
}
