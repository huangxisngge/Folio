import Parser from "rss-parser";
import { z } from "zod";
import { fetchPublicText } from "@/lib/safe-fetch";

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
    return Response.json({ error: "请输入有效的 RSS 地址" }, { status: 400 });
  }

  try {
    const feedPage = await fetchPublicText(parsed.data.url);
    const parser = new Parser();
    const feed = await parser.parseString(feedPage.text);
    return Response.json({
      title: feed.title || "RSS 订阅",
      items: (feed.items ?? []).slice(0, 20).map((item) => ({
        title: item.title || "无标题",
        link: item.link || "",
        pubDate: item.pubDate || "",
        excerpt: (item.contentSnippet || "").slice(0, 220),
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "RSS 读取失败";
    return Response.json({ error: message }, { status: 422 });
  }
}
