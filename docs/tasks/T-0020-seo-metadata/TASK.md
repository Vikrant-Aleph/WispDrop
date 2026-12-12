# T-0020｜SEO 与多语言页面元数据补充

- 类型/规模：SEO + i18n。以**轻量**启动（单文件记录），因第 2 轮涉及 HTTP 公共行为（`/` 的响应生成）且负责人要求交独立审查，**升级为标准**：交付独立审查前生成 [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)。审查指出记录缺口后，已按建议补**事后整理**的 [SPEC-001.md](SPEC-001.md)（明确标注非事前批准，批准依据为负责人两轮指示）与 [PROGRESS.md](PROGRESS.md)；未补 `PLAN`（工作已完结，事后编计划会伪造流程），取舍见 SPEC-001 头部与 [FIXES.md](FIXES.md)（R-002）。
- 状态：两轮实施与自检完成；第 1 轮独立审查 [REVIEW-001.md](REVIEW-001.md) 结论**有条件通过**（无 P0/P1）；第 2 轮独立复审 [REVIEW-002.md](REVIEW-002.md) 结论**通过**：R-001～R-003 均 `VERIFIED`，新发现 R-004（P3，SPEC-001 的 AC 证据序号记录项）不阻断，已按复审建议修正（`9dc111d`，`FIXED_PENDING_REVIEW`），审查循环结束。**2026-12-13 负责人指示「验收+归档+push」**：[REPORT-001.md](REPORT-001.md) 验收通过（`ACCEPTED` → `ARCHIVED`），R-004 记录修正由验收确认；目录原地保留，归档后不重开本任务。已按负责人指示逐轮推送 `origin/master`（第 1 轮 `f568459` + 记录 `41df7b3`，第 2 轮 `181a1d6` + 记录 `7044459`，实施报告 `7b10954`/`25defc1`，审查 `6b39d5c`，R-001 修复 `753f18a`，修复记录 `6d0fe1c`，R-004 记录修正 `9dc111d`，复审与记录 `e409554`）。未打标签、未发布、未部署。
- 授权：负责人第 1 轮直接给出五条需求（严格视觉约束、动态 `lang`/标题/描述、canonical 与 Open Graph、JSON-LD、核对关于页与 sitemap），并随后指示「每做一步改动都 push」；第 2 轮追问「canonical 能否在容器部署时自动生成」并要求给 `zh-HK`/`zh-TW` 补页面元数据。未授权打标签、发布、部署、改依赖或合并上游。
- 基准：第 1 轮 `origin/master` = `2bdbc30`；第 2 轮基准 = `41df7b3`（第 1 轮实现与记录均已推送）。

## 需求（负责人口述，按原文拆分）

1. 不得改变现有页面视觉外观与交互布局；不得在首页新增任何可见文字、页脚或 UI 元素，不以 `display: none`、`sr-only` 等 CSS 隐藏 `<body>` 文本。
2. 静态 `index.html` 保留与静态 `<title>`、`<meta name="description">` **同一种语言**的默认 `lang`；初始化与切换语言时按实际生效界面语言更新 `document.documentElement.lang`，并同步 `document.title` 与描述。
3. 补 `<link rel="canonical" href="https://wispdrop.109601.xyz/" />` 与基础 Open Graph（`og:type`、`og:title`、`og:description`、`og:url`）。
4. 在 `<head>` 注入 `application/ld+json` 的 Schema.org `WebApplication`，说明名称、网址、分类 `UtilitiesApplication`、核心功能（免注册跨平台文件与文字传输、局域网自动发现、六位码配对、公共房间、WebRTC 点对点直传）与 GitHub 仓库。
5. 若「关于」是独立路由则加入 sitemap（`<lastmod>` 最新）；若是弹窗/组件，其简介必须在初始渲染的 HTML/DOM 中，无需点击即可被抓取。

## 关键决策

