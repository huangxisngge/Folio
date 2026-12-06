import { lookupWord } from "@/lib/dictionary";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const word = new URL(request.url).searchParams.get("word")?.trim();
  if (!word || word.length > 80) {
    return Response.json({ error: "请选择一个英文单词" }, { status: 400 });
  }

  try {
    const result = await lookupWord(word);
    return Response.json(result, {
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    console.error("Dictionary lookup failed", error);
    return Response.json(
      { error: "本地词典暂时不可用，请稍后重试" },
      { status: 500 },
    );
  }
}
