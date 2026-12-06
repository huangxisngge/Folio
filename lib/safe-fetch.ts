import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;

function isPrivateIpv4(address: string): boolean {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => Number.isNaN(part))) return true;
  return (
    parts[0] === 10 ||
    parts[0] === 127 ||
    (parts[0] === 169 && parts[1] === 254) ||
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168) ||
    (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) ||
    parts[0] === 0
  );
}

function isPrivateIp(address: string): boolean {
  const normalized = address.toLowerCase();
  const version = isIP(normalized);
  if (version === 0) return false;
  if (version === 4) return isPrivateIpv4(normalized);
  if (version === 6) {
    return (
      normalized === "::1" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe8") ||
      normalized.startsWith("fe9") ||
      normalized.startsWith("fea") ||
      normalized.startsWith("feb") ||
      normalized.startsWith("::ffff:127.") ||
      normalized.startsWith("::ffff:10.") ||
      normalized.startsWith("::ffff:192.168.")
    );
  }
  return true;
}

export function parsePublicUrl(rawUrl: string): URL {
  const url = new URL(rawUrl);
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("只支持 http 或 https 链接");
  }
  if (
    url.hostname === "localhost" ||
    url.hostname.endsWith(".local") ||
    isPrivateIp(url.hostname)
  ) {
    throw new Error("出于安全限制，不能访问本地或私有网络地址");
  }
  return url;
}

export async function assertPublicHost(url: URL): Promise<void> {
  const addresses = await lookup(url.hostname, { all: true });
  if (addresses.length === 0 || addresses.some(({ address }) => isPrivateIp(address))) {
    throw new Error("目标地址解析到了私有网络");
  }
}

export async function fetchPublicText(
  rawUrl: string,
  timeoutMs = 12_000,
): Promise<{ text: string; finalUrl: string; contentType: string }> {
  const url = parsePublicUrl(rawUrl);
  await assertPublicHost(url);

  const response = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      accept:
        "text/html,application/xhtml+xml,application/xml,text/xml,application/rss+xml,text/plain;q=0.9,*/*;q=0.5",
      "accept-language": "en-US,en;q=0.9",
    },
  });

  if (!response.ok) {
    throw new Error(`目标网站返回了 ${response.status}`);
  }

  const finalUrl = response.url || url.toString();
  await assertPublicHost(new URL(finalUrl));

  const declaredSize = Number(response.headers.get("content-length") ?? 0);
  if (declaredSize > MAX_RESPONSE_BYTES) {
    throw new Error("网页内容过大，无法作为文章导入");
  }

  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > MAX_RESPONSE_BYTES) {
    throw new Error("网页内容超过 4 MB，已停止导入");
  }

  return {
    text: new TextDecoder("utf-8").decode(buffer),
    finalUrl,
    contentType: response.headers.get("content-type") ?? "",
  };
}