- **D-001 静态默认语言取英文。** 静态 `<title>`、`og:*`、`twitter:*`、`Localization.defaultLocale = "en"` 与 SW 预缓存语言包已是英文；原静态描述是唯一的中文项（来自 `c4b2cf4` 的 CN 浏览器提示提交），属 `lang="en"` 与中文描述不一致。故把静态描述改为与英文标题配套的英文，中文文案移入 `zh-CN` 语言包供运行时使用。改静态标题为中文会改变所有访客的标签页/搜索结果标题，超出「不改变现有外观」的最小改动。
- **D-002 只有 `lang`、`title`、`description` 随语言变化。** 需求只列这三项；`og:*`、`twitter:*` 与 JSON-LD 保持服务端默认英文——社交爬虫不执行脚本，运行时改写对它们无意义。
- **D-003 元数据翻译进语言包，缺项静默回退。** 新增 `document-titles.page-title` / `page-description`，目前仅 `en`、`zh-CN` 提供。读取走新增的静默查询而不是 `getTranslation()`：后者对每个缺项打 3～5 行警告，而元数据在 50 个语言包里都没有条目、且每次启动都会执行，用它会制造持续噪音。缺项回退到**服务端默认值**（构造时捕获），因此从中文切到无条目语言不会残留中文标题。
- **D-004 关于页无需改 sitemap。** 「关于」是 `index.html` 内的 `<x-about id="about">`，由 URL hash 的 `:target` 显隐，不是独立路由；简介 `<p data-i18n-key="about.summary">` 带英文默认文本，初始 HTML 即有内容（`connectivity-about` 测试已覆盖翻译）。因此 `GET /sitemap.xml` 仍只有站点根一条，符合 D-004 的判定。
- **D-005 关闭弹窗恢复「当前语言」标题。** `Dialog.hide()` 原先把标题重置为硬编码英文；一旦标题按语言变化，这里会立刻造成 `lang=de` 而标题为英文的不一致。改为调用 `Localization.getPageTitle()`。
- **D-006 递增应用壳世代 `1.12.4-wispdrop.3` → `.4`。** `index.html`、`localization.js`、`ui.js` 都在 SW 的缓存优先壳内，不递增则已安装客户端永远拿到旧壳（T-0006 R-002 的既有结论）。同步 `index.html` 7 处 `?g=`、`data-shell-generation`、`service-worker.js` 的 `cacheVersion`，以及三处钉住该令牌的测试。

## 实际修改

| 文件 | 内容 |
| --- | --- |
| [public/index.html](../../../public/index.html) | 静态描述改为与英文标题配套的英文；新增 canonical、`og:type=website`（原为 `article`）、`og:url`，`og:description` 与描述同源；新增 `WebApplication` JSON-LD；应用壳世代 7 处 `?g=` 与 `data-shell-generation` 同步为 `1.12.4-wispdrop.4`。`<body>` 未增删任何节点或文本。 |
| [public/scripts/localization.js](../../../public/scripts/localization.js) | 构造时捕获服务端默认标题/描述；`setTranslation()` 末尾改调 `setDocumentMetadata(locale)`，统一写 `lang`、`document.title` 与描述；新增 `getPageTitle()` 与静默的 `getMetadataTranslation()`。 |
| [public/scripts/ui.js](../../../public/scripts/ui.js) | `Dialog.hide()` 用 `Localization.getPageTitle()` 取代硬编码英文标题。 |
| [public/lang/en.json](../../../public/lang/en.json)、[zh-CN.json](../../../public/lang/zh-CN.json) | 新增 `document-titles.page-title` / `page-description`；英文值与静态 `<head>` 完全一致（由新测试守护），中文为原静态描述的润色版。 |
| [public/service-worker.js](../../../public/service-worker.js) | `cacheVersion = 'v1.12.4-wispdrop.4'`。 |
| [dev/checks/seo-metadata.test.mjs](../../../dev/checks/seo-metadata.test.mjs) | 新增 7 条：静态三种语言值一致、canonical/OG、JSON-LD 内容且不写入 `<body>`、关于页文案与 sitemap 单条、运行时三项随语言切换、缺项回退且无警告、弹窗恢复本地化标题。 |
| [dev/checks/icon-assets.test.mjs](../../../dev/checks/icon-assets.test.mjs)、[opfs-download-worker.test.mjs](../../../dev/checks/opfs-download-worker.test.mjs)、[browser-loopback.mjs](../../../dev/checks/browser-loopback.mjs) | 同步新的缓存名/世代令牌期望。 |
| [dev/checks/receive-ui.test.mjs](../../../dev/checks/receive-ui.test.mjs)、[ui-accessibility.test.mjs](../../../dev/checks/ui-accessibility.test.mjs) | 测试替身补 `Localization.getPageTitle`，与 `ui.js` 的新依赖一致。 |
| [package.json](../../../package.json)、[docs/development.md](../../development.md)、[docs/architecture.md](../../architecture.md) | 新测试并入 `test:check`；开发说明列出该门禁；架构页记录静态默认值与运行时同步的契约。 |

