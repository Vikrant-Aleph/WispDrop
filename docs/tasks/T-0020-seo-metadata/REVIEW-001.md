# REVIEW-001｜T-0020 SEO 与多语言页面元数据补充

- 审查者：独立审查 Agent（只读；未改业务源码、既有实施报告、`TASK.md` 或共享索引）
- 轮次/日期：第 1 轮独立审查，2026-12-13（Asia/Singapore；实施与自检记录日期 2026-12-12）
- 审查对象：T-0020。有效需求依据为负责人两轮直接指示，逐条记录于 [TASK.md](TASK.md)「需求」与「关键决策」；实施报告为 [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)（候选 `7044459`，与实物一致，未过期）
- 结论：**有条件通过**。无 P0/P1，全部 REQ 已满足，独立门禁与真实 HTTP/浏览器探针未发现功能或安全缺陷；条件见 §7（R-001 的验证声明须补实或由负责人明确接受，R-002/R-003 为记录收尾）。

## 1. 依据、基准与候选

| 项 | 核实结果 |
| --- | --- |
| 审查基准（有效版本） | 无 `SPEC-00N.md` / `PLAN-00N.md` / `PROGRESS.md`。任务以轻量启动、第 2 轮因 HTTP 公共行为升级为标准，实施报告 §0 自述该记录缺口；需求原文、D-001～D-010 与逐轮验证集中在 [TASK.md](TASK.md)。审查按负责人两轮指示重建 REQ 并逐条核对（§4），不把编号更大的未批准文档当作依据。记录缺口单列 R-002。 |
| 实施报告有效性 | [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md) 存在，§1/§3 的 REQ、D-00x 与 TASK.md 一致；§4 文件清单与真实 diff 一致；§6 记录与独立复跑基本一致（差异见 §3 第 11 项）。未发现“计划预期写成已完成”式的实质错位；唯一实质不实之处为 R-001 的测试守护声明。 |
| 基线 | `2bdbc30`（第 1 轮 `origin/master`）；第 2 轮基准 `41df7b3`，均与记录一致。 |
| 产品代码候选 | `7044459`。当前 `HEAD` 为 `25defc1`（其后 `7b10954`、`25defc1` 只改 `docs/tasks/`）；`git diff 7044459..HEAD -- public server dev/checks package.json docs/architecture.md docs/development.md docs/host-your-own.md` 为空，**产品代码与候选提交一致**。 |
| 排除项 | `b2ed330`（T-0019 文档）位于 `2bdbc30..7044459` 区间内，实施报告 §0 已声明排除；本审查不将其计入 T-0020 产品差异。 |
| 工作区 | `git status --short --branch --untracked-files=all` 仅 `## master...origin/master`；`master` = `origin/master` = `25defc1`；`git worktree list` 仅 `D:/project/WispDrop`。审查期间只新增本报告（未跟踪），未改动任何业务源码或既有记录。 |

## 2. 审查方式与边界

- 只读核对 `AGENTS.md`、`docs/tasks/INDEX.md`、`PROTOCOL.md`、`TASK.md`、`IMPLEMENTATION-001.md`、真实源码、完整 diff 与测试；不采信实施者的完成声明，逐项以命令、真实 HTTP 响应和浏览器输出为准。
- 独立运行的验证全部为本机、无外网、无生产访问；临时探针只写在 `%TEMP%`（`t0020-probe*.mjs`、Chrome 临时 profile），未写入仓库。审查后未修改任何业务文件。
- 因只读约束，未在真实源码上执行实施报告 §6 的“变异 A/B”（删除标签、回退 `setDocumentMetadata`）；改为直接调用 `injectDeploymentOrigin` 验证回退分支、并以真实服务响应验证注入/保留行为。报告所述变异若复跑，预期结果与其一致（对应断言在测试中可见）。
- 未运行 Docker、真实 Apache/nginx + TLS、Googlebot/Bingbot 或 Search Console。

## 3. 实际验证记录（独立执行）

