import { readFile } from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  DictionaryDefinition,
  DictionaryResult,
} from "@/lib/types";
import { CHINESE_GLOSSES } from "@/lib/word-glosses";
import { arpabetToIpa } from "@/lib/phonetics";
import { normalizeWord } from "@/lib/utils";

type WordNetPos = "noun" | "verb" | "adj" | "adv";

interface WordNetEntry {
  pos: string;
  lemma: string;
  gloss: string;
  def?: string;
  exp?: string[];
  synonyms?: string[];
}

const WORDNET_ROOT = path.join(
  process.cwd(),
  "node_modules",
  "wordnet-db",
  "dict",
);

const ECDICT_PATH = path.join(process.cwd(), "data", "ecdict.sqlite");

const INDEX_FILES: Record<WordNetPos, string> = {
  noun: "index.noun",
  verb: "index.verb",
  adj: "index.adj",
  adv: "index.adv",
};

const DATA_FILES: Record<WordNetPos, string> = {
  noun: "data.noun",
  verb: "data.verb",
  adj: "data.adj",
  adv: "data.adv",
};

const POS_LABELS: Record<string, string> = {
  noun: "名词",
  verb: "动词",
  adj: "形容词",
  adv: "副词",
};

let indexCache: Promise<Map<WordNetPos, Map<string, string[]>>> | null = null;
let dataCache: Promise<Map<WordNetPos, Map<string, WordNetEntry>>> | null = null;
let pronunciationDictionary: Record<string, string> | null = null;
let ecdict: DatabaseSync | null = null;

interface EcdictRow {
  word: string;
  phonetic: string | null;
  translation: string | null;
}

function lookupEcdict(word: string): {
  entry: EcdictRow | null;
  lemma: string;
} {
  if (!ecdict) {
    ecdict = new DatabaseSync(ECDICT_PATH, { readOnly: true });
  }
  const statement = ecdict.prepare(
    "SELECT word, phonetic, translation FROM stardict WHERE word = ? LIMIT 1",
  );
  for (const candidate of candidateLemmas(word)) {
    const entry = statement.get(candidate) as EcdictRow | undefined;
    if (entry?.translation) return { entry, lemma: candidate };
  }
  return { entry: null, lemma: word };
}

function parseIndex(content: string): Map<string, string[]> {
  const result = new Map<string, string[]>();
  for (const line of content.split(/\r?\n/)) {
    if (!line || line.startsWith("  ")) continue;
    const fields = line.trim().split(/\s+/);
    if (fields.length < 4) continue;
    const lemma = fields[0];
    const pointerCount = Number(fields[3]);
    if (!Number.isFinite(pointerCount)) continue;
    const firstOffset = 6 + pointerCount;
    const senseCount = Number(fields[firstOffset - 2] ?? 0);
    const offsets = fields
      .slice(firstOffset, firstOffset + senseCount)
      .filter((offset) => /^\d+$/.test(offset));
    if (offsets.length > 0) result.set(lemma, offsets);
  }
  return result;
}

function parseData(content: string, pos: WordNetPos): Map<string, WordNetEntry> {
  const result = new Map<string, WordNetEntry>();
  for (const line of content.split(/\r?\n/)) {
    if (!line || line.startsWith("  ")) continue;
    const separator = line.indexOf(" | ");
    if (separator === -1) continue;
    const left = line.slice(0, separator).trim();
    const gloss = line.slice(separator + 3).trim();
    const fields = left.split(/\s+/);
    if (fields.length < 5) continue;
    const offset = fields[0];
    const wordCount = Number(fields[3]);
    if (!Number.isFinite(wordCount)) continue;
    const words: string[] = [];
    for (let index = 0; index < wordCount; index += 1) {
      const word = fields[4 + index * 2];
      if (word) words.push(word.replaceAll("_", " "));
    }
    if (words.length === 0) continue;
    const examples = Array.from(gloss.matchAll(/"([^"]+)"/g)).map(
      (match) => match[1],
    );
    const definition = gloss
      .split(";")[0]
      .replaceAll('"', "")
      .trim();
    result.set(offset, {
      pos,
      lemma: words[0],
      gloss,
      def: definition,
      exp: examples,
      synonyms: words,
    });
  }
  return result;
}

async function getIndexes(): Promise<Map<WordNetPos, Map<string, string[]>>> {
  if (!indexCache) {
    indexCache = Promise.all(
      (Object.keys(INDEX_FILES) as WordNetPos[]).map(async (pos) => {
        const content = await readFile(
          path.join(WORDNET_ROOT, INDEX_FILES[pos]),
          "utf8",
        );
        return [pos, parseIndex(content)] as const;
      }),
    ).then((entries) => new Map(entries));
  }
  return indexCache;
}