## 验证（全部本机、无外网）

| 命令 | 结果 |
| --- | --- |
| `npm run check` | `Checked 31 JS files, 56 JSON files, 170 asset references and 114 i18n bindings; 0 problem(s).` |
| `npm run test:check` | `tests 158 / pass 158 / fail 0`（改动前 151；新增 7 条与差异一致） |
| `node --test dev/checks/seo-metadata.test.mjs` | `7 pass / 0 fail` |
| 变异 A：临时删除 canonical 与 `og:url` | 该文件 `1 fail`（`the served head carries the canonical URL and the basic Open Graph set`），恢复后备份 sha256 一致、`7 pass` |
| 变异 B：把 `setDocumentMetadata(locale)` 换回只写 `lang` | `1 fail`（`the page language, title and description follow the bundle that is rendered`），恢复后哈希一致、`7 pass` |
| `node --test dev/checks/receive-ui.test.mjs dev/checks/transfer-flow.test.mjs dev/checks/resume-manager.test.mjs dev/checks/resume-timeout.test.mjs dev/checks/opfs-download-worker.test.mjs dev/checks/opfs-download-page.test.mjs dev/checks/stream-writer.test.mjs` | 首次 `76 / 66 pass / 10 fail`，全部为 `TypeError: Localization.getPageTitle is not a function (ui.js:958)`；补测试替身后 `76 pass / 0 fail` |
| `node dev/checks/pwa-shell-upgrade.mjs --static-only` | `PASS: static gate (old 32b14ba… = unversioned, new 1.12.4-wispdrop.4)` |
| `node dev/checks/pwa-shell-upgrade.mjs --browser <Chrome 158>` | exit 0；六阶段 PASS + 1 条 INFO，359 次夹具请求，无外网；`1.11.5-wispdrop.23` 安装 → 等待升级 → `1.12.4-wispdrop.4` 预缓存 35 项、旧窗保留、关闭旧窗后删除旧缓存并重载、离线壳与私有查询回退、带门控回滚不混用资产 |
| 本机 Node 实例（`--localhost-only`，`PORT=34211`，临时 `RTC_CONFIG={"iceServers":[]}`，`WS_FALLBACK/SIGNALING_SERVER/DEBUG_MODE=false`） | `GET /` → 200、66309 字节；`<html lang="en" data-shell-generation="1.12.4-wispdrop.4">`；head 含新描述、canonical、`og:type=website`、`og:url`；JSON-LD 解析为 `WebApplication`（名称/网址/`UtilitiesApplication`/功能/`sameAs`）；7 处 `?g=` 均为 `.4` |
| 隔离临时 profile 的 headless Chrome（`--dump-dom`，`--virtual-time-budget=9000`） | 系统默认中文：`<html lang="zh-CN">`、中文标题与中文描述；`--lang=en-US`：`<html lang="en">`、英文标题与英文描述；Chrome stderr 无页面 JS 错误（仅无关的扩展注册表警告） |
| `git diff --check` | 无输出（退出 0） |

## 第 2 轮（2026-12-12，负责人追加要求）

负责人追问「canonical 可以在容器部署的时候自动生成吗？需要给 zh-HK/zh-TW 补页面元数据」。

