"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeft,
  BookCheck,
  BookPlus,
  Check,
  LoaderCircle,
  Sparkles,
  X,
} from "lucide-react";
import { SpeechButton } from "@/components/speech-button";
import { getDb } from "@/lib/db";
import {
  calculateDifficulty,
  difficultyColor,
  difficultyLabel,
} from "@/lib/difficulty";
import { formatShortDate, toLocalDateKey } from "@/lib/date";
import { scheduleReview } from "@/lib/srs";
import type {
  AiContextResult,
  ArticleVocabulary,
  DictionaryResult,
  Mastery,
  ReadingSession,
  ReviewRating,
  Vocabulary,
} from "@/lib/types";
import {
  clamp,
  cn,
  createId,
  normalizeWord,
  nowMs,
  sentenceAtOffset,
  splitParagraphs,
} from "@/lib/utils";

interface SelectedWord {
  word: string;
  contextSentence: string;
  paragraphIndex: number;
  x: number;
  y: number;
}

interface SavedWord {
  link: ArticleVocabulary;
  vocabulary: Vocabulary;
}

interface ReaderReviewModalProps {
  open: boolean;
  words: Vocabulary[];
  onClose: () => void;
  onRate: (vocabulary: Vocabulary, rating: ReviewRating) => Promise<void>;
}

