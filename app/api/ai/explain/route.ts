import { z } from "zod";

export const runtime = "nodejs";

const RequestSchema = z.object({
  mode: z.enum(["context", "sentence"]).default("context"),
  word: z.string().trim().max(80).optional(),
  sentence: z.string().trim().min(1).max(1_500),
  paragraph: z.string().trim().max(3_000).optional(),
  localMeaning: z.string().trim().max(1_000).optional(),
});

const ResultSchema = z.object({
  contextMeaning: z.string(),
  likelySense: z.string(),
  partOfSpeech: z.string(),
  explanation: z.string(),
  confidence: z.number().min(0).max(1),
});

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
  const candidate = fenced ?? text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("模型未返回 JSON");
  return JSON.parse(candidate.slice(start, end + 1));
}

export async function POST(request: Request) {
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  const baseUrl = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(
    /\/$/,
    "",
  );

  if (!apiKey || !model) {
    return Response.json(
      {
        error: "AI 语境解释尚未配置，本地词典与复习功能不受影响。",
        configured: false,
      },
      { status: 503 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "请求格式无效" }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(payload);
  if (!parsed.success || (parsed.data.mode === "context" && !parsed.data.word)) {
    return Response.json({ error: "缺少需要解释的单词或句子" }, { status: 400 });
  }

  const input = parsed.data;
  const task =
    input.mode === "context"
      ? `解释单词 "${input.word}" 在当前句子中的准确含义。只解释当前语境，不罗列所有词义。`
      : "分析所给长难句：提取主干、说明从句和连接关系，并给出自然的中文解释。";
  const systemPrompt = `你是一名严谨的英语阅读教练，面向中文学习者。
${task}
本地词典信息仅供参考：${input.localMeaning || "无"}。
只返回一个 JSON 对象，不要使用 Markdown。字段必须为：
{"contextMeaning":"当前语境中的中文释义","likelySense":"最可能的英文义项","partOfSpeech":"词性或句法角色","explanation":"简洁解释，长难句分析可写主干与从句关系","confidence":0到1之间的小数}`;

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      signal: AbortSignal.timeout(
        Number(process.env.AI_REQUEST_TIMEOUT_MS ?? 20_000),
      ),
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `句子：${input.sentence}\n段落：${input.paragraph || input.sentence}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error("AI provider error", response.status, detail.slice(0, 500));
      return Response.json(
        {
          error: "AI 服务暂时不可用，请继续使用本地词典。",
          configured: true,
        },
        { status: 502 },
      );
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("AI response was empty");
    const result = ResultSchema.parse(extractJson(content));
    return Response.json({ ...result, configured: true });
  } catch (error) {
    console.error("AI context explanation failed", error);
    return Response.json(
      {
        error: "AI 解释超时或返回格式异常，本地词典仍可使用。",
        configured: true,
      },
      { status: 502 },
    );
  }
}
