import { countWords, normalizeWord } from "@/lib/utils";

const COMMON_WORDS = new Set(
  (
    `the be to of and a in that have it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because these give day most us is are was were been being has had did does doing more very such any each few own same too should may might must shall here where why while before during through between under again further once both few many much another every different large small long high low old young right left same public private early late early often never always sometimes usually` +
    ` article read reader learn learning word language context sentence paragraph meaning practice attention focus memory mind study habit daily week month improve improvement reader text better best small quiet slowly slow detail details clear clearly simple simply change process system problem question answer idea life world city people person student teacher school university research science evidence result effect cause reason method question real true human social important possible necessary difficult easy easy read` +
    ` city cities cool heat shade tree trees air temperature summer weather climate energy building buildings design public space spaces health nature water green walk community local future change solution solutions approach challenge opportunity benefit risk care health sleep focus work create creativity brain information digital screen screens technology internet data time media news book books writing written learn learner`
  )
    .split(/\s+/)
    .filter(Boolean),
);

function sentenceSegments(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

export interface DifficultyResult {
  score: number;
  level: number;
  rareRatio: number;
  averageSentenceLength: number;
  averageWordLength: number;
}

export function calculateDifficulty(
  content: string,
  knownWords: Set<string> = new Set(),
): DifficultyResult {
  const words =
    content
      .match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)
      ?.map(normalizeWord)
      .filter(Boolean) ?? [];
  const sentences = sentenceSegments(content);
  const uniqueContentWords = Array.from(
    new Set(words.filter((word) => !COMMON_WORDS.has(word) && word.length > 2)),
  );

  const rareRatio =
    words.length === 0
      ? 0
      : words.filter((word) => !COMMON_WORDS.has(word)).length / words.length;
  const averageSentenceLength =
    sentences.length === 0 ? 0 : words.length / sentences.length;
  const averageWordLength =
    words.length === 0
      ? 0
      : words.reduce((sum, word) => sum + word.length, 0) / words.length;
  const personalUnknownRatio =
    uniqueContentWords.length === 0
      ? 0
      : uniqueContentWords.filter((word) => !knownWords.has(word)).length /
        uniqueContentWords.length;

  const base =
    0.5 * Math.min(rareRatio, 1) +
    0.3 * Math.min(averageSentenceLength / 35, 1) +
    0.2 * Math.min(Math.max(averageWordLength - 3, 0) / 5, 1);
  const score =
    knownWords.size === 0
      ? base
      : Math.min(1, base * 0.6 + personalUnknownRatio * 0.4);
  const level = Math.max(1, Math.min(5, Math.ceil(score * 5)));

  return {
    score: Math.round(score * 1000) / 1000,
    level,
    rareRatio: Math.round(rareRatio * 100) / 100,
    averageSentenceLength: Math.round(averageSentenceLength * 10) / 10,
    averageWordLength: Math.round(averageWordLength * 10) / 10,
  };
}

export function difficultyLabel(level: number): string {
  return ["A2", "B1", "B2", "C1", "C2"][Math.max(0, Math.min(4, level - 1))];
}

export function difficultyColor(level: number): string {
  return ["#47745f", "#6a7551", "#b17c3f", "#a65d4d", "#77556b"][
    Math.max(0, Math.min(4, level - 1))
  ];
}

export function readingMinutes(content: string): number {
  return Math.max(1, Math.round(countWords(content) / 210));
}
