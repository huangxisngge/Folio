import Dexie, { type EntityTable } from "dexie";
import type {
  AppSetting,
  Article,
  ArticleVocabulary,
  ReadingSession,
  ReviewLog,
  Vocabulary,
} from "@/lib/types";
import { createDemoArticles } from "@/lib/demo-articles";
import {
  countTextParagraphs,
  reflowFlatText,
} from "@/lib/document-text";

class FolioDatabase extends Dexie {
  articles!: EntityTable<Article, "id">;
  vocabulary!: EntityTable<Vocabulary, "id">;
  articleVocabulary!: EntityTable<ArticleVocabulary, "id">;
  sessions!: EntityTable<ReadingSession, "id">;
  reviewLogs!: EntityTable<ReviewLog, "id">;
  settings!: EntityTable<AppSetting, "key">;

  constructor() {
    super("folio-reading-companion");
    this.version(1).stores({
      articles: "id, updatedAt, lastReadAt, createdAt",
      vocabulary:
        "id, normalizedWord, mastery, reviewDueAt, createdAt, updatedAt",
      articleVocabulary:
        "id, articleId, vocabularyId, [articleId+vocabularyId]",
      sessions: "id, localDate, articleId, startedAt",
      reviewLogs: "++id, vocabularyId, articleId, reviewedAt",
      settings: "key",
    });
    this.version(2)
      .stores({
        articles: "id, updatedAt, lastReadAt, createdAt",
        vocabulary:
          "id, normalizedWord, mastery, reviewDueAt, createdAt, updatedAt",
        articleVocabulary:
          "id, articleId, vocabularyId, [articleId+vocabularyId]",
        sessions: "id, localDate, articleId, startedAt",
        reviewLogs: "++id, vocabularyId, articleId, reviewedAt",
        settings: "key",
      })
      .upgrade(async (transaction) => {
        const articles = await transaction.table<Article>("articles").toArray();
        for (const article of articles) {
          if (
            article.source.startsWith("本机文件") &&
            countTextParagraphs(article.content) < 2 &&
            article.content.length >= 360
          ) {
            const content = reflowFlatText(article.content, 3);
            if (content !== article.content) {
              await transaction
                .table<Article>("articles")
                .update(article.id, { content, updatedAt: Date.now() });
            }
          }
        }
      });
  }
}

let database: FolioDatabase | null = null;

export function getDb(): FolioDatabase {
  if (typeof window === "undefined") {
    throw new Error("Folio database is only available in the browser.");
  }
  if (!database) database = new FolioDatabase();
  return database;
}

export async function ensureSeedData(): Promise<void> {
  if (typeof window === "undefined") return;

  const db = getDb();
  const seeded = await db.settings.get("seed-version");
  if (seeded?.value === "1") return;

  await db.transaction("rw", db.articles, db.settings, async () => {
    const articleCount = await db.articles.count();
    if (articleCount === 0) {
      await db.articles.bulkAdd(createDemoArticles());
    }
    await db.settings.put({ key: "seed-version", value: "1" });
  });

  if (navigator.storage?.persist) {
    void navigator.storage.persist();
  }
}

export async function deleteArticleWithVocabulary(
  articleId: string,
): Promise<void> {
  const db = getDb();
  await db.transaction(
    "rw",
    db.articles,
    db.articleVocabulary,
    db.sessions,
    async () => {
      await db.articles.delete(articleId);
      await db.articleVocabulary.where("articleId").equals(articleId).delete();
      await db.sessions.where("articleId").equals(articleId).delete();
    },
  );
}

export async function exportStudyData(): Promise<string> {
  const db = getDb();
  const [articles, vocabulary, articleVocabulary, sessions, reviewLogs] =
    await Promise.all([
      db.articles.toArray(),
      db.vocabulary.toArray(),
      db.articleVocabulary.toArray(),
      db.sessions.toArray(),
      db.reviewLogs.toArray(),
    ]);

  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      version: 1,
      articles,
      vocabulary,
      articleVocabulary,
      sessions,
      reviewLogs,
    },
    null,
    2,
  );
}
