import { z } from "zod";
import { fetchPublicText } from "@/lib/safe-fetch";
import { extractArticleFromHtml } from "@/lib/article-extraction";
import { calculateDifficulty, readingMinutes } from "@/lib/difficulty";
import { countWords, excerptFrom } from "@/lib/utils";

export const runtime = "nodejs";

const RequestSchema = z.object({
  url: z.string().url(),
});

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "请求格式无效" }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: "请输入有效的文章 URL" }, { status: 400 });
  }

  try {
    const page = await fetchPublicText(
      parsed.data.url,
      Number(process.env.ARTICLE_FETCH_TIMEOUT_MS ?? 12_000),
    );
    const article = extractArticleFromHtml(page.text, page.finalUrl);

    if (!article) {
      return Response.json(
        {
          error:
            "未能从页面中找到正文。该网站可能需要登录、限制自动抓取，或使用了暂不支持的动态渲染方式。",
          code: "EXTRACTION_FAILED",
        },
        { status: 422 },
      );
    }

    const content = article.content;
    const wordCount = countWords(content);
    if (wordCount < 60) {
      return Response.json(
        {
          error: `只提取到 ${wordCount} 个英文单词，可能是不完整页面或登录摘要。`,
          code: "CONTENT_TOO_SHORT",
          wordCount,
        },
        { status: 422 },
      );
    }

    const difficulty = calculateDifficulty(content);
    return Response.json({
      title: article.title.trim(),
      author: article.author || "未知作者",
      source: article.source,
      sourceUrl: page.finalUrl,
      content,
      excerpt: excerptFrom(content),
      wordCount,
      estimatedMinutes: readingMinutes(content),
      difficulty: difficulty.level,
      difficultyScore: difficulty.score,
      extractionStrategy: article.strategy,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "文章解析失败，请稍后重试";
    return Response.json(
      {
        error: `${message}。可以改用“粘贴正文”导入。`,
        code: "FETCH_FAILED",
      },
      { status: 422 },
    );
  }
}
