"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Brain,
  Clock3,
  Flame,
  LibraryBig,
  Plus,
  Trash2,
} from "lucide-react";
import { AddArticleModal } from "@/components/add-article-modal";
import {
  deleteArticleWithVocabulary,
  getDb,
} from "@/lib/db";
import { difficultyColor, difficultyLabel } from "@/lib/difficulty";
import { formatMinutes, percent, shortHost } from "@/lib/utils";
import { toLocalDateKey } from "@/lib/date";

function calculateStreak(dates: string[]): number {
  const unique = new Set(dates);
  const cursor = new Date();
  if (!unique.has(toLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (unique.has(toLocalDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function startOfWeek(): number {
  const now = new Date();
  const day = (now.getDay() + 6) % 7;
  now.setHours(0, 0, 0, 0);
  now.setDate(now.getDate() - day);
  return now.getTime();
}

export default function DashboardPage() {
  const [adding, setAdding] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const db = typeof window === "undefined" ? null : getDb();
  const articles = useLiveQuery(
    () => (db ? db.articles.orderBy("updatedAt").reverse().toArray() : []),
    [db],
  );
  const vocabulary = useLiveQuery(
    () => (db ? db.vocabulary.toArray() : []),
    [db],
  );
  const sessions = useLiveQuery(
    () => (db ? db.sessions.toArray() : []),
    [db],
  );

  const articleList = articles ?? [];
  const vocabList = vocabulary ?? [];
  const sessionList = sessions ?? [];
  const dueWords = vocabList
    .filter((word) => word.reviewDueAt <= clock)
    .sort((a, b) => a.reviewDueAt - b.reviewDueAt);
  const weekStart = startOfWeek();
  const weekSeconds = sessionList
    .filter((session) => session.startedAt >= weekStart)
    .reduce((sum, session) => sum + session.durationSeconds, 0);
  const streak = calculateStreak(sessionList.map((session) => session.localDate));
  const current =
    articleList.find((article) => article.readingProgress > 0) ??
    articleList[0];

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  async function removeArticle(id: string, title: string) {
    if (!window.confirm(`确定删除《${title}》吗？相关阅读记录也会删除。`)) return;
    await deleteArticleWithVocabulary(id);
  }

  return (
    <div className="page-wrap">
      <div className="page-topline">
        <div>
          <div className="eyebrow">YOUR READING DESK</div>
          <h1 className="page-title">今天，读一点。</h1>
        </div>
        <button
          className="button button-primary"
          onClick={() => setAdding(true)}
          type="button"
        >
          <Plus size={16} /> 添加文章
        </button>
      </div>

      <section className="hero-panel">
        <div className="hero-copy">
          <p className="hero-kicker">A SMALL DAILY PRACTICE</p>
          <h2 className="hero-title">
            Read with less friction.
            <br />
            Remember with more intention.
          </h2>
          <div className="hero-actions">
            {current ? (
              <Link className="button button-primary" href={`/reader/${current.id}`}>
                {current.readingProgress > 0 ? "继续阅读" : "开始阅读"}
                <ArrowRight size={15} />
              </Link>
            ) : (
              <button className="button button-primary" onClick={() => setAdding(true)}>
                添加第一篇文章
              </button>
            )}
            <Link className="button button-secondary" href="/review">
              复习今日生词
            </Link>
          </div>
        </div>
        {current && (
          <Link className="hero-reading" href={`/reader/${current.id}`}>
            <span className="hero-reading-label">CONTINUE READING</span>
            <h3>{current.title}</h3>
            <p>
              {current.source} · 约 {current.estimatedMinutes} 分钟
            </p>
            <div className="hero-progress-row">
              <div
                className="article-progress-mini"
                style={{ width: 110, height: 4 }}
              >
                <span style={{ width: `${current.readingProgress}%` }} />
              </div>
              <strong>{percent(current.readingProgress)}</strong>
            </div>
          </Link>
        )}
      </section>

      <section className="stats-grid" aria-label="学习概览">
        <div className="surface stat-card">
          <div className="stat-card-top">
            <span>阅读库</span>
            <span className="stat-icon"><LibraryBig size={15} /></span>
          </div>
          <div className="stat-value">
            {articleList.length}
            <small>篇</small>
          </div>
        </div>
        <div className="surface stat-card">
          <div className="stat-card-top">
            <span>待复习</span>
            <span className="stat-icon"><Brain size={15} /></span>
          </div>
          <div className="stat-value">
            {dueWords.length}
            <small>词</small>
          </div>
        </div>
        <div className="surface stat-card">
          <div className="stat-card-top">
            <span>本周阅读</span>
            <span className="stat-icon"><Clock3 size={15} /></span>
          </div>
          <div className="stat-value">
            {Math.round(weekSeconds / 60)}
            <small>分钟</small>
          </div>
        </div>
        <div className="surface stat-card">
          <div className="stat-card-top">
            <span>连续打卡</span>
            <span className="stat-icon"><Flame size={15} /></span>
          </div>
          <div className="stat-value">
            {streak}
            <small>天</small>
          </div>
        </div>
      </section>

      <div className="section-heading">
        <div>
          <h2>你的阅读架</h2>
        </div>
        <Link className="button button-ghost button-small" href="/vocabulary">
          查看生词本 <ArrowRight size={13} />
        </Link>
      </div>

      <div className="library-layout">
        {articleList.length > 0 ? (
          <div className="article-list">
            {articleList.map((article) => (
              <article className="surface article-card" key={article.id}>
                <div
                  className="article-accent"
                  style={{
                    background: difficultyColor(article.difficulty),
                  }}
                />
                <Link className="article-card-body" href={`/reader/${article.id}`}>
                  <div className="article-meta">
                    <span>{article.source || shortHost(article.sourceUrl)}</span>
                    <span className="article-meta-dot">{article.author}</span>
                  </div>
                  <h3>{article.title}</h3>
                  <p className="article-excerpt">{article.excerpt}</p>
                  <div className="article-footer">
                    <div className="flex items-center gap-2">
                      <span
                        className="difficulty-badge"
                        style={{
                          color: difficultyColor(article.difficulty),
                          background: `${difficultyColor(article.difficulty)}18`,
                        }}
                      >
                        {difficultyLabel(article.difficulty)}
                      </span>
                      <span>{article.wordCount} 词</span>
                      <span>{article.estimatedMinutes} 分钟</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="article-progress-mini">
                        <span style={{ width: `${article.readingProgress}%` }} />
                      </span>
                      <span>{percent(article.readingProgress)}</span>
                    </div>
                  </div>
                </Link>
                <div className="article-card-actions">
                  <button
                    aria-label={`删除 ${article.title}`}
                    className="icon-button"
                    onClick={() => void removeArticle(article.id, article.title)}
                    type="button"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="surface empty-state">
            <div>
              <div className="empty-icon"><BookOpen size={23} /></div>
              <h3>阅读架还是空的</h3>
              <p>添加一篇链接文章，或粘贴你有权学习的正文。</p>
              <button
                className="button button-primary"
                onClick={() => setAdding(true)}
              >
                <Plus size={15} /> 添加文章
              </button>
            </div>
          </div>
        )}

        <aside className="surface mini-panel">
          <div className="flex items-center justify-between">
            <h3>今日复习</h3>
            <BookMarked size={17} color="#4d7c64" />
          </div>
          <p className="mini-panel-subtitle">
            到期词汇会带着原文语境出现，先回忆，再揭晓。
          </p>
          {dueWords.slice(0, 4).map((word) => (
            <div className="due-word" key={word.id}>
              <div>
                <strong>{word.word}</strong>
                <small>{word.chinese || word.definitions[0]?.meaning || "等待复习"}</small>
              </div>
              <span className="difficulty-badge">待复习</span>
            </div>
          ))}
          {dueWords.length === 0 && (
            <p className="text-[11px] leading-6 text-[#6e766e]">
              今天没有到期词汇。读完文章后再回来，会有新的复习卡。
            </p>
          )}
          <Link
            className="button button-secondary button-small w-full mt-4"
            href="/review"
          >
            {dueWords.length ? `开始复习 ${dueWords.length} 个词` : "查看复习计划"}
          </Link>
          <p className="mt-4 border-t border-[#ded7c9] pt-3 text-[9px] leading-5 text-[#8c918a]">
            今天累计学习 {formatMinutes(weekSeconds)} · 数据仅保存在本机
          </p>
        </aside>
      </div>

      <AddArticleModal open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
