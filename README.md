# Folio · 外刊学习助手

Folio 是一个本地优先的英语阅读学习工具。它把文章导入、纯净阅读、划词查义、生词保存、掌握度标记、阅读进度、读完复习和每日打卡连接成一个真实可运行的学习闭环。

产品重点是降低阅读过程中的摩擦，同时避免生词只被“收藏”却不被复习。用户读完后，本篇生词会立即变成复习卡，并按照简化 SM-2 规则安排下次复习时间。

> **2026 协同码力实践挑战 · 原创赛道 · 赛题 1「外刊学习助手」**
>
> 参赛者：**黄香格** · 学号 **202400300143** · **个人参赛**（无团队、无成员排名）

| 提交材料 | 位置 | 说明 |
| --- | --- | --- |
| 项目演示视频 | [docs/demo/demo.mp4](docs/demo/demo.mp4) | 1 分 45 秒，展示基础与进阶功能 |
| 开发文档 | [docs/开发文档.md](docs/开发文档.md) · [PDF 排版版](docs/开发文档.pdf) | Markdown 为最新版；PDF 为早期排版版 |
| 提交要求对照 | [docs/提交清单.md](docs/提交清单.md) | 逐项核对赛题要求与提交材料 |
| PDF 导入演示素材 | [docs/demo/The-Open-Window.pdf](docs/demo/The-Open-Window.pdf) | 公版英文短篇，5 页 |

## 项目演示视频

[观看演示视频](docs/demo/demo.mp4)（1 分 45 秒，MP4）

视频用于展示文章导入、阅读、划词、生词、读完复习、间隔复习和阅读统计的完整闭环。

## 界面预览

![Folio 阅读台](docs/screenshots/dashboard.png)

![纯净阅读器](docs/screenshots/reader.png)

![划词释义](docs/screenshots/dictionary.png)

![间隔复习](docs/screenshots/review.png)

![本机文件导入](docs/screenshots/file-import.png)

![网页链接导入](docs/screenshots/web-link-import.png)

![生词本](docs/screenshots/vocabulary.png)

![打卡足迹](docs/screenshots/stats.png)

![移动端阅读台](docs/screenshots/mobile-dashboard.png)

## 功能

- 内置两篇原创演示文章，首次启动自动写入。
- 支持 URL 正文提取、拖拽/选择本机文件、粘贴正文和 RSS 文章导入。
- 本机文件支持 PDF、DOCX、TXT、Markdown、HTML/HTM，单文件上限 20 MB。
- 纯净阅读器显示标题、作者、来源，支持字号与行距调整。
- 滚动位置、阅读百分比和最近段落自动保存，刷新或重新打开后可恢复。
- 基于 `Selection` / `Range` API 的划词查询。
- 本地 ECDICT 中文释义、WordNet 英文释义和 CMU Pronouncing Dictionary 音标，不依赖外部词典服务。
- 生词新增、删除、搜索、掌握度调整和原文语境保留。
- AI 语境释义与长难句分析，未配置 AI 时自动保留本地词典能力。
- Web Speech API 单词和全文朗读。
- 简化 SM-2 间隔复习：忘记、模糊、掌握。
- 读完文章后立即复习本篇生词。
- 按月打卡日历、本周阅读图表、阅读时长和查词次数统计。
- 阅读数据保存在浏览器 IndexedDB，可导出 JSON 备份。
- 桌面、平板和移动端响应式布局。

## 技术栈

- Next.js 16、React 19、TypeScript
- Tailwind CSS 4
- Dexie / IndexedDB
- Mozilla Readability、jsdom
- unpdf、Mammoth（本地 PDF / DOCX 文本提取）
- ECDICT、WordNet 3.0、CMU Pronouncing Dictionary
- Zod
- Web Speech API
- Vitest
- Playwright Core（仅用于本地界面验收）

## 运行环境

- Node.js 22.19 或兼容的 Node.js LTS
- npm 10+
- 现代 Chromium 浏览器，推荐 Chrome 或 Edge

项目的 npm 配置固定了项目内缓存：

```ini
cache=.npm-cache
registry=https://registry.npmmirror.com
```

依赖、缓存和构建产物均位于项目目录内。若镜像不可用，可临时改用官方 registry：

```bash
npm install --registry=https://registry.npmjs.org
```

## 启动

```bash
npm install
npm run dev
```