- **D-007 canonical 按请求来源生成，不靠构建步骤或环境变量。** 复用 `resolveSitemapOrigin(req, conf.trustProxy)`——sitemap 与 robots 已有的唯一来源推导：容器、反向代理或任一自建实例只要把公开 `Host` 转发给应用（部署文档已要求），`GET /`、`GET /index.html` 返回的 canonical、`og:url`、JSON-LD `url` 就是该实例自己的地址，无需构建、域名配置或新环境变量。来源无法解析时保留文件默认值并仍返回 200；只静态托管 `public/` 时默认值仍是合法绝对 URL。
- **D-008 只整体替换「文件里的默认来源」。** [server/shell.js](../../../server/shell.js) 从文件的 canonical 取默认 URL，仅在来源可解析且不同时替换文档内该来源的全部出现位置（三处绝对 URL 指向同一来源）；canonical 缺失或相对时不做替换，避免把相对路径拆坏。请求来源经 `parseRequestHost` 白名单校验，只含 `[A-Za-z0-9._~:\[\]_]`，不会向 HTML 注入引号或标签。
- **D-009 `zh-HK` / `zh-TW` 补页面元数据。** 文案沿用各自语言包既有用词（HK：檔案／區域網絡／配對碼／毋須登記；TW：檔案／區域網路／配對碼／無須註冊），此前两者回退英文默认值。
- **D-010 壳世代 `1.12.4-wispdrop.4` → `.5`。** 语言包与 `index.html` 按世代缓存：只改内容不换令牌时，已安装客户端仍命中 `.4` 的缓存条目而看不到新文案；`.4` 是否已被部署无法从仓库判定，故取新令牌保证送达。

### 第 2 轮改动

| 文件 | 内容 |
| --- | --- |
| [server/shell.js](../../../server/shell.js) | 新增 `injectDeploymentOrigin(html, origin)`：取出文件 canonical 的默认来源，在来源可解析且不同时替换文档内全部该来源；无 canonical、相对 canonical 或来源不可用时原样返回。 |
| [server/server.js](../../../server/server.js) | 在 `express.static` 之前注册 `GET ['/', '/index.html']`：异步读壳、`res.type('html')`、`Cache-Control: public, max-age=0`、注入来源后 `res.send`；读失败转交静态挂载，保留原行为。 |
| [public/index.html](../../../public/index.html) | 注释补充「公开来源是静态托管的默认值，应用会按部署替换」；世代令牌 8 处改为 `.5`。 |
| [public/lang/zh-HK.json](../../../public/lang/zh-HK.json)、[zh-TW.json](../../../public/lang/zh-TW.json) | 新增 `document-titles.page-title` / `page-description`。 |
| [public/service-worker.js](../../../public/service-worker.js) | `cacheVersion = 'v1.12.4-wispdrop.5'`。 |
| [dev/checks/seo-metadata.test.mjs](../../../dev/checks/seo-metadata.test.mjs) | 新增 3 条：三处绝对 URL 同步替换且其余字节不变、来源不可用/相对 canonical 保留默认、三个中文语言包各用自己的标题与描述。 |
| [dev/checks/loopback-start.test.mjs](../../../dev/checks/loopback-start.test.mjs) | 真实入口断言：回环来源写入 canonical/`og:url` 且页面不含公开来源；`Host: files.example.com` 得到该来源；`Host: bad host` 仍 200 并保留默认。 |
| 世代令牌同步 | [icon-assets.test.mjs](../../../dev/checks/icon-assets.test.mjs)、[opfs-download-worker.test.mjs](../../../dev/checks/opfs-download-worker.test.mjs)、[browser-loopback.mjs](../../../dev/checks/browser-loopback.mjs) 的期望改为 `.5`。 |
| [docs/architecture.md](../../architecture.md)、[docs/host-your-own.md](../../host-your-own.md) | 记录壳按请求来源替换；部署文档说明同两条代理头同时决定 sitemap、robots 与 canonical。 |

### 第 2 轮验证（本机、无外网）