function ReaderReviewModal({
  open,
  words,
  onClose,
  onRate,
}: ReaderReviewModalProps) {
  const [ratings, setRatings] = useState<Record<string, ReviewRating>>({});

  if (!open) return null;

  async function rate(vocabulary: Vocabulary, rating: ReviewRating) {
    setRatings((current) => ({ ...current, [vocabulary.id]: rating }));
    await onRate(vocabulary, rating);
  }

  function closeModal() {
    setRatings({});
    onClose();
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <div
        aria-labelledby="completion-title"
        aria-modal="true"
        className="modal-card"
        role="dialog"
      >
        <div className="modal-header">
          <div>
            <div className="eyebrow">READ → RECALL → KEEP</div>
            <h2 id="completion-title">趁语境还新鲜</h2>
            <p>先回忆，再选择掌握程度。本轮结果会直接安排下次复习。</p>
          </div>
          <button aria-label="关闭" className="icon-button" onClick={closeModal}>
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          {words.length === 0 ? (
            <div className="empty-state min-h-[220px]">
              <div>
                <div className="empty-icon"><BookCheck size={22} /></div>
                <h3>这篇文章已读完</h3>
                <p>本文还没有加入生词。下次遇到真正影响理解的词，再把语境一起保存。</p>
                <button className="button button-primary" onClick={closeModal}>
                  返回继续探索
                </button>
              </div>
            </div>
          ) : (
            <div className="reading-completion-list">
              {words.map((word) => (
                <div className="completion-word" key={word.id}>
                  <div className="completion-word-top">
                    <h3>{word.word}</h3>
                    {word.phonetic && (
                      <span className="phonetic">/{word.phonetic}/</span>
                    )}
                  </div>
                  <p>
                    {word.chinese || word.definitions[0]?.meaning || "本地词典释义"}
                  </p>
                  <div className="mastery-row">
                    {(
                      [
                        ["forgot", "还不记得"],
                        ["fuzzy", "有点印象"],
                        ["mastered", "掌握"],
                      ] as Array<[ReviewRating, string]>
                    ).map(([rating, label]) => (
                      <button
                        className={cn(ratings[word.id] === rating && "is-active")}
                        key={rating}
                        onClick={() => void rate(word, rating)}
                        type="button"
                      >
                        {ratings[word.id] === rating ? "✓ " : ""}
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function WordPopover({
  selection,
  lookup,
  loading,
  error,
  savedWord,
  onClose,
  onSave,
  onMastery,
  onAiContext,
  aiResult,
  aiLoading,
  aiError,
  onSentenceAnalysis,
  sentenceResult,
  sentenceLoading,
  sentenceError,
}: {
  selection: SelectedWord;
  lookup: DictionaryResult | null;
  loading: boolean;
  error: string;
  savedWord?: Vocabulary;
  onClose: () => void;
  onSave: () => Promise<void>;
  onMastery: (mastery: Mastery) => Promise<void>;
  onAiContext: () => Promise<void>;
  aiResult: AiContextResult | null;
  aiLoading: boolean;
  aiError: string;
  onSentenceAnalysis: () => Promise<void>;
  sentenceResult: AiContextResult | null;
  sentenceLoading: boolean;
  sentenceError: string;
}) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const left = clamp(selection.x - 170, 12, window.innerWidth - 402);
  const estimatedHeight = Math.min(650, window.innerHeight - 24);
  const top = clamp(
    selection.y + 18,
    12,
    Math.max(12, window.innerHeight - estimatedHeight - 12),
  );

  return (
    <div
      className="word-popover"
      ref={popoverRef}
      style={{ left, top }}
    >
      <div className="word-popover-top">
        <div>
          <h2>{lookup?.word || selection.word}</h2>
          <p className="phonetic">
            {lookup?.phonetic ? `/${lookup.phonetic}/` : "本地发音数据"}
          </p>
        </div>
        <div className="popover-actions">
          <SpeechButton compact text={lookup?.word || selection.word} />
          <button
            aria-label="关闭释义"
            className="icon-button"
            onClick={onClose}
            type="button"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {loading && (
        <div className="flex items-center gap-2 py-5 text-[11px] text-[#7b817b]">
          <LoaderCircle className="animate-spin" size={14} /> 正在查询本地词典…
        </div>
      )}
      {error && <div className="form-error mt-3">{error}</div>}

      {!loading && lookup?.found && (
        <>
          {lookup.chinese && <p className="word-translation">{lookup.chinese}</p>}
          <ul className="definition-list">
            {lookup.definitions.map((definition, index) => (
              <li
                className="definition-item"
                key={`${definition.partOfSpeech}-${definition.meaning}-${index}`}
              >
                <span className="pos-label">{definition.partOfSpeech}</span>
                <p>{definition.meaning}</p>
                {definition.examples[0] && (
                  <p className="definition-example">“{definition.examples[0]}”</p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {!loading && lookup && !lookup.found && (
        <div className="form-error mt-3">
          本地词典暂未收录这个词，可尝试选中原形词，或使用 AI 语境解释。
        </div>
      )}

      <p className="popover-context">{selection.contextSentence}</p>

      {savedWord ? (
        <div className="mt-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-[#4f6d5d]">
              <Check className="mr-1 inline" size={12} /> 已加入本篇生词
            </span>
            <span className="text-[9px] text-[#90948d]">
              {formatShortDate(savedWord.createdAt)}
            </span>
          </div>
          <div className="mastery-row">
            {(
              [
                [0, "待巩固"],
                [1, "模糊"],
                [2, "掌握"],
              ] as Array<[Mastery, string]>
            ).map(([mastery, label]) => (
              <button
                className={cn(savedWord.mastery === mastery && "is-active")}
                key={mastery}
                onClick={() => void onMastery(mastery)}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <button
          className="button button-primary button-small mt-3 w-full"
          disabled={!lookup?.found}
          onClick={() => void onSave()}
          type="button"
        >
          <BookPlus size={14} /> 加入生词本
        </button>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          className="button button-secondary button-small"
          onClick={() => void onAiContext()}
          type="button"
        >
          {aiLoading ? (
            <LoaderCircle className="animate-spin" size={13} />
          ) : (
            <Sparkles size={13} />
          )}
          AI 语境义
        </button>
        <button
          className="button button-secondary button-small"
          onClick={() => void onSentenceAnalysis()}
          type="button"
        >
          {sentenceLoading ? (
            <LoaderCircle className="animate-spin" size={13} />
          ) : (
            <Sparkles size={13} />
          )}
          长难句分析
        </button>
      </div>

      {aiResult && (
        <div className="ai-panel">
          <div className="ai-panel-header">
            <h3>AI · 当前语境中最可能的含义</h3>
            <span className="text-[9px] text-[#708077]">
              {Math.round(aiResult.confidence * 100)}%
            </span>
          </div>
          <p>
            <strong>{aiResult.contextMeaning}</strong> {aiResult.explanation}
          </p>
        </div>
      )}
      {aiError && <div className="form-error mt-3">{aiError}</div>}

      {sentenceResult && (
        <div className="ai-panel">
          <h3>AI · 长难句解析</h3>
          <p>
            <strong>{sentenceResult.contextMeaning}</strong>
          </p>
          <p>{sentenceResult.explanation}</p>
        </div>
      )}
      {sentenceError && <div className="form-error mt-3">{sentenceError}</div>}

      <p className="mt-3 text-[8px] leading-4 text-[#a0a39c]">
        {lookup?.source || "WordNet 3.0 / CMU Pronouncing Dictionary"}
      </p>
    </div>
  );
}

export function ReaderClient({ articleId }: { articleId: string }) {
  const db = typeof window === "undefined" ? null : getDb();
  const article = useLiveQuery(
    () => (db ? db.articles.get(articleId) : undefined),
    [db, articleId],
  );
  const articleLoaded = Boolean(article);
  const savedWords = useLiveQuery(async () => {
    if (!db) return [];
    const links = await db.articleVocabulary
      .where("articleId")
      .equals(articleId)
      .toArray();
    const words = await db.vocabulary.bulkGet(
      links.map((link) => link.vocabularyId),
    );
    return links
      .map((link, index) => {
        const vocabulary = words[index];
        return vocabulary ? ({ link, vocabulary } satisfies SavedWord) : null;
      })
      .filter((item): item is SavedWord => item !== null);
  }, [db, articleId]);
  const masteredWords = useLiveQuery(async () => {
    if (!db) return [];
    return db.vocabulary.where("mastery").equals(2).toArray();
  }, [db]);

  const [fontSize, setFontSize] = useState(19);
  const [lineHeight, setLineHeight] = useState(1.9);
  const [progress, setProgress] = useState(0);
  const [selection, setSelection] = useState<SelectedWord | null>(null);
  const [lookup, setLookup] = useState<DictionaryResult | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [aiResult, setAiResult] = useState<AiContextResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [sentenceResult, setSentenceResult] =
    useState<AiContextResult | null>(null);
  const [sentenceLoading, setSentenceLoading] = useState(false);
  const [sentenceError, setSentenceError] = useState("");
  const [completionOpen, setCompletionOpen] = useState(false);
  const paragraphRefs = useRef<Array<HTMLParagraphElement | null>>([]);
  const contentRef = useRef<HTMLDivElement>(null);
  const restoredRef = useRef(false);
  const currentParagraphRef = useRef(0);
  const sessionRef = useRef<ReadingSession | null>(null);
  const progressRef = useRef(0);
  const maxProgressRef = useRef(0);
  const progressReadyRef = useRef(false);
  const paragraphs = useMemo(
    () => (article ? splitParagraphs(article.content) : []),
    [article],
  );

  useEffect(() => {
    if (!article) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setFontSize(article.fontSize || 19);
    setLineHeight(article.lineHeight || 1.9);
    setProgress(article.readingProgress);
    progressRef.current = article.readingProgress;
    maxProgressRef.current = article.readingProgress;
    /* eslint-enable react-hooks/set-state-in-effect */
    // Hydration from IndexedDB is intentionally keyed by article identity only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article?.id]);

  useEffect(() => {
    if (!article || restoredRef.current) return;
    restoredRef.current = true;
    progressReadyRef.current = false;
    let readyTimer = 0;
    const restoreFrame = requestAnimationFrame(() => {
      if (article.readingProgress > 1 && article.readingProgress < 99) {
        const maxScroll =
          document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({
          top: maxScroll * (article.readingProgress / 100),
          behavior: "instant",
        });
      }
      readyTimer = window.setTimeout(() => {
        progressReadyRef.current = true;
        window.dispatchEvent(new Event("scroll"));
      }, 250);
    });
    return () => {
      cancelAnimationFrame(restoreFrame);
      window.clearTimeout(readyTimer);
    };
  }, [article, paragraphs.length]);

  useEffect(() => {
    if (!db || !articleId || !articleLoaded) return;
    let active = true;
    const session: ReadingSession = {
      id: createId("session"),
      localDate: toLocalDateKey(),
      articleId,
      durationSeconds: 0,
      progressStart: progressRef.current,
      progressCurrent: progressRef.current,
      lookupCount: 0,
      startedAt: nowMs(),
      endedAt: nowMs(),
    };
    sessionRef.current = session;
    void db.sessions.put(session);

    const timer = window.setInterval(() => {
      if (!active || document.visibilityState !== "visible") return;
      const current = sessionRef.current;
      if (!current) return;
      const updated: ReadingSession = {
        ...current,
        durationSeconds: current.durationSeconds + 5,
        progressCurrent: Math.max(current.progressCurrent, progressRef.current),
        endedAt: nowMs(),
      };
      sessionRef.current = updated;
      void db.sessions.put(updated);
    }, 5_000);

    const onVisibility = () => {
      const current = sessionRef.current;
      if (current) void db.sessions.put({ ...current, endedAt: nowMs() });
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      const current = sessionRef.current;
      if (current) {
        void db.sessions.put({
          ...current,
          durationSeconds: Math.max(
            current.durationSeconds,
            Math.round((nowMs() - current.startedAt) / 1000),
          ),
          progressCurrent: Math.max(
            current.progressCurrent,
            progressRef.current,
          ),
          endedAt: nowMs(),
        });
      }
    };
  }, [db, articleId, articleLoaded]);

  useEffect(() => {
    if (!db || !articleId || !articleLoaded) return;
    let frame = 0;
    let saveTimer = 0;
    const persistProgress = () => {
      const now = nowMs();
      void db.articles.update(articleId, {
        readingProgress: maxProgressRef.current,
        lastParagraphIndex: currentParagraphRef.current,
        lastReadAt: now,
        updatedAt: now,
      });
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!progressReadyRef.current) return;
        const maxScroll =
          document.documentElement.scrollHeight - window.innerHeight;
        const computed =
          maxScroll <= 0 ? 0 : clamp((window.scrollY / maxScroll) * 100, 0, 100);
        const rounded = Math.round(computed);
        maxProgressRef.current = Math.max(maxProgressRef.current, rounded);
        progressRef.current = maxProgressRef.current;
        setProgress(maxProgressRef.current);

        const midpoint = window.innerHeight * 0.28;
        const paragraphIndex = paragraphRefs.current.findIndex((element) => {
          if (!element) return false;
          return element.getBoundingClientRect().bottom >= midpoint;
        });
        if (paragraphIndex >= 0) currentParagraphRef.current = paragraphIndex;
        window.clearTimeout(saveTimer);
        saveTimer = window.setTimeout(persistProgress, 1_000);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      window.clearTimeout(saveTimer);
      persistProgress();
    };
  }, [db, articleId, articleLoaded]);

  useEffect(() => {
    if (!savedWords?.length) return;
    const registry = (
      CSS as unknown as {
        highlights?: {
          set: (name: string, value: unknown) => void;
          delete: (name: string) => void;
        };
      }
    ).highlights;
    const HighlightClass = (
      window as unknown as {
        Highlight?: new (...ranges: Range[]) => unknown;
      }
    ).Highlight;
    if (!registry || !HighlightClass) return;

    const ranges: Range[] = [];
    const words = savedWords
      .map(({ vocabulary }) => vocabulary.normalizedWord)
      .filter(Boolean);
    for (const paragraph of paragraphRefs.current) {
      const textNode = paragraph?.firstChild;
      if (!paragraph || !textNode || textNode.nodeType !== Node.TEXT_NODE) continue;
      const text = paragraph.textContent ?? "";
      for (const word of words) {
        const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pattern = new RegExp(`\\b${escaped}\\b`, "gi");
        let match: RegExpExecArray | null;
        while ((match = pattern.exec(text)) !== null) {
          const range = new Range();
          range.setStart(textNode, match.index);
          range.setEnd(textNode, match.index + match[0].length);
          ranges.push(range);
        }
      }
    }
    registry.set("saved-vocab", new HighlightClass(...ranges));
    return () => registry.delete("saved-vocab");
  }, [savedWords, paragraphs.length]);

  const savedVocabulary = selection
    ? savedWords?.find(
        ({ vocabulary }) =>
          vocabulary.normalizedWord === normalizeWord(selection.word),
      )?.vocabulary
    : undefined;
  const personalDifficulty = useMemo(() => {
    if (!article) return null;
    const known = new Set(
      (masteredWords ?? []).map((word) => word.normalizedWord),
    );
    return calculateDifficulty(article.content, known);
  }, [article, masteredWords]);

  if (article === undefined) {
    return (
      <div className="page-wrap empty-state">
        <LoaderCircle className="animate-spin" size={24} />
      </div>
    );
  }

  if (!article) {
    return (
      <div className="page-wrap">
        <div className="surface empty-state">
          <div>
            <h3>没有找到这篇文章</h3>
            <p>它可能已经被删除，或当前浏览器使用了不同的本地数据。</p>
            <Link className="button button-primary" href="/">
              返回阅读台
            </Link>
          </div>
        </div>
      </div>
    );
  }

  function incrementLookupCount() {
    if (!db || !sessionRef.current) return;
    const updated = {
      ...sessionRef.current,
      lookupCount: sessionRef.current.lookupCount + 1,
      endedAt: nowMs(),
    };
    sessionRef.current = updated;
    void db.sessions.put(updated);
  }

  async function resolveSelection() {
    const selected = window.getSelection();
    if (!selected || selected.isCollapsed || !contentRef.current) return;
    const rawText = selected.toString().trim();
    const match = rawText.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/);
    if (!match) return;
    const range = selected.getRangeAt(0);
    const paragraph =
      range.startContainer.parentElement?.closest<HTMLParagraphElement>("p") ??
      (range.startContainer.nodeType === 1
        ? (range.startContainer as HTMLElement).closest<HTMLParagraphElement>("p")
        : null);
    if (!paragraph || !contentRef.current.contains(paragraph)) return;

    const preSelection = document.createRange();
    preSelection.selectNodeContents(paragraph);
    preSelection.setEnd(range.startContainer, range.startOffset);
    const contextSentence = sentenceAtOffset(
      paragraph.textContent ?? "",
      preSelection.toString().length,
    );
    const paragraphIndex = Number(paragraph.dataset.paragraphIndex ?? 0);
    const rect = range.getBoundingClientRect();
    const word = match[0];
    setSelection({
      word,
      contextSentence,
      paragraphIndex,
      x: rect.left + rect.width / 2,
      y: rect.bottom,
    });
    setLookup(null);
    setLookupError("");
    setAiResult(null);
    setAiError("");
    setSentenceResult(null);
    setSentenceError("");
    setLookupLoading(true);
    incrementLookupCount();

    try {
      const response = await fetch(
        `/api/dictionary?word=${encodeURIComponent(word)}&v=2`,
      );
      const data = (await response.json()) as DictionaryResult & {
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "查词失败");
      setLookup(data);
      if (db && data.found) {
        const normalized = normalizeWord(data.lemma || word);
        const existing = await db.vocabulary
          .where("normalizedWord")
          .equals(normalized)
          .first();
        if (existing && (!existing.chinese || existing.definitions.length === 0)) {
          await db.vocabulary.update(existing.id, {
            word: data.word,
            lemma: data.lemma,
            phonetic: data.phonetic,
            chinese: data.chinese,
            definitions: data.definitions,
            dictionarySource: data.source,
            updatedAt: nowMs(),
          });
        }
      }
    } catch (error) {
      setLookupError(error instanceof Error ? error.message : "查词失败");
    } finally {
      setLookupLoading(false);
    }
  }

  async function saveSelectedWord() {
    if (!db || !lookup || !selection || !lookup.found) return;
    const normalizedWord = normalizeWord(lookup.lemma || selection.word);
    const now = nowMs();
    let vocabulary = await db.vocabulary
      .where("normalizedWord")
      .equals(normalizedWord)
      .first();

    if (!vocabulary) {
      vocabulary = {
        id: createId("word"),
        word: lookup.word || selection.word,
        normalizedWord,
        lemma: lookup.lemma,
        phonetic: lookup.phonetic,
        chinese: lookup.chinese,
        definitions: lookup.definitions,
        dictionarySource: lookup.source,
        mastery: 0,
        repetitions: 0,
        intervalDays: 0,
        easeFactor: 2.5,
        reviewDueAt: now,
        createdAt: now,
        updatedAt: now,
      };
      await db.vocabulary.add(vocabulary);
    }

    const linkId = `${articleId}:${normalizedWord}`;
    await db.articleVocabulary.put({
      id: linkId,
      articleId,
      vocabularyId: vocabulary.id,
      contextSentence: selection.contextSentence,
      paragraphIndex: selection.paragraphIndex,
      createdAt: now,
    });
  }

  async function updateMastery(mastery: Mastery) {
    if (!db || !savedVocabulary) return;
    const now = nowMs();
    const dueAt =
      mastery === 2
        ? now + 6 * 86_400_000
        : mastery === 1
          ? now + 86_400_000
          : now;
    await db.vocabulary.update(savedVocabulary.id, {
      mastery,
      repetitions: mastery === 0 ? 0 : mastery === 1 ? 1 : 2,
      intervalDays: mastery === 0 ? 0 : mastery === 1 ? 1 : 6,
      reviewDueAt: dueAt,
      updatedAt: now,
    });
  }

  async function requestAi(
    mode: "context" | "sentence",
  ): Promise<AiContextResult | null> {
    if (!selection || !lookup) return null;
    const response = await fetch("/api/ai/explain", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mode,
        word: selection.word,
        sentence: selection.contextSentence,
        paragraph:
          paragraphs[selection.paragraphIndex] ?? selection.contextSentence,
        localMeaning: [
          lookup.chinese,
          ...lookup.definitions.map((item) => item.meaning),
        ]
          .filter(Boolean)
          .join("；"),
      }),
    });
    const data = (await response.json()) as AiContextResult & {
      error?: string;
    };
    if (!response.ok) throw new Error(data.error || "AI 解释暂不可用");
    return data;
  }

  async function explainContext() {
    setAiLoading(true);
    setAiError("");
    setAiResult(null);
    try {
      setAiResult(await requestAi("context"));
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "AI 解释暂不可用");
    } finally {
      setAiLoading(false);
    }
  }

  async function analyzeSentence() {
    setSentenceLoading(true);
    setSentenceError("");
    setSentenceResult(null);
    try {
      setSentenceResult(await requestAi("sentence"));
    } catch (error) {
      setSentenceError(error instanceof Error ? error.message : "AI 解释暂不可用");
    } finally {
      setSentenceLoading(false);
    }
  }

  function changeFont(next: number) {
    const safe = clamp(next, 16, 28);
    setFontSize(safe);
    void db?.articles.update(articleId, { fontSize: safe, updatedAt: nowMs() });
  }

  function changeLineHeight(next: number) {
    setLineHeight(next);
    void db?.articles.update(articleId, {
      lineHeight: next,
      updatedAt: nowMs(),
    });
  }

  async function completeReading() {
    if (!db) return;
    const now = nowMs();
    await db.articles.update(articleId, {
      readingProgress: 100,
      completedAt: article?.completedAt ?? now,
      lastReadAt: now,
      updatedAt: now,
    });
    setProgress(100);
    progressRef.current = 100;
    maxProgressRef.current = 100;
    setCompletionOpen(true);
  }

  async function rateAtCompletion(
    vocabulary: Vocabulary,
    rating: ReviewRating,
  ) {
    if (!db) return;
    const update = scheduleReview(vocabulary, rating);
    await db.transaction("rw", db.vocabulary, db.reviewLogs, async () => {
      await db.vocabulary.update(vocabulary.id, update as Partial<Vocabulary>);
      await db.reviewLogs.add({
        vocabularyId: vocabulary.id,
        articleId,
        rating,
        previousInterval: vocabulary.intervalDays,
        nextInterval: update.intervalDays,
        reviewedAt: nowMs(),
      });
    });
  }

  return (
    <div className="reader-page">
      <div className="reader-topbar">
        <Link className="reader-back" href="/">
          <ArrowLeft size={14} /> 返回阅读台
        </Link>
        <div className="reader-controls">
          <div className="control-group" aria-label="字号">
            <button onClick={() => changeFont(fontSize - 1)} type="button">
              A−
            </button>
            <button onClick={() => changeFont(19)} type="button">
              {fontSize}px
            </button>
            <button onClick={() => changeFont(fontSize + 1)} type="button">
              A+
            </button>
          </div>
          <div className="control-group" aria-label="行距">
            {[1.7, 1.9, 2.1].map((height) => (
              <button
                className={cn(lineHeight === height && "is-active")}
                key={height}
                onClick={() => changeLineHeight(height)}
                type="button"
              >
                {height === 1.7 ? "紧凑" : height === 1.9 ? "舒适" : "宽松"}
              </button>
            ))}
          </div>
          <SpeechButton compact text={article.content} />
          <div
            aria-label={`阅读进度 ${progress}%`}
            className="reader-progress-track"
          >
            <span className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <span className="w-7 text-right text-[9px] text-[#757c75]">
            {progress}%
          </span>
        </div>
      </div>

      <header className="article-header">
        <div className="reader-source">
          <span>{article.source}</span>
          <span>·</span>
          <span>{article.author}</span>
          {article.sourceUrl && (
            <>
              <span>·</span>
              <a href={article.sourceUrl} rel="noreferrer" target="_blank">
                查看原文 ↗
              </a>
            </>
          )}
        </div>
        <h1>{article.title}</h1>
        <p className="article-deck">{article.excerpt}</p>
        <div className="article-divider">
          <span
            className="difficulty-badge"
            style={{
              color: difficultyColor(personalDifficulty?.level ?? article.difficulty),
              background: `${difficultyColor(personalDifficulty?.level ?? article.difficulty)}18`,
            }}
          >
            {difficultyLabel(personalDifficulty?.level ?? article.difficulty)}
          </span>
          <span>{article.wordCount} 词</span>
          <span>·</span>
          <span>约 {article.estimatedMinutes} 分钟</span>
          {personalDifficulty && masteredWords?.length ? (
            <>
              <span>·</span>
              <span>个人难度已按掌握词汇调整</span>
            </>
          ) : null}
        </div>
      </header>

      <div
        className="reading-surface"
        onClick={(event) => {
          if (
            selection &&
            !(event.target as HTMLElement).closest(".word-popover")
          ) {
            const selected = window.getSelection();
            if (selected?.isCollapsed) setSelection(null);
          }
        }}
      >
        <div
          className="reader-text"
          onKeyUp={() => void resolveSelection()}
          onMouseUp={() => void resolveSelection()}
          ref={contentRef}
          style={{ fontSize, lineHeight }}
        >
          {paragraphs.map((paragraph, index) => (
            <p
              data-paragraph-index={index}
              key={`${index}-${paragraph.slice(0, 18)}`}
              ref={(element) => {
                paragraphRefs.current[index] = element;
              }}
            >
              {paragraph}
            </p>
          ))}
        </div>
      </div>
      <p className="reader-tip">
        选中单词即可查看本地释义 · 生词会保留你阅读时的原句
      </p>

      <div className="reader-finish">
        <div>
          <h3>{article.completedAt ? "回头看看这篇的重点" : "读到结尾了吗？"}</h3>
          <p>
            {savedWords?.length
              ? `趁语境还清晰，复习本篇保存的 ${savedWords.length} 个词。`
              : "完成阅读后，这里会把本篇遇到的生词变成复习卡。"}
          </p>
        </div>
        <button
          className="button button-primary"
          onClick={() => void completeReading()}
          type="button"
        >
          <BookCheck size={15} />
          {article.completedAt ? "复习本篇生词" : "完成阅读并复习"}
        </button>
      </div>

      <footer className="site-footer">
        阅读进度会在滚动时自动保存 · 当前共 {savedWords?.length ?? 0} 个本篇生词
      </footer>

      {selection && (
        <WordPopover
          aiError={aiError}
          aiLoading={aiLoading}
          aiResult={aiResult}
          error={lookupError}
          loading={lookupLoading}
          lookup={lookup}
          onAiContext={explainContext}
          onClose={() => setSelection(null)}
          onMastery={updateMastery}
          onSave={saveSelectedWord}
          onSentenceAnalysis={analyzeSentence}
          savedWord={savedVocabulary}
          selection={selection}
          sentenceError={sentenceError}
          sentenceLoading={sentenceLoading}
          sentenceResult={sentenceResult}
        />
      )}

      <ReaderReviewModal
        onClose={() => setCompletionOpen(false)}
        onRate={rateAtCompletion}
        open={completionOpen}
        words={savedWords?.map(({ vocabulary }) => vocabulary) ?? []}
      />
    </div>
  );
}
