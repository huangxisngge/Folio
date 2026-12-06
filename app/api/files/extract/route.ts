import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { calculateDifficulty, readingMinutes } from "@/lib/difficulty";
import { reflowFlatText } from "@/lib/document-text";
import { countWords, excerptFrom } from "@/lib/utils";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_PDF_PAGES = 80;
const TEXT_EXTENSIONS = new Set(["txt", "md", "markdown"]);
const HTML_EXTENSIONS = new Set(["html", "htm"]);

function getExtension(filename: string): string {
  return filename.split(".").pop()?.toLowerCase() ?? "";
}

function titleFromFilename(filename: string): string {
  return filename
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeExtractedText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function markdownToText(markdown: string): string {
  const blocks: string[] = [];
  let paragraph: string[] = [];

  const cleanInline = (value: string) =>
    value
      .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
      .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
      .replace(/[*_~`]/g, "")
      .trim();
  const flushParagraph = () => {
    const text = cleanInline(paragraph.join(" "));
    if (text) blocks.push(text);
    paragraph = [];
  };

  let inCode = false;
  for (const rawLine of markdown.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (line.startsWith("```")) {
      flushParagraph();
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    if (!line) {
      flushParagraph();
      continue;
    }

    const heading = line.match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      flushParagraph();
      blocks.push(cleanInline(heading[1]));
      continue;
    }

    const listItem = line.match(/^[-*+]\s+(.+)$/);
    if (listItem) {
      flushParagraph();
      blocks.push(`• ${cleanInline(listItem[1])}`);
      continue;
    }

    const quote = line.match(/^>\s?(.+)$/);
    if (quote) {
      flushParagraph();
      blocks.push(cleanInline(quote[1]));
      continue;
    }
    paragraph.push(line);
  }
  flushParagraph();
  return blocks.join("\n\n");
}

function extractMarkdownTitle(markdown: string): {
  title: string;
  body: string;
} {
  const match = markdown.match(/^#\s+(.+)$/m);
  if (!match) return { title: "", body: markdown };
  return {
    title: match[1].replace(/[*_~`[\]]/g, "").trim(),
    body: markdown.replace(match[0], ""),
  };
}

function blocksFromHtml(html: string): string {
  const dom = new JSDOM(`<body>${html}</body>`);
  const blocks = Array.from(
    dom.window.document.querySelectorAll("h1,h2,h3,h4,p,li,blockquote"),
  )
    .map((node) => node.textContent?.replace(/\s+/g, " ").trim() ?? "")
    .filter((text) => text.length > 0);
  return Array.from(new Set(blocks)).join("\n\n");
}

function textFromHtml(html: string): {
  title: string;
  author: string;
  content: string;
} {
  const dom = new JSDOM(html);
  const article = new Readability(dom.window.document).parse();
  if (article?.textContent?.trim()) {
    const structuredContent = blocksFromHtml(article.content || "");
    return {
      title: article.title?.trim() || "",
      author: article.byline?.trim() || "",
      content:
        structuredContent || normalizeExtractedText(article.textContent),
    };
  }

  const title = dom.window.document.title?.trim() || "";
  dom.window.document
    .querySelectorAll("script,style,noscript,svg,canvas,nav,footer")
    .forEach((node) => node.remove());
  return {
    title,
    author: "",
    content: normalizeExtractedText(
      dom.window.document.body?.textContent ?? "",
    ),
  };
}

async function pdfText(buffer: Uint8Array): Promise<string> {
  const pdf = await getDocumentProxy(buffer, { maxImageSize: 16_777_216 });
  if (pdf.numPages > MAX_PDF_PAGES) {
    throw new Error(`PDF 共 ${pdf.numPages} 页，超过当前 ${MAX_PDF_PAGES} 页限制`);
  }
  const result = await extractText(pdf, { mergePages: false });
  const pages = Array.isArray(result.text) ? result.text : [result.text];
  return pages
    .map((page) => reflowFlatText(normalizeExtractedText(page), 3))
    .filter(Boolean)
    .join("\n\n");
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "文件上传格式无效" }, { status: 400 });
  }

  const uploaded = formData.get("file");
  if (
    !uploaded ||
    typeof uploaded !== "object" ||
    !("arrayBuffer" in uploaded) ||
    !("name" in uploaded)
  ) {
    return Response.json({ error: "请选择一个文档文件" }, { status: 400 });
  }

  const file = uploaded as File;
  if (file.size === 0) {
    return Response.json({ error: "文件内容为空" }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return Response.json(
      { error: "文件超过 20 MB，请压缩或拆分后再导入" },
      { status: 413 },
    );
  }

  const extension = getExtension(file.name);
  const supported =
    extension === "pdf" ||
    extension === "docx" ||
    TEXT_EXTENSIONS.has(extension) ||
    HTML_EXTENSIONS.has(extension);
  if (!supported) {
    return Response.json(
      {
        error:
          "暂不支持该格式。请使用 PDF、DOCX、TXT、Markdown 或 HTML 文件。",
      },
      { status: 415 },
    );
  }

  try {
    const buffer = new Uint8Array(await file.arrayBuffer());
    let content = "";
    let metadataTitle = "";
    let author = "";

    if (extension === "pdf") {
      content = await pdfText(buffer);
    } else if (extension === "docx") {
      const result = await mammoth.convertToHtml({
        buffer: Buffer.from(buffer),
      });
      content = blocksFromHtml(result.value);
    } else if (TEXT_EXTENSIONS.has(extension)) {
      const text = new TextDecoder("utf-8").decode(buffer);
      if (extension === "md" || extension === "markdown") {
        const markdown = extractMarkdownTitle(text);
        metadataTitle = markdown.title;
        content = normalizeExtractedText(markdownToText(markdown.body));
      } else {
        content = normalizeExtractedText(text);
      }
    } else {
      const html = new TextDecoder("utf-8").decode(buffer);
      const extracted = textFromHtml(html);
      content = extracted.content;
      metadataTitle = extracted.title;
      author = extracted.author;
    }

    content = normalizeExtractedText(content);

    if (countWords(content) < 40) {
      return Response.json(
        {
          error:
            "未能提取到足够的英文正文。扫描版 PDF 需要先做 OCR，或改用可复制文字的文档。",
        },
        { status: 422 },
      );
    }

    const difficulty = calculateDifficulty(content);
    const title = metadataTitle || titleFromFilename(file.name);
    return Response.json({
      title,
      author: author || "未知作者",
      source: `本机文件 · ${file.name}`,
      sourceUrl: "",
      content,
      excerpt: excerptFrom(content),
      wordCount: countWords(content),
      estimatedMinutes: readingMinutes(content),
      difficulty: difficulty.level,
      difficultyScore: difficulty.score,
    });
  } catch (error) {
    console.error("Local document extraction failed", error);
    const message =
      error instanceof Error ? error.message : "文档解析失败";
    return Response.json(
      {
        error: `${message}。如果文件已加密或为扫描版，请解除限制或先进行 OCR。`,
      },
      { status: 422 },
    );
  }
}