| 命令/探针 | 结果 |
| --- | --- |
| `npm run check` | `Checked 32 JS files, 56 JSON files, 170 asset references and 114 i18n bindings; 0 problem(s).` |
| `npm run test:check` | `tests 161 / pass 161 / fail 0`（第 1 轮 158，+3） |
| `node --test dev/checks/loopback-start.test.mjs` | `tests 3 / pass 3 / fail 0`（含新增 HTTP 断言） |
| `node dev/checks/pwa-shell-upgrade.mjs --static-only` | `PASS: … new 1.12.4-wispdrop.5` |
| `node dev/checks/pwa-shell-upgrade.mjs --browser <Chrome 158>` | exit 0，六阶段 PASS + 1 INFO，362 次夹具请求、无外网；`1.11.5-wispdrop.23` → `1.12.4-wispdrop.5` 预缓存 35 项、旧缓存清除、离线壳、回退门控 |
| 本机实例（`TRUST_PROXY=1`、`PORT=34212`、临时 RTC 配置）原始 socket | 默认 `Host`：canonical/`og:url`/JSON-LD 均为 `http://127.0.0.1:34212/`；`Host: wispdrop.example.com` + `X-Forwarded-Proto: https`：三者均为 `https://wispdrop.example.com/`；`Host: bad host`：200 且三者均为文件默认 `https://wispdrop.109601.xyz/`；`/index.html` 同样注入；`HEAD /` 200 `text/html; charset=utf-8`；ETag 条件请求 304 空 body；静态资源 200；未知路径 301 → `/`；`Cache-Control: public, max-age=0` |
| headless Chrome（`--lang=zh-TW` 访问上述实例） | `<html lang="zh-TW">`、繁体标题与描述、canonical 仍为该实例来源（运行时只改 lang/标题/描述），无页面 JS 错误 |
| `git diff --check` | 无输出（退出 0） |

## 审查后修复（2026-12-13）

