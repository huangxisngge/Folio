export type Mastery = 0 | 1 | 2;

export type ReviewRating = "forgot" | "fuzzy" | "mastered";

export interface DictionaryDefinition {
  partOfSpeech: string;
  meaning: string;
  examples: string[];
  synonyms: string[];
}

export interface Vocabulary {
  id: string;
  word: string;
  normalizedWord: string;
  lemma: string;
  phonetic: string;
  chinese: string;
  definitions: DictionaryDefinition[];
  dictionarySource: string;
  mastery: Mastery;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  reviewDueAt: number;
  lastRating?: ReviewRating;
  lastReviewedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface Article {
  id: string;
  title: string;
  author: string;
  source: string;
  sourceUrl: string;
  content: string;
  excerpt: string;
  wordCount: number;
  estimatedMinutes: number;
  difficulty: number;
  difficultyScore: number;
  readingProgress: number;
  lastParagraphIndex: number;
  fontSize: number;
  lineHeight: number;
  createdAt: number;
  updatedAt: number;
  lastReadAt?: number;
  completedAt?: number;
}

export interface ArticleVocabulary {
  id: string;
  articleId: string;
  vocabularyId: string;
  contextSentence: string;
  paragraphIndex: number;
  createdAt: number;
}

export interface ReadingSession {
  id: string;
  localDate: string;
  articleId: string;
  durationSeconds: number;
  progressStart: number;
  progressCurrent: number;
  lookupCount: number;
  startedAt: number;
  endedAt: number;
}

export interface ReviewLog {
  id?: number;
  vocabularyId: string;
  articleId?: string;
  rating: ReviewRating;
  previousInterval: number;
  nextInterval: number;
  reviewedAt: number;
}

export interface AppSetting {
  key: string;
  value: string;
}

export interface DictionaryResult {
  word: string;
  lemma: string;
  phonetic: string;
  chinese: string;
  definitions: DictionaryDefinition[];
  source: string;
  found: boolean;
  suggestions?: string[];
}

export interface AiContextResult {
  contextMeaning: string;
  likelySense: string;
  partOfSpeech: string;
  explanation: string;
  confidence: number;
}