| # | 命令 / 探针 | 实际结果 |
| --- | --- | --- |
| 1 | `git status --short --branch --untracked-files=all`、`git worktree list`、`git rev-parse HEAD` / `origin/master` | 干净；单 worktree；HEAD = origin/master = `25defc1` |
| 2 | `git diff 7044459..HEAD -- <产品路径>` | 空输出（产品代码 = `7044459`） |
| 3 | `git diff --stat 2bdbc30..7044459` | 25 文件 +492/−33，含 `b2ed330` 的 T-0019 文档；产品路径与报告 §4 文件清单一致 |
| 4 | `npm run check` | exit 0；`Checked 32 JS files, 56 JSON files, 170 asset references and 114 i18n bindings; 0 problem(s).` |
| 5 | `npm run test:check` | exit 0；`tests 161 / pass 161 / fail 0` |
| 6 | `node --test dev/checks/seo-metadata.test.mjs` | exit 0；`tests 10 / pass 10 / fail 0` |
| 7 | `node --test dev/checks/loopback-start.test.mjs`（真实入口，需已装 `ws`） | exit 0；`tests 3 / pass 3 / fail 0` |
| 8 | `node --test dev/checks/{receive-ui,transfer-flow,resume-manager,resume-timeout,opfs-download-worker,opfs-download-page,stream-writer}.test.mjs` | exit 0；`tests 76 / pass 76 / fail 0`（报告所记 76 条属实；报告的命令写法为简写，非逐字可执行，见 §6 观察） |
| 9 | `npm run test:security` | exit 0；`tests 10 / pass 10 / fail 0`（含 SEC-03 HTTP/WS 同源解析） |
| 10 | `node dev/checks/pwa-shell-upgrade.mjs --static-only` | exit 0；`PASS: … new 1.12.4-wispdrop.5`；内容差异为 11 个壳内文件 |
| 11 | `node dev/checks/pwa-shell-upgrade.mjs --browser "C:\Program Files\Google\Chrome\Application\chrome.exe"`（Chrome 158.0.8127.108） | exit 0；两次独立运行均为六阶段 PASS + 1 条 INFO、`360` 次夹具请求、无外网（报告记 362；计数非门禁不变量，PASS/FAIL 一致） |
| 12 | 本机实例（`node server/index.js --localhost-only`，PORT=34321，`RTC_CONFIG=false`、`RATE_LIMIT=false`、`TRUST_PROXY=1`）+ 原始 socket | `GET /`→200；canonical/`og:url`/JSON-LD `url` 均为 `http://127.0.0.1:34321/`；`Host: files.example.com`+`X-Forwarded-Proto: https`→三者均 `https://files.example.com/`，且响应正文 = 文件将 3 处公开来源整体替换后的字节（66178 = 66184 − 3×2 字节，逐字节相等）；`Host: bad host`→200 且保留文件默认；`/index.html` 同样注入；`HEAD /`→200 `text/html; charset=utf-8` 空 body；带 ETag 的 `If-None-Match`→304 空 body；未知路径→301 `/`；`Cache-Control: public, max-age=0`；无 `Last-Modified`；注入后 JSON-LD 可解析为 `WebApplication`/`UtilitiesApplication`，世代 `1.12.4-wispdrop.5` |
| 13 | 同实例注入对抗探针 | `Host: example.com/evil`、`example.com"<script>alert(1)</script>`、`a b.com` → 均 200 且保留文件默认 canonical，正文无 `<script>alert`；大写主机归一小写；`example.com:443` + https 归一为 `https://example.com/`；无 `Host`（HTTP/1.0）→默认；相对 canonical、`//` 协议相对 canonical 均原样返回 |
| 14 | headless Chrome（`--dump-dom`，隔离 profile，`--virtual-time-budget=9000`） | 系统默认语言（zh-CN）→ `<html lang="zh-CN">`，标题/描述与 `zh-CN` 包逐字相等；`--lang=en-US`→`lang="en"` + `en` 包值；`--lang=zh-TW`→`lang="zh-TW"` + `zh-TW` 包值；三者 canonical 均保持实例来源、JSON-LD 仍在 head。`--lang=zh-HK` 被本机 Chrome 映射为 `zh-TW`（`navigator.languages = ["zh-TW","zh","en-US","en"]`），故 `zh-HK` 仅由 VM 测试覆盖 |
| 15 | 静态 `<head>` 与 `en` 包比对（Node 读取） | 当前 `<title>` 与 `en.document-titles.page-title` 相等、静态描述与 `page-description` 相等（**当前值一致**；无自动守护，见 R-001） |
| 16 | `git diff --check` | 无输出，exit 0 |