async function getData(): Promise<Map<WordNetPos, Map<string, WordNetEntry>>> {
  if (!dataCache) {
    dataCache = Promise.all(
      (Object.keys(DATA_FILES) as WordNetPos[]).map(async (pos) => {
        const content = await readFile(
          path.join(WORDNET_ROOT, DATA_FILES[pos]),
          "utf8",
        );
        return [pos, parseData(content, pos)] as const;
      }),
    ).then((entries) => new Map(entries));
  }
  return dataCache;
}

async function getPronunciations(): Promise<Record<string, string>> {
  if (pronunciationDictionary) return pronunciationDictionary;
  const imported = await import("cmu-pronouncing-dictionary");
  pronunciationDictionary =
    (imported as { dictionary?: Record<string, string> }).dictionary ?? {};
  return pronunciationDictionary;
}

function candidateLemmas(word: string): string[] {
  const candidates = new Set([word]);
  if (word.endsWith("ies")) candidates.add(`${word.slice(0, -3)}y`);
  if (word.endsWith("ves")) {
    candidates.add(`${word.slice(0, -3)}f`);
    candidates.add(`${word.slice(0, -3)}fe`);
  }
  if (word.endsWith("ing")) {
    candidates.add(word.slice(0, -3));
    candidates.add(`${word.slice(0, -3)}e`);
  }
  if (word.endsWith("ed")) {
    candidates.add(word.slice(0, -2));
    candidates.add(word.slice(0, -1));
  }
  if (word.endsWith("es")) candidates.add(word.slice(0, -2));
  if (word.endsWith("s")) candidates.add(word.slice(0, -1));
  return Array.from(candidates).filter((candidate) => candidate.length > 1);
}

async function lookupEntries(word: string): Promise<{
  entries: WordNetEntry[];
  lemma: string;
}> {
  const [indexes, data] = await Promise.all([getIndexes(), getData()]);
  for (const candidate of candidateLemmas(word)) {
    const entries: WordNetEntry[] = [];
    for (const pos of Object.keys(INDEX_FILES) as WordNetPos[]) {
      const offsets = indexes.get(pos)?.get(candidate) ?? [];
      for (const offset of offsets) {
        const entry = data.get(pos)?.get(offset);
        if (entry) entries.push(entry);
      }
    }
    if (entries.length > 0) return { entries, lemma: candidate };
  }
  return { entries: [], lemma: word };
}

export async function lookupWord(rawWord: string): Promise<DictionaryResult> {
  const word = normalizeWord(rawWord);
  if (!word) {
    return {
      word: rawWord,
      lemma: rawWord,
      phonetic: "",
      chinese: "",
      definitions: [],
      source: "WordNet 3.0 / CMU Pronouncing Dictionary",
      found: false,
    };
  }

  const [pronunciations, lookup, bilingual] = await Promise.all([
    getPronunciations(),
    lookupEntries(word),
    Promise.resolve(lookupEcdict(word)),
  ]);
  const seen = new Set<string>();
  const definitions: DictionaryDefinition[] = [];
  for (const entry of lookup.entries) {
    const meaning = entry.def || entry.gloss;
    const key = `${entry.pos}:${meaning}`;
    if (!meaning || seen.has(key)) continue;
    seen.add(key);
    definitions.push({
      partOfSpeech: POS_LABELS[entry.pos] ?? entry.pos,
      meaning,
      examples: (entry.exp ?? []).slice(0, 2),
      synonyms: (entry.synonyms ?? [])
        .filter((synonym) => synonym.toLowerCase() !== lookup.lemma)
        .slice(0, 4),
    });
    if (definitions.length >= 4) break;
  }

  const pronunciation =
    pronunciations[word] ?? pronunciations[lookup.lemma] ?? "";
  const chinese =
    CHINESE_GLOSSES[word] ??
    CHINESE_GLOSSES[lookup.lemma] ??
    bilingual.entry?.translation?.trim() ??
    "";
  return {
    word,
    lemma: lookup.lemma !== word ? lookup.lemma : bilingual.lemma,
    phonetic: pronunciation ? arpabetToIpa(pronunciation) : "",
    chinese,
    definitions,
    source:
      "ECDICT (MIT) / WordNet 3.0 / CMU Pronouncing Dictionary",
    found: definitions.length > 0 || Boolean(chinese),
  };
}
