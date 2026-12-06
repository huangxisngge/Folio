export function cn(
  ...classes: Array<string | false | null | undefined>
): string {
  return classes.filter(Boolean).join(" ");
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizeWord(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[’']s$/i, "")
    .replace(/^[^a-z]+|[^a-z-]+$/gi, "");
}

export function countWords(text: string): number {
  return text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)?.length ?? 0;
}

export function splitParagraphs(content: string): string[] {
  return content
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export function excerptFrom(text: string, maxLength = 180): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  return normalized.length > maxLength
    ? `${normalized.slice(0, maxLength).trim()}…`
    : normalized;
}

export function shortHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "网页文章";
  }
}

export function formatMinutes(seconds: number): string {
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} 秒`;
  return `${Math.round(seconds / 60)} 分钟`;
}

export function percent(value: number): string {
  return `${Math.round(clamp(value, 0, 100))}%`;
}

export function sentenceAtOffset(text: string, offset: number): string {
  const safeOffset = clamp(offset, 0, text.length);
  const sentencePattern = /[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g;
  let match: RegExpExecArray | null;

  while ((match = sentencePattern.exec(text)) !== null) {
    const end = match.index + match[0].length;
    if (safeOffset >= match.index && safeOffset <= end) {
      return match[0].trim();
    }
  }

  return text.trim();
}

export function wordCountBand(count: number): string {
  if (count < 250) return "短读";
  if (count < 600) return "中篇";
  return "长读";
}

export function createId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`;
}

export function nowMs(): number {
  return Date.now();
}