补充核对：`server/sitemap.js`、`public/manifest.json`、`server/ws-server.js`、`server/client-ip.js` 在候选区间无改动；`package-lock.json` 无改动（未新增依赖）；8 处壳世代（`data-shell-generation` + 7 个 `?g=`）、SW `cacheVersion` 与三处测试期望均为 `.5`，无旧令牌残留（除历史文档）。分发与 CI：新增 [server/shell.js](../../../server/shell.js) 被 `npm run check` 计入（32 个 JS 文件）；Docker 构建使用仓库根上下文且 `Dockerfile` 为 `COPY . .`、`.dockerignore` 不排除 `server/`，`npm start` 与镜像都会带上该模块；`engineering-checks.yml` 跑 `test:check`/`check`（已含新测试文件），未改工作流、权限或依赖锁；`zip-release` 只打包既有的 `pairdrop-cli/`，与本服务端改动无关。

## 4. 验收矩阵（REQ 取自 [TASK.md](TASK.md) 与实施报告 §1）

| REQ | 要求 | 判定 | 证据 |
| --- | --- | --- | --- |
| REQ-001 | 不改视觉/交互；不新增可见文字/页脚/UI；不得用 `display:none`/`sr-only` 隐藏 body 文本 | 满足 | `public/index.html` 的 `<body>` 只改 5 个脚本的 `?g=` 与 1 处 `data-shell-generation`（属性，非内容/布局）；新增标签与 JSON-LD 全在 `<head>`；`seo-metadata` 第 3 条断言 body 无 JSON-LD/canonical/og；无新增 CSS/可见节点 |
| REQ-002 | 静态 `lang` 与静态标题、描述同语言；初始化/切换语言时更新 `lang`、标题、描述 | 满足 | 静态 `lang="en"` + 英文标题/描述（测试 1）；`setDocumentMetadata()` 在 `setTranslation()` 内统一写三项（`localization.js:111-129`）；VM 测试覆盖 zh-CN→en→zh-CN 往返与 fr 缺项回退；真实 Chrome 三种语言下三项逐字对应语言包 |
| REQ-003 | 增加 canonical `https://wispdrop.109601.xyz/` | 满足 | 静态文件存在该标签；服务端按部署来源整体替换（REQ-007）；默认来源保留 |
| REQ-004 | 基础 Open Graph：`og:type`、`og:title`、`og:description`、`og:url` | 满足 | 四项均在 `<head>`；`og:type=website`（原 `article`，对首页更正确）；`og:description` 与页面描述同源；`og:url` 随部署来源 |
| REQ-005 | `WebApplication` JSON-LD：名称、网址、`UtilitiesApplication`、核心功能（免注册、跨平台文件/文字、局域网发现、六位码配对、公共房间、WebRTC 直传）与 GitHub 仓库 | 满足 | JSON-LD 字段齐全并可解析；`sameAs` 指向 GitHub；描述覆盖全部列出的功能 |
| REQ-006 | 若“关于”是独立路由则入 sitemap 并取最新 `<lastmod>`；否则简介须在初始 HTML/DOM | 满足 | “关于”为 `index.html` 内 `<x-about id="about">`（`:target` 显隐），`about.summary` 带 40+ 字英文默认文本；`sitemapPaths = ["/"]` 未改；测试覆盖“单条站点根 + 初始文案” |
| REQ-007 | canonical 在容器部署时自动生成（不硬编码单一域名） | 满足（真实反代/TLS 未验证） | 复用 `resolveSitemapOrigin`（与 sitemap/robots 同一来源解析）；`/` 与 `/index.html` 在 `express.static` 之前注册；原始 socket 验证 Host/XFP、默认与非法 Host；`host-your-own.md` 说明同一组代理头决定 canonical |
| REQ-008 | 给 `zh-HK`、`zh-TW` 补页面元数据 | 满足 | 两个语言包各含 `page-title`/`page-description`，用词与各自既有包一致；VM 测试逐包断言，且断言不回退英文标题；`zh-TW` 真实 Chrome 复核通过（本机 Chrome 将 `zh-HK` 映射为 `zh-TW`，见 §3 第 14 项） |

