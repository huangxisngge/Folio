"use client";

import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  BookOpenCheck,
  Brain,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flame,
} from "lucide-react";
import { getDb } from "@/lib/db";
import {
  formatShortDate,
  getMonthMatrix,
  toLocalDateKey,
} from "@/lib/date";
import type { ReadingSession, Vocabulary } from "@/lib/types";
import { cn, formatMinutes } from "@/lib/utils";

const DAY_MS = 86_400_000;

function calculateStreak(dates: string[]): number {
  const unique = new Set(dates);
  const cursor = new Date();
  if (!unique.has(toLocalDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (unique.has(toLocalDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export default function StatsPage() {
  const now = new Date();
  const [clock] = useState(() => Date.now());
  const [month, setMonth] = useState(
    new Date(now.getFullYear(), now.getMonth(), 1),
  );
  const db = typeof window === "undefined" ? null : getDb();
  const sessions = useLiveQuery(
    () => (db ? db.sessions.toArray() : []),
    [db],
  );
  const vocabulary = useLiveQuery(
    () => (db ? db.vocabulary.toArray() : []),
    [db],
  );
  const articles = useLiveQuery(
    () => (db ? db.articles.toArray() : []),
    [db],
  );

  const sessionList = useMemo(
    () => (sessions ?? []) as ReadingSession[],
    [sessions],
  );
  const wordList = useMemo(
    () => (vocabulary ?? []) as Vocabulary[],
    [vocabulary],
  );
  const daily = useMemo(() => {
    const map = new Map<
      string,
      { seconds: number; lookups: number; articles: Set<string> }
    >();
    for (const session of sessionList) {
      const existing = map.get(session.localDate) ?? {
        seconds: 0,
        lookups: 0,
        articles: new Set<string>(),
      };
      existing.seconds += session.durationSeconds;
      existing.lookups += session.lookupCount;
      existing.articles.add(session.articleId);
      map.set(session.localDate, existing);
    }
    return map;
  }, [sessionList]);
  const monthKey = `${month.getFullYear()}-${month.getMonth()}`;
  const monthSessions = sessionList.filter((session) => {
    const date = new Date(`${session.localDate}T12:00:00`);
    return (
      date.getFullYear() === month.getFullYear() &&
      date.getMonth() === month.getMonth()
    );
  });
  const monthDays = new Set(monthSessions.map((session) => session.localDate)).size;
  const monthSeconds = monthSessions.reduce(
    (sum, session) => sum + session.durationSeconds,
    0,
  );
  const totalSeconds = sessionList.reduce(
    (sum, session) => sum + session.durationSeconds,
    0,
  );
  const streak = calculateStreak(sessionList.map((session) => session.localDate));
  const dueCount = wordList.filter((word) => word.reviewDueAt <= clock).length;
  const calendarDays = getMonthMatrix(month.getFullYear(), month.getMonth());
  const todayKey = toLocalDateKey();

  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const weekData = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart.getTime() + index * DAY_MS);
    const key = toLocalDateKey(date);
    return {
      key,
      label: ["一", "二", "三", "四", "五", "六", "日"][index],
      minutes: Math.round((daily.get(key)?.seconds ?? 0) / 60),
    };
  });
  const maxWeekMinutes = Math.max(30, ...weekData.map((item) => item.minutes));
  const completedArticles = (articles ?? []).filter(
    (article) => article.readingProgress >= 90,
  ).length;
  const averageSessionMinutes = sessionList.length
    ? Math.round(
        sessionList.reduce(
          (sum, session) => sum + session.durationSeconds,
          0,
        ) /
          sessionList.length /
          60,
      )
    : 0;

  function shiftMonth(offset: number) {
    setMonth(new Date(month.getFullYear(), month.getMonth() + offset, 1));
  }

  return (
    <div className="page-wrap">
      <div className="page-topline">
        <div>
          <div className="eyebrow">READING FOOTPRINT</div>
          <h1 className="page-title">留下阅读的足迹。</h1>
        </div>
      </div>

      <section className="stats-grid">
        <div className="surface stat-card">
          <div className="stat-card-top">
            <span>本月阅读</span>
            <span className="stat-icon"><Clock3 size={15} /></span>
          </div>
          <div className="stat-value">
            {Math.round(monthSeconds / 60)}<small>分钟</small>
          </div>
        </div>
        <div className="surface stat-card">
          <div className="stat-card-top">
            <span>累计时长</span>
            <span className="stat-icon"><BookOpenCheck size={15} /></span>
          </div>
          <div className="stat-value">
            {Math.round(totalSeconds / 60)}<small>分钟</small>
          </div>
        </div>
        <div className="surface stat-card">
          <div className="stat-card-top">
            <span>连续打卡</span>
            <span className="stat-icon"><Flame size={15} /></span>
          </div>
          <div className="stat-value">
            {streak}<small>天</small>
          </div>
        </div>
        <div className="surface stat-card">
          <div className="stat-card-top">
            <span>待复习词汇</span>
            <span className="stat-icon"><Brain size={15} /></span>
          </div>
          <div className="stat-value">
            {dueCount}<small>词</small>
          </div>
        </div>
      </section>

      <div className="stats-columns">
        <section className="surface calendar-card">
          <div className="calendar-header">
            <div>
              <h2>
                {month.getFullYear()} 年 {month.getMonth() + 1} 月
              </h2>
              <p className="mt-1 text-[10px] text-[#7c817b]">
                {monthDays} 个阅读日 · {formatMinutes(monthSeconds)}
              </p>
            </div>
            <div className="flex gap-1">
              <button
                aria-label="上个月"
                className="icon-button"
                onClick={() => shiftMonth(-1)}
                type="button"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                aria-label="下个月"
                className="icon-button"
                onClick={() => shiftMonth(1)}
                type="button"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
          <div className="calendar-grid" key={monthKey}>
            {["一", "二", "三", "四", "五", "六", "日"].map((day) => (
              <span className="weekday" key={day}>
                {day}
              </span>
            ))}
            {calendarDays.map((date, index) => {
              if (!date) {
                return (
                  <span
                    className="calendar-day is-empty"
                    key={`empty-${index}`}
                  />
                );
              }
              const key = toLocalDateKey(date);
              const hasReading = (daily.get(key)?.seconds ?? 0) >= 30;
              return (
                <div
                  className={cn(
                    "calendar-day",
                    key === todayKey && "is-today",
                    hasReading && "has-reading",
                  )}
                  key={key}
                  title={
                    hasReading
                      ? `${key} · ${daily.get(key)?.articles.size} 篇 · ${formatMinutes(daily.get(key)?.seconds ?? 0)}`
                      : key
                  }
                >
                  {date.getDate()}
                </div>
              );
            })}
          </div>
          <div className="calendar-legend">
            <span className="legend-dot" /> 当天有有效阅读
          </div>
        </section>

        <section className="surface">
          <div className="section-heading m-0 px-5 pb-0 pt-5">
            <div>
              <h2 className="!text-[22px]">本周节奏</h2>
              <p>不是越多越好，而是每天留一点时间。</p>
            </div>
          </div>
          <div className="week-chart">
            {weekData.map((item) => (
              <div className="week-bar-wrap" key={item.key}>
                <span className="text-[8px] text-[#90948e]">
                  {item.minutes || ""}
                </span>
                <div
                  className="week-bar"
                  style={{
                    height: `${Math.max(3, (item.minutes / maxWeekMinutes) * 135)}px`,
                  }}
                />
                <span className="week-bar-label">{item.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="stats-columns">
        <section className="surface">
          <div className="section-heading m-0 p-5 pb-1">
            <div>
              <h2 className="!text-[22px]">学习洞察</h2>
            </div>
          </div>
          <div className="insight-list">
            <div className="insight-row">
              <span>完成阅读的文章</span>
              <strong>{completedArticles} 篇</strong>
            </div>
            <div className="insight-row">
              <span>平均每次阅读</span>
              <strong>{averageSessionMinutes} 分钟</strong>
            </div>
            <div className="insight-row">
              <span>最近一次阅读</span>
              <strong>
                {sessionList.length
                  ? formatShortDate(
                      Math.max(...sessionList.map((session) => session.startedAt)),
                    )
                  : "尚未开始"}
              </strong>
            </div>
          </div>
        </section>

        <section className="surface">
          <div className="section-heading m-0 p-5 pb-1">
            <div>
              <h2 className="!text-[22px]">本周查词</h2>
            </div>
          </div>
          <div className="insight-list">
            <div className="insight-row">
              <span>本周查词次数</span>
              <strong>
                {weekData.reduce(
                  (sum, day) => sum + (daily.get(day.key)?.lookups ?? 0),
                  0,
                )}{" "}
                次
              </strong>
            </div>
            <div className="insight-row">
              <span>本月阅读日</span>
              <strong>{monthDays} 天</strong>
            </div>
            <div className="insight-row">
              <span>保持的阅读节奏</span>
              <strong>{streak} 天连续</strong>
            </div>
          </div>
        </section>
      </div>

    </div>
  );
}
