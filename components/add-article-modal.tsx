"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  FileUp,
  Link2,
  LoaderCircle,
  Rss,
  UploadCloud,
  X,
} from "lucide-react";
import { getDb } from "@/lib/db";
import { calculateDifficulty, readingMinutes } from "@/lib/difficulty";
import type { Article } from "@/lib/types";
import {
  cn,
  countWords,
  createId,
  excerptFrom,
} from "@/lib/utils";

type ImportTab = "url" | "file" | "paste" | "rss";

const SUPPORTED_FILE_EXTENSIONS = new Set([
  "pdf",
  "docx",
  "txt",
  "md",
  "markdown",
  "html",
  "htm",
]);

interface RssItem {
  title: string;
  link: string;
  pubDate: string;
  excerpt: string;
}

interface ExtractedArticle {
  title: string;
  author: string;
  source: string;
  sourceUrl: string;
  content: string;
  excerpt: string;
  wordCount: number;
  estimatedMinutes: number;
  difficulty: number;
  difficultyScore: number;
}

function articleFromExtracted(data: ExtractedArticle): Article {
  const now = Date.now();
  return {
    id: createId("article"),
    title: data.title,
    author: data.author,
    source: data.source,
    sourceUrl: data.sourceUrl,
    content: data.content,
    excerpt: data.excerpt,
    wordCount: data.wordCount,
    estimatedMinutes: data.estimatedMinutes,
    difficulty: data.difficulty,
    difficultyScore: data.difficultyScore,
    readingProgress: 0,
    lastParagraphIndex: 0,
    fontSize: 19,
    lineHeight: 1.9,
    createdAt: now,
    updatedAt: now,
  };
}