**整体判定**：8 项 REQ 全部满足，未发现现有行为退化、数据/配置不兼容或公共接口不一致。

## 5. 行为差异、兼容与安全核对

实施报告 §5 所列差异逐条独立核对，均可接受：

1. **静态描述中文→英文**：与静态英文标题、`lang="en"`、`en` 包一致；中文文案在 `zh-CN` 包内可用。符合 REQ-002。
2. **`og:type` `article`→`website`**：REQ-004 未限定取值，首页/Web 应用用 `website` 正确。
3. **`/`、`/index.html` 改由显式路由提供**：实测 200、`text/html; charset=utf-8`、`Cache-Control: public, max-age=0`、ETag + 304、HEAD 空 body、静态资源与未知路径 301 均正常；不再发送 `Last-Modified`，以 ETag 承担条件请求（已实测 304），属可接受的最小差异。
4. **绝对 URL 按请求来源生成**：来源经 `parseRequestHost` 白名单（`^[A-Za-z0-9._~:[\]-]+$`、长度 ≤259、URL 解析后无 userinfo/路径/查询）约束，无法注入引号、`<`/`>` 或换行；Host 值只反射进 `<head>` 的 URL 属性与 JSON-LD 字符串，不进入可执行脚本上下文；对抗探针全部保留默认值；来源不可解析时仍 200 并保留合法绝对默认，静态托管 `public/` 的场景仍有效。
5. **弹窗关闭恢复当前语言标题**：`Dialog.hide()` 改为 `Localization.getPageTitle()`；VM 测试覆盖 `getPageTitle` 的取值，`ui-accessibility` 测试替身同步；该点仅有源码级断言（未在真实浏览器里开关弹窗复核），见 §8。
6. **壳世代 `.3`→`.4`→`.5`**：8 处 HTML 令牌、SW `cacheVersion`、三处测试期望一致；`pwa-shell-upgrade` 静态与浏览器门禁独立复跑通过，旧代 `.23`→`.5` 的升级/旧窗保留/旧缓存清除/离线壳/门控回退未混用资产。
7. **未改动**：`/config`、`/ip`、WS 信令、`/sitemap.xml` 路径集合与 `<lastmod>` 来源、`/robots.txt` 语义、manifest、数据存储均无 diff。

**架构与维护性**：`server/shell.js` 只做“从壳里取默认来源、整体替换”一件小事，导出单一函数，未把 HTML 解析或模板引擎引入运行时；`server/server.js` 只在静态挂载前增加一个路由，顺序与注释一致，读失败交回静态挂载。来源推导复用 `resolveSitemapOrigin`（与 sitemap/robots 同一套 Host/协议规则），避免三处各写一份，是本轮最合理的设计点。前端把 `lang`、标题、描述集中到 `setDocumentMetadata()`，构造时用 `pageMetadataDefaults` 捕获服务端默认值；`getMetadataTranslation` 的静默查找避免每次启动对约 50 个语言包产生缺键告警。未引入不必要的抽象、依赖或全局状态，26 行模块的收益/成本比合理。可维护性代价：描述文本在 `index.html` 与 `en.json` 重复且缺自动守护（R-001）；替换按文档全局进行，但以 canonical 的确切来源串（含尾斜杠）为界，测试对整段壳做往返比对，能守住“只改这三处”；`/` 每请求一次 66 KB `fs.readFile`，与静态中间件读取成本同量级，未观察到泄漏或共享状态。`server.js` 末尾的 `app.get('/')` 在候选前已是不可达死代码，本轮未触碰，不列为发现。

