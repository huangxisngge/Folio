export function normalizeExtractedText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function reflowFlatText(
  text: string,
  sentencesPerParagraph = 3,
): string {
  const compact = text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!compact || compact.length < 180) return compact;

  const sentences =
    compact.match(/[^.!?]+(?:[.!?]+["'”’)\]]*|$)/g)?.map((item) => item.trim()) ??
    [];
  if (sentences.length <= sentencesPerParagraph) return compact;

  const paragraphs: string[] = [];
  for (let index = 0; index < sentences.length; index += sentencesPerParagraph) {
    const paragraph = sentences
      .slice(index, index + sentencesPerParagraph)
      .join(" ")
      .trim();
    if (paragraph) paragraphs.push(paragraph);
  }
  return paragraphs.join("\n\n");
}

export function countTextParagraphs(text: string): number {
  return text.split(/\n\s*\n/).filter((paragraph) => paragraph.trim()).length;
}