export function AddArticleModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<ImportTab>("url");
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [source, setSource] = useState("");
  const [content, setContent] = useState("");
  const [rssUrl, setRssUrl] = useState("");
  const [rssItems, setRssItems] = useState<RssItem[]>([]);
  const [draggingFile, setDraggingFile] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showUrlFallback, setShowUrlFallback] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function saveArticle(article: Article) {
    const db = getDb();
    const duplicate = article.sourceUrl
      ? (await db.articles.toArray()).find(
          (item) => item.sourceUrl && item.sourceUrl === article.sourceUrl,
        )
      : undefined;
    if (duplicate) {
      onClose();
      router.push(`/reader/${duplicate.id}`);
      return;
    }
    await db.articles.put(article);
    onClose();
    router.push(`/reader/${article.id}`);
  }

  async function importUrl(targetUrl: string) {
    setError("");
    setSuccess("");
    setShowUrlFallback(false);
    setLoading(true);
    try {
      const response = await fetch("/api/articles/extract", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: targetUrl }),
      });
      const data = (await response.json()) as ExtractedArticle & {
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "文章解析失败");
      await saveArticle(articleFromExtracted(data));
    } catch (cause) {
      setShowUrlFallback(true);
      setError(
        cause instanceof Error
          ? cause.message
          : "文章解析失败，请改用粘贴正文",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleUrlSubmit(event: React.FormEvent) {
    event.preventDefault();
    await importUrl(url);
  }

  async function importFile(file: File) {
    setError("");
    setSuccess("");
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!SUPPORTED_FILE_EXTENSIONS.has(extension)) {
      setError("暂不支持该格式，请选择 PDF、DOCX、TXT、Markdown 或 HTML。");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError("文件超过 20 MB，请压缩或拆分后再导入。");
      return;
    }

    setSelectedFileName(file.name);
    setLoading(true);
    setSuccess(`正在从 ${file.name} 提取正文…`);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/files/extract", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as ExtractedArticle & {
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "文档解析失败");
      await saveArticle(articleFromExtracted(data));
    } catch (cause) {
      setSuccess("");
      setError(
        cause instanceof Error
          ? cause.message
          : "文档解析失败，请检查文件是否已加密或包含可复制的文字。",
      );
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handlePasteSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!title.trim() || countWords(content) < 60) {
      setError("请填写标题，并粘贴至少 60 个英文单词的正文。");
      return;
    }
    const difficulty = calculateDifficulty(content);
    const now = Date.now();
    const article: Article = {
      id: createId("article"),
      title: title.trim(),
      author: author.trim() || "未知作者",
      source: source.trim() || "用户粘贴·个人学习",
      sourceUrl: "",
      content: content.trim(),
      excerpt: excerptFrom(content),
      wordCount: countWords(content),
      estimatedMinutes: readingMinutes(content),
      difficulty: difficulty.level,
      difficultyScore: difficulty.score,
      readingProgress: 0,
      lastParagraphIndex: 0,
      fontSize: 19,
      lineHeight: 1.9,
      createdAt: now,
      updatedAt: now,
    };
    await saveArticle(article);
  }

  async function loadRss(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/rss", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: rssUrl }),
      });
      const data = (await response.json()) as {
        title?: string;
        items?: RssItem[];
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "RSS 读取失败");
      setRssItems(data.items ?? []);
      setSuccess(
        data.items?.length
          ? `已读取 ${data.items.length} 篇文章，选择一篇导入。`
          : "该订阅源暂时没有可用文章。",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "RSS 读取失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        aria-labelledby="add-article-title"
        aria-modal="true"
        className="modal-card"
        role="dialog"
      >
        <div className="modal-header">
          <div>
            <h2 id="add-article-title">添加一篇文章</h2>
            <p>把今天的阅读，变成可以继续的学习轨迹。</p>
          </div>
          <button
            aria-label="关闭"
            className="icon-button"
            onClick={onClose}
            type="button"
          >
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          <div className="tab-row">
            <button
              className={cn("tab-button", tab === "url" && "is-active")}
              onClick={() => {
                setTab("url");
                setError("");
              }}
              type="button"
            >
              <Link2 size={13} /> 链接导入
            </button>
            <button
              className={cn("tab-button", tab === "file" && "is-active")}
              onClick={() => {
                setTab("file");
                setError("");
              }}
              type="button"
            >
              <FileUp size={13} /> 本机文件
            </button>
            <button
              className={cn("tab-button", tab === "paste" && "is-active")}
              onClick={() => {
                setTab("paste");
                setError("");
              }}
              type="button"
            >
              <FileText size={13} /> 粘贴正文
            </button>
            <button
              className={cn("tab-button", tab === "rss" && "is-active")}
              onClick={() => {
                setTab("rss");
                setError("");
              }}
              type="button"
            >
              <Rss size={13} /> RSS
            </button>
          </div>

          {error && <div className="form-error">{error}</div>}
          {success && <div className="form-success">{success}</div>}

          {tab === "url" && (
            <form onSubmit={handleUrlSubmit}>
              <div className="field">
                <label htmlFor="article-url">文章 URL</label>
                <input
                  autoFocus
                  className="input"
                  id="article-url"
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://example.com/article"
                  type="url"
                  value={url}
                />
                <span className="field-hint">
                  只保存你主动导入的阅读内容。部分网站会限制抓取，此时可切换到“粘贴正文”。
                </span>
              </div>
              {showUrlFallback && url && (
                <div className="url-fallback">
                  <p>
                    如果页面需要登录或禁止自动抓取，可以在浏览器打开原文，复制正文后改用粘贴。
                  </p>
                  <div>
                    <a
                      className="button button-secondary button-small"
                      href={url}
                      rel="noreferrer"
                      target="_blank"
                    >
                      打开原文
                    </a>
                    <button
                      className="button button-primary button-small"
                      onClick={() => {
                        setTab("paste");
                        setError("");
                        setShowUrlFallback(false);
                      }}
                      type="button"
                    >
                      <FileText size={13} /> 改用粘贴正文
                    </button>
                  </div>
                </div>
              )}
              <div className="modal-actions">
                <button className="button button-secondary" onClick={onClose} type="button">
                  取消
                </button>
                <button
                  className="button button-primary"
                  disabled={loading || !url.trim()}
                  type="submit"
                >
                  {loading && <LoaderCircle className="animate-spin" size={15} />}
                  {loading ? "正在解析正文…" : "提取并开始阅读"}
                </button>
              </div>
            </form>
          )}

          {tab === "file" && (
            <div>
              <input
                accept=".pdf,.docx,.txt,.md,.markdown,.html,.htm"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void importFile(file);
                }}
                ref={fileInputRef}
                type="file"
              />
              <div
                className={cn(
                  "file-dropzone",
                  draggingFile && "is-dragging",
                  loading && "is-loading",
                )}
                onClick={() => {
                  if (!loading) fileInputRef.current?.click();
                }}
                onDragEnter={(event) => {
                  event.preventDefault();
                  if (!loading) setDraggingFile(true);
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  if (event.currentTarget === event.target) setDraggingFile(false);
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!loading) event.dataTransfer.dropEffect = "copy";
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setDraggingFile(false);
                  const file = event.dataTransfer.files?.[0];
                  if (file && !loading) void importFile(file);
                }}
                onKeyDown={(event) => {
                  if ((event.key === "Enter" || event.key === " ") && !loading) {
                    event.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                role="button"
                tabIndex={0}
              >
                <div className="file-drop-icon">
                  {loading ? (
                    <LoaderCircle className="animate-spin" size={25} />
                  ) : (
                    <UploadCloud size={25} />
                  )}
                </div>
                <h3>
                  {loading
                    ? "正在读取文档…"
                    : draggingFile
                      ? "松开即可导入"
                      : "拖拽文件到这里"}
                </h3>
                <p>
                  {selectedFileName && loading
                    ? selectedFileName
                    : "或点击选择本机文件，每次导入一篇文章"}
                </p>
                <div className="file-format-list">
                  <span>PDF</span>
                  <span>DOCX</span>
                  <span>TXT</span>
                  <span>MD</span>
                  <span>HTML</span>
                </div>
              </div>
              <p className="field-hint mt-3">
                最大 20 MB。文件只发送到本机服务解析，不会上传到第三方。
                扫描版 PDF 需先完成 OCR；旧版 .doc 请另存为 .docx。
              </p>
              <div className="modal-actions">
                <button
                  className="button button-secondary"
                  onClick={onClose}
                  type="button"
                >
                  取消
                </button>
                <button
                  className="button button-primary"
                  disabled={loading}
                  onClick={() => fileInputRef.current?.click()}
                  type="button"
                >
                  <FileUp size={15} /> 选择文件
                </button>
              </div>
            </div>
          )}

          {tab === "paste" && (
            <form onSubmit={handlePasteSubmit}>
              <div className="field">
                <label htmlFor="paste-title">标题</label>
                <input
                  className="input"
                  id="paste-title"
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="输入文章标题"
                  value={title}
                />
              </div>
              <div className="grid grid-cols-2 gap-3 max-[520px]:grid-cols-1">
                <div className="field">
                  <label htmlFor="paste-author">作者</label>
                  <input
                    className="input"
                    id="paste-author"
                    onChange={(event) => setAuthor(event.target.value)}
                    placeholder="可选"
                    value={author}
                  />
                </div>
                <div className="field">
                  <label htmlFor="paste-source">来源</label>
                  <input
                    className="input"
                    id="paste-source"
                    onChange={(event) => setSource(event.target.value)}
                    placeholder="例如：The Atlantic"
                    value={source}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="paste-content">正文</label>
                <textarea
                  className="textarea"
                  id="paste-content"
                  onChange={(event) => setContent(event.target.value)}
                  placeholder="粘贴你有权保存和学习的英文正文，段落之间保留空行…"
                  value={content}
                />
                <span className="field-hint">
                  当前 {countWords(content)} 词。内容只保存在本机浏览器。
                </span>
              </div>
              <div className="modal-actions">
                <button className="button button-secondary" onClick={onClose} type="button">
                  取消
                </button>
                <button className="button button-primary" type="submit">
                  保存并开始阅读
                </button>
              </div>
            </form>
          )}

          {tab === "rss" && (
            <form onSubmit={loadRss}>
              <div className="field">
                <label htmlFor="rss-url">RSS / Atom 地址</label>
                <input
                  className="input"
                  id="rss-url"
                  onChange={(event) => setRssUrl(event.target.value)}
                  placeholder="https://example.com/feed.xml"
                  type="url"
                  value={rssUrl}
                />
              </div>
              {rssItems.length > 0 && (
                <div className="rss-list">
                  {rssItems.map((item) => (
                    <button
                      className="rss-item"
                      disabled={!item.link || loading}
                      key={`${item.link}-${item.title}`}
                      onClick={() => void importUrl(item.link)}
                      type="button"
                    >
                      <strong>{item.title}</strong>
                      <span>{item.excerpt || item.link}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="modal-actions">
                <button className="button button-secondary" onClick={onClose} type="button">
                  取消
                </button>
                <button
                  className="button button-primary"
                  disabled={loading || !rssUrl.trim()}
                  type="submit"
                >
                  {loading && <LoaderCircle className="animate-spin" size={15} />}
                  {loading ? "正在读取订阅…" : "读取订阅"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