**安全与稳定性**：新增路由只读固定文件、位于限流器之后、无路径拼接输入；Host 反射受字符白名单约束，只出现在 `<head>` 的 URL 属性与 JSON-LD 字符串中；未新增依赖、凭据、日志或外部请求；无可合理复现的注入、越权或资源泄漏。共享缓存须按主机分键、按来源变化的响应使用 `max-age=0`，已在记录中列为残余风险，非本轮缺陷。

## 6. 发现清单

### R-001｜实施报告与 TASK 声称“静态元数据与 en 包由测试守护/防漂移”，实际没有该断言（P2）

- **位置**：[IMPLEMENTATION-001.md:70](IMPLEMENTATION-001.md#L70)（“英文值与静态 `<head>` 完全一致（由测试守护）”）、[:115](IMPLEMENTATION-001.md#L115)（“描述在 `index.html` 与 `en.json` 各存一份（由测试防漂移）”）、[TASK.md:32](TASK.md#L32)（“由新测试守护”）；缺失断言位于 [dev/checks/seo-metadata.test.mjs:58-72](../../../dev/checks/seo-metadata.test.mjs#L58-L72) 与 `:134-151`。
- **触发条件**：任何维护者只改 `public/index.html` 的静态 `<title>`/`<meta name="description">`，或只改 `public/lang/en.json` 的 `document-titles.page-title`/`page-description`，两者出现差异时。
- **实际结果**：无测试失败。全部 10 条 SEO 用例的比较对象都是“当前语言包 vs 运行时写入值”；`:148-149` 的“缺项回退”用例把 `en` 包值同时当作期望值与回退来源，无法发现静态 `<head>` 与 `en` 包的差异。`check-project.mjs` 也不比较这两处文本。
- **预期行为**：既然报告声称该重复由测试守护，应有断言 `static <title> === en.document-titles.page-title` 且 `static description === en.document-titles.page-description`（当前值确实相等，已用 Node 比对）。
- **影响**：静态抓取/分享值与运行时标题、描述可静默分叉（首帧标题、搜索结果/社交摘要与用户实际看到的本地化文案不一致）；实施报告对验证覆盖的陈述不实，审查不能据此接受该保证。**当前无用户可见缺陷**，属验证声明与漂移风险问题。
- **证据**：`seo-metadata.test.mjs` 全文无静态/包相等断言；仓库内对 `page-description`/`page-title` 的比较只出现在运行时用例（`:119-131`、`:148-149`、`:181-183`）；Node 直读文件确认当前相等；`npm run test:check` 161/161 通过。
- **根因线索**：以“同源复制 + 人工核对”代替自动化守护，收尾时把设计意图写成“已由测试守护”。
- **最小修复建议**：在 `seo-metadata.test.mjs` 的静态 `<head>` 用例中补两条 equality 断言（必要时同步 `TASK.md`/报告的措辞）。不要求改业务源码或重构。
- **复验方法**：临时把 `en.json` 的 `page-description` 改一个字符 → 该文件应 `1 fail`；恢复后 `10 pass`。随后 `npm run check`、`npm run test:check`。也可由负责人书面接受“不设自动守护”的剩余风险并更正报告措辞。
- **复验状态**：`OPEN`（待实施者处理；审查者未代改）。

### R-002｜任务已声明升级为标准，但缺 `SPEC`/`PLAN`/`PROGRESS` 与稳定 `AC` 编号（P3，记录层）

- **位置**：[TASK.md:3](TASK.md#L3)、[IMPLEMENTATION-001.md:13](IMPLEMENTATION-001.md#L13)；协议要求见 [PROTOCOL.md:8](../PROTOCOL.md#L8)。
- **触发条件**：按标准任务恢复或复审时，缺少独立批准的需求/方案与实时进度；任务内无 `AC-00N` 编号。
- **实际结果**：目录仅 `TASK.md`、`IMPLEMENTATION-001.md`；无 `SPEC-001`、`PLAN-001`、`PROGRESS.md`。实施报告 §0 已主动披露，并说明事后补写批准版会伪造流程。
- **影响**：批准依据与验收标准只能从负责人口述记录重建（本审查 §4 已完成），后续修复/复审缺少稳定的 `AC` 指针；不阻断本次代码与行为核实。
- **预期行为**：标准任务应有独立 `SPEC`/`PLAN`/`PROGRESS`；或负责人在任务记录中明确以两轮直接指示为批准依据，并说明不补事前文档。
- **证据**：目录文件列表；`TASK.md` 声明“升级为标准”；协议明文要求；实施报告自述。
- **根因线索**：任务以轻量启动、第 2 轮因 HTTP 公共行为才升级；实现与自检在同一会话完成，升级时未补建需求/方案/进度文档，收尾时以自述披露代替补齐。
- **最小修复建议**：不伪造事前批准文档。由负责人确认该记录方式，或补一份自包含的 `SPEC-001.md`（明确标注“事后记录、批准依据为负责人两轮指示”），并在 `TASK.md` 指向它；本项为记录收尾，不是代码门禁。
- **复验方法**：检查 `TASK.md` 批准依据/记录指针存在且与两轮需求一致；无需改代码。

### R-003｜`TASK.md` “工作区与可访问性”仍写 `origin/master = 181a1d6`，与当前远端不符（P3）

- **位置**：[TASK.md:97](TASK.md#L97)。
- **触发条件**：按恢复流程从 `TASK.md` 核对远端/候选时。
- **实际结果**：当前 `origin/master = 25defc1`（`7044459` 之后有记录提交 `7b10954`、`25defc1`）；INDEX 与实施报告已记 `7b10954` 与“产品代码 HEAD = `7044459`”，同文件 `:4` 也正确，唯独该行未更新。
- **影响**：恢复者可能把过期提交当作远端现状；产品代码候选本身在多处记录正确，不改变本次审查结论。
- **预期行为**：记录与真实远端一致，或明确该句为当时推送状态并给出后续提交。
- **证据**：`git rev-parse origin/master` = `25defc1`；`git log --oneline` 显示 `7b10954`、`25defc1` 只改 `docs/tasks/`。
- **根因线索**：后续两次 `docs(T-0020)` 提交只同步了 `:4` 的状态行与 `INDEX`，未回头更新该段；句子按当时推送时点写，之后未加“其后提交”指针。
- **最小修复建议**：更新该行为当前远端指针（并说明其只含任务记录）。
- **复验方法**：`git rev-parse origin/master` 与记录一致；无需重跑门禁。

**其他观察（不构成缺陷，不计入 R 编号）**：
- 实施报告 §6 与 TASK.md 的手工测试命令用了 `receive-ui transfer-flow …` 这类简写，不是逐字可执行命令；本审查用全路径复跑得 76/76，结论成立，但建议后续记录使用可复制的完整命令。
- `pwa-shell-upgrade --browser` 的夹具请求数报告记 362，同机 Chrome 158.0.8127.108 上两次独立复跑均为 360；六阶段与 INFO 结果可复现，计数不属于门禁不变量。建议后续记录以实际输出为准，并在 Chrome 小版本变化时说明环境。

## 7. 审查结论与条件

**有条件通过**。依据：8 项 REQ 全部满足；无 P0/P1；独立运行 `check`（0 问题）、`test:check`（161/161）、SEO 单测（10/10）、真实入口（3/3）、VM 组（76/76）、安全集成（10/10）、PWA 静态与浏览器门禁（全部 PASS）；真实 HTTP 探针与三种语言的 headless Chrome 复核与记录一致；未发现安全注入、回归或数据/配置不兼容。条件：

1. **C1（R-001）**：由主开发补上静态 `<head>` 与 `en` 包的防漂移断言并修正报告/TASK 的不实措辞；或由负责人在记录中明确接受“该重复不设自动守护”的剩余风险。这是本审查唯一与验证声明相关的实质条件。
2. **C2（R-002/R-003）**：负责人确认标准任务的记录方式（或补事后 `SPEC-001`），并修正 `TASK.md` 的远端指针；属记录收尾，不改代码。
3. **C3（边界条件，非缺陷）**：真实爬虫/Search Console、真实 HTTPS 反向代理 + TLS、zh-HK 真实语言环境、弹窗开关的真实浏览器行为仍未验证；负责人对默认语言、`og:image` 绝对地址、来源异常告警的待确认项仍未决定。上述不因本审查通过而视为已验证或已决定。

## 8. 未验证事项与剩余风险

- **未验证**：真实 Googlebot/Bingbot/Search Console 与社交卡片抓取器；真实反向代理 + TLS 下的 canonical/sitemap 选择；Chromium 158 之外的浏览器；真实已安装 PWA 的升级（夹具模拟）；`zh-HK` 的真实浏览器语言选择（本机 Chrome 将 `--lang=zh-HK` 映射为 `zh-TW`，`zh-HK` 仅 VM 覆盖）；弹窗开关的真实浏览器标题恢复（仅源码断言 + VM 覆盖 `getPageTitle`）。
- **记录保留的残余风险**（核对属实，不在本轮修复范围）：反向代理不透传公开 `Host`/`X-Forwarded-Proto` 时 canonical 会指向内部地址（部署文档已要求，Apache 为已知陷阱）；按来源变化的响应依赖 `max-age=0` 与共享缓存按主机分键；`/` 不再发送 `Last-Modified`；`og:*`/`twitter:*`/JSON-LD 不随运行时语言变化；`og:image`/`twitter:image` 仍为相对路径（部分社交爬虫要求绝对 URL）；本地化标题依赖语言包加载，首帧仍是英文静态标题；描述在 `index.html` 与 `en.json` 各存一份（无自动守护，见 R-001）。
- **既有决定**：`loopback-start.test.mjs` 接入 CI 已在 T-0019 由负责人归档为 `DEFERRED`；因此新路由的端到端断言仍为手工门禁，CI（`engineering-checks.yml`）只覆盖直接调用 `injectDeploymentOrigin` 的单元层。本审查不将其列为新发现。
- **多别名域名的 SEO 取舍**：canonical 现在随请求主机自指；同一部署经多个主机名访问时会各自自指而非收敛到唯一地址（属 REQ-007 的授权行为，记录未单列）。未验证真实抓取下的选择结果，标记为待验证。

## 9. 复审范围（建议）

1. **R-001**：只读复核新增断言与措辞；复跑 `node --test dev/checks/seo-metadata.test.mjs`、`npm run check`、`npm run test:check`；按 §6 的漂移变异复验（由实施者执行）。若只改测试与记录、不改产品源码，不需要重审 §4 的其余矩阵。
2. **R-002/R-003**：只读核对记录（批准依据/记录指针、远端指针），无需重跑代码门禁。
3. 若产品代码再变（候选不再是 `7044459`），需按新候选重新核对 §3 的 HTTP/浏览器探针与 §4 矩阵；新增问题从 `R-004` 起编号，已关闭项沿用本文件编号。
4. 外部环境验证（真实反代 + TLS、爬虫/GSC、zh-HK 真机）与负责人待确认项，建议在验收前由负责人安排或明确接受，不由审查者代做。

## 10. 记录边界

- 本报告为审查者产物；未修改 `TASK.md`、`IMPLEMENTATION-001.md`、业务源码、测试或 `.github/workflows`。
- `docs/tasks/INDEX.md` 仍记 T-0020“待独立审查”；按协议由索引维护者在审查落盘后同步状态，审查者不并改共享索引。
- 审查通过不等于验收、代码合入授权或发布许可；`MERGED`/`NOT_RELEASED` 状态与后续验收/发布以负责人决定为准。

## 下一步建议

请负责人把当前候选（产品代码 `7044459`）、本 `REVIEW-001.md` 与 `R-001`（另 `R-002`/`R-003` 记录项）交给主开发 Agent，按「审查问题核实、根因修复与验证」补上防漂移断言并更正记录；完成后再做一次只读复审（范围见 §9），不要由审查者代改。