浏览器打开 [http://localhost:3000](http://localhost:3000)。

> 开发时请使用 `http://localhost:3000`。Next.js 16 默认阻止跨源开发资源；如果改用局域网 IP 访问，需要把该主机名加入 `next.config.ts` 的 `allowedDevOrigins`。

生产构建：

```bash
npm run build
npm start
```

质量检查：

```bash
npm run typecheck
npm run lint
npm test
```

当前验收结果：`typecheck` 通过，`lint` 无错误，6 个测试文件共 17 个单元测试全部通过；另使用 Playwright + Chrome 完成 26 项端到端功能验收。

仓库内置 GitHub Actions（`.github/workflows/ci.yml`），推送后会自动执行 `typecheck`、`lint` 和单元测试。

## AI 配置

AI 是可选增强，不是核心功能依赖。复制 `.env.example` 为 `.env.local`，填写 OpenAI-compatible 服务：

```env
AI_API_KEY=your_server_side_key
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=your_model_name
```

密钥只在 Next.js 服务端路由中使用，不会写入浏览器 bundle。前端只向 `/api/ai/explain` 发送当前单词、所在句子和所在段落，不发送生词本或整篇文章。

未配置密钥、请求超时或模型返回异常时，界面会显示可理解的降级提示。本地词典、阅读、生词本、SRS、TTS 和打卡仍可正常工作。

## 数据与架构

```text
app/
  page.tsx                  阅读台
  reader/[id]/page.tsx      阅读器入口
  vocabulary/page.tsx       生词本
  review/page.tsx           间隔复习
  stats/page.tsx            打卡与统计
  api/articles/extract/     URL 正文提取
  api/dictionary/           本地词典
  api/ai/explain/           AI 语境解释代理
  api/rss/                  RSS 读取
  api/files/extract/        本机 PDF / DOCX / 文本 / HTML 解析
components/
  reader-client.tsx         划词、阅读进度、读取后复习
  add-article-modal.tsx     四种导入方式（链接 / 文件 / 粘贴 / RSS）
lib/
  db.ts                     Dexie 数据库
  srs.ts                    简化 SM-2
  difficulty.ts             难度计算
  dictionary.ts             WordNet 数据读取与查词
  ../data/ecdict.sqlite      ECDICT 离线中文释义数据库
  safe-fetch.ts             URL 导入安全限制
```

主要数据表：

- `Article`：文章、来源、难度、阅读百分比、最近段落、字号和行距。
- `Vocabulary`：单词、音标、释义、掌握度、SM-2 状态、下次复习时间。
- `ArticleVocabulary`：文章、单词、原文句子和段落关系。
- `ReadingSession`：本地日期、时长、进度和查词次数。
- `ReviewLog`：每次复习前后的间隔与反馈。

## 难度计算方法

文章基础难度使用以下公式，结果限制在 0 到 1，再映射为 A2、B1、B2、C1、C2 五档：

```text
rareRatio = 非基础高频词数 / 有效词数
sentenceScore = min(平均句长 / 35, 1)
wordLengthScore = min((平均词长 - 3) / 5, 1)

base = 0.5 × rareRatio
     + 0.3 × sentenceScore
     + 0.2 × wordLengthScore
```

当用户已有掌握词汇时，阅读器还会显示个人难度：

```text
personalUnknownRatio = 未掌握的唯一实词数 / 唯一实词数
personal = 0.6 × base + 0.4 × personalUnknownRatio
```

基础高频词表定义在 `lib/difficulty.ts`，便于复核。公式不是模型输出，因此相同文本和相同词汇状态会得到稳定结果。

## 复习算法

项目采用适合单机学习产品的简化 SM-2：

- 忘记：复习次数清零，10 分钟后再出现，EF 降低 0.2。
- 模糊：首次 1 天、第二次 3 天，之后按较短的增长间隔；EF 降低 0.15。
- 掌握：首次 1 天、第二次 6 天，之后按上次间隔乘以 EF；EF 增加 0.1。
- EF 限制在 1.3 至 2.8。

详细计算位于 `lib/srs.ts`，并有单元测试覆盖。

## URL 获取与安全

- 只允许 `http` 和 `https`。
- 拒绝 localhost、`.local`、私有 IPv4 / IPv6 和解析到私有地址的域名。
- 响应上限 4 MB，默认超时 12 秒。
- 依次尝试 JSON-LD `articleBody`、Mozilla Readability、页面语义块和 Next.js Flight 内嵌正文，并选择质量最高的候选。
- 支持正文隐藏在 Next.js 流式数据中的站点；已在 Englio 的真实文章链接上验证可导入 578 词、15 段正文。
- 登录墙、强反爬或纯客户端接口站点仍无法自动读取，此时界面可直接改用“粘贴正文”。
- 第三方站点限制抓取、登录墙或动态渲染导致失败时，内置演示文章和其它导入方式仍然可用。

## 本机文件导入

在“添加文章”中选择“本机文件”，可以把文件拖入虚线区域或点击选择文件。文件只上传到本机运行的 Next.js 服务进行解析，不调用第三方文档服务；提取后的正文保存在浏览器 IndexedDB。

- PDF：最多 80 页，需要有可提取的文字。扫描版 PDF 需先进行 OCR。
- DOCX：提取正文文字，旧版 `.doc` 需先另存为 `.docx`。
- TXT、Markdown：按 UTF-8 读取。
- HTML、HTM：使用 Readability 提取主要正文。
- 单文件最大 20 MB，一次导入一篇。

PDF 会按页面和句子密度重新组合为可读段落；Markdown 的标题、列表和原文段落会转换为独立阅读块。旧版本中已经导入且被合并成单段的本机文件，会在数据库升级时自动重新分段。

## 第三方资源与许可证

完整清单见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。核心词典来源：

- Princeton WordNet 3.0，Princeton WordNet License。
- ECDICT，MIT License，英汉数据库位于 `data/ecdict.sqlite`。
- CMU Pronouncing Dictionary，CMU / ISC 许可信息随依赖保留。
- 内置演示文章为本项目原创文本，不复制第三方受版权保护文章。
- `docs/demo/The-Open-Window.pdf` 为 Saki 短篇《The Open Window》（1914），公版文本来自 Project Gutenberg，仅用于演示本地 PDF 导入。

用户主动导入的正文仅存于本地 IndexedDB，本项目不运营公开文章库。使用者应遵守文章来源网站的版权与使用条款。

## AI 工具使用声明

| 工具 | 使用环节 |
| --- | --- |
| OpenAI Codex（GPT-5） | 项目脚手架、页面与接口代码初稿、算法实现辅助、调试、测试与文档初稿 |
| opencode + DeepSeek | 开发环境排错（Next.js 16 跨源开发资源问题）、网页抓取兼容性修复、端到端功能验收、提交材料整理 |

- 人机协作方式：参赛者黄香格负责确认赛题需求、技术路线和产品取舍，实际运行并验收完整闭环，审阅所有生成代码，并对最终提交内容、版权与 AI 声明负责。
- 核心设计决策：本地优先、阅读结束即复习、本地词典优先、AI 可降级；个人难度与 SRS 规则由参赛者确认后纳入项目。
- 密钥与隐私：AI Key 只存在于本机 `.env.local`，不提交到仓库；`.env.example` 仅保留占位符。

## 演示路径（约 2 分钟）

1. 首页展示内置演示文章、阅读进度和学习概览。
2. 打开文章，调整字号与行距，滚动后刷新，验证阅读进度和偏好恢复。
3. 划选 `deliberate`，查看本地音标、词性和中英释义，加入生词本并标记“模糊”。
4. 点击“AI 语境义”和“长难句分析”，展示 AI 增强；未配置密钥时展示降级提示。
5. 点击“完成阅读并复习”，在原句语境中完成一次掌握度评分。
6. 打开“生词本”，搜索、筛选、修改掌握度并导出 JSON 备份。
7. 打开“复习”，揭晓释义并完成一次 SM-2 评分。
8. 打开“足迹”，查看打卡日历、本周阅读和查词统计。
9. 在“添加文章”中选择“本机文件”，导入 `docs/demo/The-Open-Window.pdf`。

## 参赛信息

- 赛事：2026 协同码力实践挑战
- 赛道：原创项目 · 赛题 1「外刊学习助手」
- 姓名：黄香格
- 学号：202400300143
- 参赛形式：个人参赛，无团队成员，无成员排名
- 提交日期：2026-12-06

## 许可证

本项目代码以 [MIT License](LICENSE) 开源。第三方依赖、词典数据和演示素材的许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
