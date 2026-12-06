import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";
import { normalizeExtractedText } from "@/lib/document-text";
import { countWords, shortHost } from "@/lib/utils";

export interface ExtractedArticle {
  title: string;
  author: string;
  source: string;
  content: string;
  strategy: "json-ld" | "readability" | "dom" | "next-flight";
  score: number;
}

interface Candidate {
  content: string;
  strategy: ExtractedArticle["strategy"];
  score: number;
}

interface ArticleMetadata {
  title: string;
  author: string;
  source: string;
  jsonLdBodies: string[];
}

function metaContent(document: Document, selector: string): string {
  return document.querySelector<HTMLMetaElement>(selector)?.content?.trim() ?? "";
}

function normalizeTitle(value: string): string {
  return value
    .replace(/\s*[|｜—–]\s*(AI Level English|AI 分级阅读).*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function collectJsonLd(document: Document): {
  title: string;
  author: string;
  bodies: string[];
} {
  let title = "";
  let author = "";
  const bodies: string[] = [];

  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!value || typeof value !== "object") return;

    const object = value as Record<string, unknown>;
    const type = object["@type"];
    const types = Array.isArray(type) ? type : [type];
    const isArticle = types.some(
      (item) =>
        typeof item === "string" &&
        ["Article", "NewsArticle", "BlogPosting", "Report"].includes(item),
    );

    if (isArticle) {
      if (!title && typeof object.headline === "string") {
        title = object.headline.trim();
      }
      if (!author) {
        if (typeof object.author === "string") author = object.author.trim();
        if (
          object.author &&
          typeof object.author === "object" &&
          "name" in object.author
        ) {
          const name = (object.author as { name?: unknown }).name;
          if (typeof name === "string") author = name.trim();
        }
      }
      if (typeof object.articleBody === "string") {
        bodies.push(object.articleBody);
      }
    }

    for (const nested of Object.values(object)) visit(nested);
  };

  for (const script of document.querySelectorAll<HTMLScriptElement>(
    'script[type="application/ld+json"]',
  )) {
    try {
      visit(JSON.parse(script.textContent ?? ""));
    } catch {
      // Invalid metadata should not prevent other extraction strategies.
    }
  }
  return { title, author, bodies };
}

function metadataFromDocument(
  document: Document,
  url: string,
): ArticleMetadata {
  const jsonLd = collectJsonLd(document);
  const rawTitle =
    jsonLd.title ||
    metaContent(document, 'meta[property="og:title"]') ||
    metaContent(document, 'meta[name="twitter:title"]') ||
    document.title;
  return {
    title: normalizeTitle(rawTitle),
    author:
      jsonLd.author ||
      metaContent(document, 'meta[name="author"]') ||
      metaContent(document, 'meta[property="article:author"]'),
    source:
      metaContent(document, 'meta[property="og:site_name"]') || shortHost(url),
    jsonLdBodies: jsonLd.bodies,
  };
}

function scoreCandidate(content: string): number {
  const text = normalizeExtractedText(content);
  const words = countWords(text);
  if (words < 35) return -Infinity;
  const sentenceEnds = (text.match(/[.!?](?:["'”’)\]]|(?=\s|$))/g) ?? []).length;
  if (sentenceEnds < 2) return -Infinity;
  const codeMarkers = (
    text.match(/className|dangerouslySetInnerHTML|\$L\d+|__next_f|children":/g) ??
    []
  ).length;
  const pathMarkers = (text.match(/\.js\b|_next\/static|\?dpl=/g) ?? []).length;
  if (codeMarkers > 4 || pathMarkers > 1) return -Infinity;
  const paragraphBonus = Math.min(
    80,
    (text.match(/\n\s*\n/g)?.length ?? 0) * 12,
  );
  return words + sentenceEnds * 18 + paragraphBonus - codeMarkers * 90;
}

function readableCandidate(html: string, url: string): Candidate | null {
  const dom = new JSDOM(html, { url });
  const article = new Readability(dom.window.document, {
    charThreshold: 120,
  }).parse();
  if (!article?.textContent) return null;
  const content = normalizeExtractedText(article.textContent);
  const score = scoreCandidate(content);
  return Number.isFinite(score)
    ? { content, strategy: "readability", score }
    : null;
}

function domCandidate(html: string, url: string): Candidate | null {
  const dom = new JSDOM(html, { url });
  const document = dom.window.document;
  const root =
    document.querySelector("article") ??
    document.querySelector("main") ??
    document.querySelector('[role="main"]');
  if (!root) return null;
  root
    .querySelectorAll("script,style,noscript,nav,footer,form")
    .forEach((node) => node.remove());
  const blocks = Array.from(root.querySelectorAll("h1,h2,h3,h4,p,li,blockquote"))
    .map((node) => node.textContent?.replace(/\s+/g, " ").trim() ?? "")
    .filter((text) => text.length > 20);
  const content = normalizeExtractedText(blocks.join("\n\n"));
  const score = scoreCandidate(content);
  return Number.isFinite(score) ? { content, strategy: "dom", score } : null;
}

function nextFlightCandidates(html: string): Candidate[] {
  const candidates: Candidate[] = [];
  const pattern =
    /self\.__next_f\.push\(\[1,\s*("(?:\\.|[^"\\])*")\s*\]\)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    try {
      const payload = JSON.parse(match[1]) as string;
      const content = normalizeExtractedText(payload);
      const score = scoreCandidate(content);
      if (Number.isFinite(score)) {
        candidates.push({ content, strategy: "next-flight", score });
      }
    } catch {
      // A malformed Flight chunk is ignored in favor of later chunks.
    }
  }
  return candidates;
}

function inferAuthorFromContent(content: string): string {
  const match = content
    .slice(0, 4_000)
    .match(/(?:^|\n\s*\n)By\s+([^\n]{2,100})/i);
  if (!match) return "";
  return match[1].split(/\s+edited by\s+/i)[0].trim();
}

export function extractArticleFromHtml(
  html: string,
  url: string,
): ExtractedArticle | null {
  const dom = new JSDOM(html, { url });
  const metadata = metadataFromDocument(dom.window.document, url);
  const candidates: Candidate[] = [];

  for (const body of metadata.jsonLdBodies) {
    const content = normalizeExtractedText(body);
    const score = scoreCandidate(content);
    if (Number.isFinite(score)) {
      candidates.push({ content, strategy: "json-ld", score });
    }
  }

  const readable = readableCandidate(html, url);
  if (readable) candidates.push(readable);
  const domArticle = domCandidate(html, url);
  if (domArticle) candidates.push(domArticle);
  candidates.push(...nextFlightCandidates(html));

  const best = candidates.sort((a, b) => b.score - a.score)[0];
  if (!best) return null;
  return {
    title: metadata.title || "未命名文章",
    author:
      metadata.author || inferAuthorFromContent(best.content) || "未知作者",
    source: metadata.source,
    content: best.content,
    strategy: best.strategy,
    score: best.score,
  };
}