- 原始审查 [REVIEW-001.md](REVIEW-001.md)（只读、有条件通过、无 P0/P1）逐字保留为提交 `6b39d5c`，结论与条件未改写。
- **R-001（P2）**：报告与本文声称“静态 `<head>` 与 `en` 包互等由测试守护”实际不存在 → 在 [dev/checks/seo-metadata.test.mjs:74-83](../../../dev/checks/seo-metadata.test.mjs#L74-L83) 新增互等断言（`753f18a`）；双向漂移变异（只改 `en.json`、只改静态 `<title>`）各触发 `1 fail`，恢复后哈希一致、`11 pass`。
- **R-002（P3，记录层）**：补 [SPEC-001.md](SPEC-001.md)（事后整理，含 `AC-001`～`AC-008`）与 [PROGRESS.md](PROGRESS.md)，本文同步指针；未补 `PLAN`，理由见 SPEC 头部。记录方式本身仍待负责人确认。
- **R-003（P3）**：远端指针改为不随记录提交过期的表述与核对命令（见文末）。
- **复审（REVIEW-002，2026-12-13）**：R-001 的互等断言经隔离副本双向复现（只改 `en.json` / 只改静态 `<title>` 均 `1 fail`，恢复后 `11 pass`），R-002 的事后 SPEC/PROGRESS 与 `AC` 指针、R-003 的新指针均核实，三项 `VERIFIED`；新发现 **R-004（P3）**：SPEC-001 的 AC-001/003/004 证据序号仍按新增用例前的顺序，需记录修正，不影响代码与门禁。审查循环结束。
- **R-004（P3，记录层，复审新发现）**：[SPEC-001.md](SPEC-001.md) §4 的证据序号已改为当前顺序并附用例名——AC-001 → 第 4 条；AC-003 → 第 3/8/9 条；AC-004 → 第 3/8 条（`9dc111d`）。只改记录，未动测试与产品代码；状态 `FIXED_PENDING_REVIEW`，REVIEW-002 §9 声明无需第三轮，按 P3 交由负责人验收时确认。
- 产品代码未变：`public/`、`server/`、`package.json` 与 `7044459` 逐字一致；壳世代仍 `1.12.4-wispdrop.5`。
- 逐项证据、复验方法与状态见 [FIXES.md](FIXES.md)；阶段状态见 [PROGRESS.md](PROGRESS.md)。主开发未将任何一项标为 `VERIFIED`；本轮 `VERIFIED` 由独立审查者在 [REVIEW-002.md](REVIEW-002.md) 与 [FIXES.md](FIXES.md) 记录。

## 验收与归档（2026-12-13）

- 依据：负责人本轮直接指示「验收+归档+push」；[REPORT-001.md](REPORT-001.md) 记录逐项 AC 结论、验收时复跑门禁、兼容/回滚与发布状态。
- 结论：`ACCEPTED`（验收通过）→ `ARCHIVED`；集成 `MERGED`（`origin/master`），发布 `NOT_RELEASED`、未部署。产品代码仍为 `7044459`。
- 边界：真实爬虫/GSC、真实反代+TLS、`zh-HK` 真机、弹窗真实浏览器行为、真实 PWA 升级未验证；默认语言、`og:image` 绝对地址、来源异常告警、多主机名 canonical 等产品取舍未决，均不因验收视为已通过或已决定。
- 归档：目录原地保留，`INDEX.md` 移入历史任务；后续改动另开新任务。

## 未解决问题与风险

- **未验证**：真实 Googlebot/Bingbot、Search Console 与社交卡片抓取器；真实部署（HTTPS 反向代理 + TLS）下的抓取与 canonical 选择；除 Chromium 158 外的浏览器。本记录只证明「服务端 HTML 正确、运行时一致、回环浏览器行为正确」。
- **待确认（负责人）**：① 若希望部署站点默认中文，需要另行把静态 `lang`/标题/描述/JSON-LD 与 `en`/`zh-CN` 文案对调（D-001 的反向选择）。② `og:image` / `twitter:image` 仍是相对路径（`images/android-chrome-512x512.png`），部分社交爬虫要求绝对 URL；本轮未改（不在需求内），壳既已按来源生成，可另案改为绝对地址。③ 是否需要在来源与预期不符时给出运行时提示（目前只按请求来源生成，不告警）。
- **剩余风险**：① canonical 与 sitemap/robots 同源：反向代理若不转发公开 `Host`（如部署文档里 Apache `ProxyPass` 默认行为），三者会一起写成 `host:port` 或 `http`，属部署配置问题，已在部署文档说明；② 按来源变化的响应声明 `max-age=0`，共享缓存仍须按主机分键；③ `/` 与 `/index.html` 不再由 `express.static` 提供，`Last-Modified`/`If-Modified-Since` 由 ETag + `Cache-Control` 取代（实测条件请求 304 正常），SW 仍按请求缓存；④ `og:title`/`og:description`、`twitter:*` 与 JSON-LD 不随运行时语言变化（D-002），分享抓取器看到英文默认值；⑤ 本地化标题依赖语言包加载完成，首帧仍是英文静态标题；⑥ 描述文本在 `index.html` 与 `en.json` 各存一份，由测试防漂移；⑦ 壳世代递增使已安装客户端下次访问重取壳（PWA 门禁覆盖，真实老 profile 仍以夹具模拟）。
- **提交范围说明**：`f568459` 的同一次 push 带上了工作区既有的 `b2ed330`（T-0019 文档，非本任务产出）；第 2 轮为 `181a1d6`。未改动他人提交内容。
- **工作区与可访问性**：产品代码 HEAD = `7044459`；R-001 测试修复 `753f18a`；修复记录 `6d0fe1c`；第 1 轮审查 `REVIEW-001.md` 固定为 `6b39d5c`。第 2 轮复审新增 `REVIEW-002.md` 并更新本文件与 `FIXES.md` 的复审字段（提交后以远端为准）。核对：`git diff 7044459..origin/master -- public server package.json` 应为空，`git log --oneline -5 origin/master` 可看到上述提交。跨分支/worktree 以远端提交为准，未提交记录不自动共享。
