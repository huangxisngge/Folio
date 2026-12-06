import { describe, expect, it } from "vitest";
import { parsePublicUrl } from "@/lib/safe-fetch";

describe("parsePublicUrl", () => {
  it("accepts a public http URL", () => {
    expect(parsePublicUrl("https://www.gutenberg.org/files/11/11-h/11-h.htm").hostname).toBe(
      "www.gutenberg.org",
    );
  });

  it("rejects localhost and private IP addresses", () => {
    expect(() => parsePublicUrl("http://localhost")).toThrow();
    expect(() => parsePublicUrl("http://127.0.0.1")).toThrow();
    expect(() => parsePublicUrl("http://192.168.1.2")).toThrow();
  });

  it("rejects non-http protocols", () => {
    expect(() => parsePublicUrl("file:///etc/passwd")).toThrow();
  });
});
