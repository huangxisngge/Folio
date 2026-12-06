import type { Article } from "@/lib/types";
import { calculateDifficulty, readingMinutes } from "@/lib/difficulty";
import { countWords, excerptFrom } from "@/lib/utils";

interface DemoSource {
  id: string;
  title: string;
  author: string;
  source: string;
  content: string;
}

const DEMO_SOURCES: DemoSource[] = [
  {
    id: "demo-reading-slowly",
    title: "The Quiet Power of Reading Slowly",
    author: "Mira Chen",
    source: "OpenLearn Journal · 原创演示文章",
    content: `Most reading advice begins with speed. We are told to scan more articles, finish more books, and collect more words. Yet fluent readers rarely treat reading as a race. They move at different speeds for different purposes, slowing down when a sentence asks them to notice a pattern, question an assumption, or connect a new idea with something they already know.

This kind of deliberate reading is not passive. It is an active process of prediction, retrieval, and revision. Before turning to a difficult word, an experienced reader may use the surrounding context to guess its approximate meaning. The dictionary confirms or corrects that prediction. Because the reader has already made a mental commitment, the definition is more likely to become part of their usable vocabulary.

Researchers often describe memory as a network rather than a shelf. A word is easier to recall when it is connected to a scene, a question, or a personal observation. This is why context matters so much. Learning that "retention" means the ability to keep information is useful. Remembering that the word appeared in a paragraph about how sleep improves memory makes the meaning easier to retrieve later.

Cognitive science also suggests that small moments of difficulty can support learning. If an app removes every challenge and translates every sentence immediately, it may increase short-term comfort while reducing long-term retention. A better system offers a quiet first explanation, then invites the reader to test their understanding. It preserves fluency without pretending that learning happens without effort.

The practical lesson is simple. Choose a text that is slightly above your current level. Read one section without interrupting yourself. When a word genuinely blocks comprehension, look it up and save the sentence around it. At the end of the reading session, review two or three of those words before moving on. That final act of retrieval helps consolidate the encounter while the context is still fresh.

Reading slowly does not mean reading every article slowly. It means giving important ideas enough time to leave a trace. A sustainable vocabulary habit is built not from the number of words collected, but from the number of meaningful encounters a learner can recall, reuse, and gradually make their own.`,
  },
  {
    id: "demo-cities-shade",
    title: "Why Cities Need More Shade",
    author: "Noah Lin",
    source: "OpenLearn Journal · 原创演示文章",
    content: `On a hot summer afternoon, the temperature difference between a bare pavement and a tree-lined street can feel dramatic. Shade is not only a comfort feature. It is a piece of public health infrastructure that affects how people move through a city, how much energy buildings consume, and who is able to spend time outdoors.

Trees provide shade through their leaves, but their benefits extend beyond the surface. They release water vapor, reduce the heat absorbed by roads, and create cooler spaces for walking and social contact. A mature tree can serve a neighborhood for decades, yet urban trees are often treated as decoration rather than long-term infrastructure.

A successful approach does not simply plant as many trees as possible. Cities must consider soil, water, maintenance, and the needs of local residents. Young trees need years of care before they provide substantial shade. If a community has no plan for that care, the initial planting can become a short-lived public relations event instead of a lasting solution.

Some neighborhoods have far fewer trees than others. This unequal distribution of shade can turn a daily walk into a health risk during extreme heat. Public spaces, bus stops, schools, and playgrounds are especially important candidates for improvement. Shade structures can provide immediate relief while trees grow, but temporary structures should complement living infrastructure rather than replace it.

The challenge is not a lack of possible solutions. It is the difficulty of coordinating long-term planning with short-term budgets. A city that genuinely values shade will measure the result not only by the number of trees planted, but by how many survive, how much space they cover, and whether residents can actually use the cooler streets they create.`,
  },
];

export function createDemoArticles(now = Date.now()): Article[] {
  return DEMO_SOURCES.map((source, index) => {
    const difficulty = calculateDifficulty(source.content);
    return {
      id: source.id,
      title: source.title,
      author: source.author,
      source: source.source,
      sourceUrl: "",
      content: source.content,
      excerpt: excerptFrom(source.content),
      wordCount: countWords(source.content),
      estimatedMinutes: readingMinutes(source.content),
      difficulty: difficulty.level,
      difficultyScore: difficulty.score,
      readingProgress: 0,
      lastParagraphIndex: 0,
      fontSize: 19,
      lineHeight: 1.9,
      createdAt: now - index * 86_400_000,
      updatedAt: now - index * 86_400_000,
    };
  });
}
