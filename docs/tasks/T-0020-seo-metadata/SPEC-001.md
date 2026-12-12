# SPEC-001｜T-0020 需求与验收标准（事后整理）

- 任务：[T-0020](TASK.md)
- 版本性质：**事后整理（RECONSTRUCTED）**。本文件在实施与第 1 轮独立审查之后编写，用来补上稳定的 `REQ`/`AC` 指针；**不是事前批准版本，也不赋予任何新授权**。批准依据是负责人在 2026-12-12 两轮会话中的直接指示，原文拆解与决策见 [TASK.md](TASK.md)「需求」「关键决策」D-001～D-010。
- 为什么事后补：[REVIEW-001](REVIEW-001.md) R-002 指出，任务已声明升级为标准，却缺少 `SPEC`/`PLAN`/`PROGRESS` 与稳定 `AC` 编号。按该发现的建议补一份自包含、明确标注的 SPEC；未补 `PLAN`——工作在审查前已完成，事后编写“计划”会伪造流程，该取舍与动态状态由 [PROGRESS.md](PROGRESS.md) 记录。
- 关联记录：实施 [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)（候选 `7044459`）；问题台账 [FIXES.md](FIXES.md)。
- 替代关系：无前版，不替代任何已批准文档。若负责人日后给出正式批准的需求/方案，本文件应被取代并保留历史。

## 1. 背景

`public/index.html` 由 Express 静态托管，是爬虫看到的默认文档；前端没有构建步骤，语言包按需取用。原静态 `<title>` 为英文，`<meta name="description">` 为中文，`<html lang="en">`；缺少 canonical 与完整的 Open Graph，没有 JSON-LD；运行时只更新 `lang`，不更新标题与描述。第 2 轮进一步要求 canonical 随部署来源生成（容器部署也能得到自己的地址），并给 `zh-HK`/`zh-TW` 补页面元数据。

## 2. 范围

- `public/index.html` 的 `<head>` 元数据与静态默认值。
- `public/scripts/localization.js` 的运行时元数据同步、`public/scripts/ui.js` 的标题恢复。
- `server/shell.js`（新增）与 `server/server.js` 的 `/`、`/index.html` 响应生成。
- 语言包 `en`、`zh-CN`、`zh-HK`、`zh-TW` 的 `document-titles.page-title` / `page-description`。
- 应用壳世代令牌、相关测试与开发/架构/部署文档。

## 3. 非目标

- 不新增或移动页面可见元素、文案、页脚、布局、交互、主题；不用 CSS 在 `<body>` 隐藏文本。
- 不改传输、信令、房间/配对语义、存储、依赖；不引入前端构建步骤。
- 不改 sitemap 路径集合与 robots 策略语义；「关于」仍非独立路由。
- 本次不改 `og:image`/`twitter:image` 的相对路径，不加来源异常告警。
- 不打标签、不发布、不部署、不合并上游。

## 4. 行为需求与验收标准

| 需求 | 内容 | 验收标准（AC） | 判定方式 |
| --- | --- | --- | --- |
| REQ-001 | 不改视觉/交互；不新增可见文字/页脚/UI；不用 `display:none`/`sr-only` 隐藏 body 文本 | AC-001：相对基线 `2bdbc30`，`public/index.html` 的 `<body>` 无元素或文本增删；新增标签全部在 `<head>` 且不参与渲染；仓库无新增隐藏文本规则 | diff 审阅 + `seo-metadata` 第 4 条（`the structured data describes the application without adding anything to the page` 的 body 断言） |
| REQ-002 | 静态 `lang` 与静态标题、描述同语言；初始化与切换语言时更新 `document.documentElement.lang`、`document.title`、描述 | AC-002：静态三者同为英文；运行时三者等于当前语言包值；缺项回退默认值且不产生缺键警告；不残留上一语言 | `seo-metadata` 第 1/6/7 条；真实 Chrome 三种语言 |
| REQ-003 | 添加 canonical `https://wispdrop.109601.xyz/` | AC-003：静态文件存在 canonical；来源可解析时输出该部署来源的根 URL；不可解析时保留文件默认值且仍 200 | `seo-metadata` 第 3 条（静态 canonical）、第 8 条（按来源替换）、第 9 条（不可解析回退）；`loopback-start` 第 1 条 |
| REQ-004 | 基础 Open Graph：`og:type`、`og:title`、`og:description`、`og:url` | AC-004：四项均存在；`og:type=website`；`og:description` 与页面描述一致；`og:url` 随部署来源 | `seo-metadata` 第 3 条（静态 OG）、第 8 条（`og:url` 随部署来源） |
| REQ-005 | `WebApplication` JSON-LD：名称、网址、`UtilitiesApplication`、五项功能、GitHub 仓库 | AC-005：JSON-LD 可解析，字段齐全且功能描述覆盖免注册、跨平台文件与文字、局域网发现、六位码配对、公共房间、WebRTC 直传；`sameAs` 指向仓库；JSON-LD 不出现在 `<body>` | `seo-metadata` 第 4 条 |
| REQ-006 | 「关于」独立路由则入 sitemap；组件则简介在初始 HTML | AC-006：`<x-about>` 内 `about.summary` 带非空默认文本；sitemap 仍只含站点根一条 | `seo-metadata` 第 5 条 |
| REQ-007 | canonical 在容器部署时自动生成，不硬编码单一域名 | AC-007：只替换三处绝对 URL，其余字节不变；三处与 sitemap/robots 同源；非法/不可解析 Host 保留默认并 200；替换值受字符白名单约束、不可注入可执行 HTML | `seo-metadata` 第 8/9 条；`loopback-start` 三种 Host；原始 socket 探针 |
| REQ-008 | `zh-HK`、`zh-TW` 补页面元数据 | AC-008：两个包均有 `page-title`/`page-description`，运行时使用各自值、不回退英文 | `seo-metadata` 第 10 条；`zh-TW` 真实 Chrome |

## 5. 约束与异常

- **来源解析**：部署来源只能取自 `resolveSitemapOrigin`（`server/sitemap.js`），与 sitemap、robots 共用；Host 经 `parseRequestHost` 白名单校验（`^[A-Za-z0-9._~:[\]-]+$`、长度 ≤259、URL 解析后无 userinfo/路径/查询/片段）。
- **回退**：来源不可解析、canonical 缺失或为相对地址时，壳原样返回；静态托管 `public/` 时文件默认值仍是合法绝对 URL。
- **缓存**：`/` 与 `/index.html` 声明 `Cache-Control: public, max-age=0`，以 ETag 支持条件请求；共享缓存须按主机分键（残余风险，见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) §7）。
- **运行时缺项**：语言包未翻译页面元数据时静默回退到服务端默认值，不输出缺键告警；不保留上一语言的标题。
- **壳世代**：`index.html`、`service-worker.js`、测试期望的令牌必须一致；壳内容变化需新令牌才能送达已安装客户端。

## 6. 验收与状态

- 本 SPEC 不自行声明验收通过。第 1 轮独立审查结论与条件见 [REVIEW-001](REVIEW-001.md)；审查后修复与待复审状态见 [FIXES.md](FIXES.md) 与 [PROGRESS.md](PROGRESS.md)。
- `AC-001`～`AC-008` 的编号从此固定：后续复审、局部修复与最终验收引用这些编号，不再另起一套。
