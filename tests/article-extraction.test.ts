import { describe, expect, it } from "vitest";
import { extractArticleFromHtml } from "@/lib/article-extraction";

describe("web article extraction", () => {
  it("extracts a Next.js Flight article that Readability cannot see", () => {
    const article = [
      "China has approved a new medical device for people with spinal cord injuries.",
      "The implant is designed to help patients regain some control over movement.",
      "Researchers say the decision is an important step for brain-computer interfaces.",
      "Clinical teams will continue to monitor patients after the treatment.",
      "The technology still requires careful evaluation and long-term medical follow-up.",
    ].join("\n\n");
    const payload = JSON.stringify(article);
    const html = `<!doctype html><html><head>
      <title>Brain Implant News | Example</title>
      <meta property="og:site_name" content="Example Science">
    </head><body><main><p>Loading article.</p></main>
      <script>self.__next_f.push([1,${payload}])</script>
    </body></html>`;

    const result = extractArticleFromHtml(html, "https://example.com/article/1");
    expect(result?.strategy).toBe("next-flight");
    expect(result?.content).toContain("brain-computer interfaces");
    expect(result?.source).toBe("Example Science");
  });

  it("uses JSON-LD articleBody when structured data is available", () => {
    const body =
      "A well-designed reading tool reduces unnecessary interruption. It keeps useful context close to the word being studied. Review then turns that context into durable knowledge. Learners can return to the original sentence and recall why the word mattered.";
    const html = `<html><head><title>Fallback</title>
      <script type="application/ld+json">${JSON.stringify({
        "@type": "Article",
        headline: "Reading With Context",
        author: { "@type": "Person", name: "Alex Reader" },
        articleBody: body,
      })}</script></head><body><p>Short shell.</p></body></html>`;

    const result = extractArticleFromHtml(html, "https://example.com/reading");
    expect(result?.strategy).toBe("json-ld");
    expect(result?.title).toBe("Reading With Context");
    expect(result?.author).toBe("Alex Reader");
  });
});
