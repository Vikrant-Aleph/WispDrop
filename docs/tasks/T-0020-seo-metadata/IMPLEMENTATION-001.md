# IMPLEMENTATION-001｜T-0020 SEO 与多语言页面元数据补充

## 0. 交付概要

| 项 | 内容 |
| --- | --- |
| 实施者 | 主开发 Agent（root `lead`，DeepSeek Harness，单会话两轮） |
| 日期 | 第 1 轮 2026-12-12；第 2 轮 2026-12-12（Asia/Singapore） |
| 状态 | 候选已实现、本地自检完成，**待独立审查**；未打标签、未发布、未部署 |
| 候选 | **产品代码 = `7044459`**（`origin/master`）；本任务提交 `f568459`（第 1 轮实现+测试+文档）、`41df7b3`（第 1 轮记录）、`181a1d6`（第 2 轮实现+测试+文档）、`7044459`（第 2 轮记录）；基线 `2bdbc30`。本报告随记录提交推送，只增改 `docs/tasks/`，不改变产品代码。 |
| 排除项 | `b2ed330`（`docs(T-0019): …`，非本任务产出，实施前已在本地工作区；随第 1 轮 push 进入远端，**不计入本候选差异**，未改动其内容） |
| 工作区 | 干净，无未跟踪文件；`master` 与 `origin/master` 同步 |
| 记录规模 | 本任务以**轻量**（单 `TASK.md`）开始；因涉及 HTTP 公共行为并送独立审查，升级为**标准**并产出本报告。**未另写 `SPEC`/`PLAN`/`PROGRESS`**：需求来自负责人两轮直接指示（§1），实现与自检在同一会话完成，事后补写批准版会伪造流程。这是记录层缺口，供审查者判断可审查性，不代审查结论。 |
| 需求与决策全文 | [TASK.md](TASK.md)（需求原文拆解、D-001～D-010、逐轮验证记录） |

## 1. 有效需求（来源：负责人两轮直接指示）

**第 1 轮**（五条）：

- REQ-001 不改变现有页面视觉外观与交互布局；不得在首页新增可见文字、页脚或 UI 元素；禁止用 `display: none`、`sr-only` 等在 `<body>` 隐藏文本。
- REQ-002 静态 `index.html` 的 `lang` 与静态 `<title>`、`<meta name="description">` 保持同一语言；初始化与切换语言时按实际生效界面语言更新 `document.documentElement.lang`，并同步 `document.title` 与描述。
- REQ-003 增加 `<link rel="canonical" href="https://wispdrop.109601.xyz/" />`。
- REQ-004 补充基础 Open Graph：`og:type`、`og:title`、`og:description`、`og:url`。
- REQ-005 在 `<head>` 注入 Schema.org `WebApplication` JSON-LD：名称、网址、`applicationCategory: UtilitiesApplication`、核心功能（免注册、跨平台、局域网自动发现、六位码配对、公共房间、WebRTC 点对点直传）与 GitHub 仓库。
- REQ-006 核对「关于」：独立路由则加入 sitemap（`<lastmod>` 最新）；弹窗/组件则简介须在初始 HTML/DOM 中，无需点击即可抓取。

**第 2 轮**（负责人追问 + 追加）：

- REQ-007 canonical 能否在容器部署时自动生成（要求实现，而非硬编码单一域名）。
- REQ-008 给 `zh-HK`、`zh-TW` 补页面元数据。
- 流程要求：每做一步改动都 push（已执行，见 §0 提交）。

## 2. 非目标

- 不新增/移动页面可见元素与文案，不改布局、交互、主题、PWA 清单。
- 不改传输、信令、房间/配对语义、存储键、依赖或构建步骤（仓库仍无前端构建）。
- 不改 sitemap 的路径集合与 robots 策略语义；「关于」仍非独立路由。
- 本次不改 `og:image` / `twitter:image`（仍为相对路径，见 §7）。
- 不打标签、不发布、不部署、不合并上游。

## 3. 设计与关键决策（摘要；细节见 [TASK.md](TASK.md)）

| 编号 | 决策 |
| --- | --- |
| D-001 | 静态默认语言取英文：静态标题、`og:*`、`twitter:*`、`Localization.defaultLocale`、SW 预缓存包本已英文；原中文描述是唯一中文项（来自 `c4b2cf4`），统一为英文，中文文案进 `zh-CN` 包 |
| D-002 | 只有 `lang`、标题、描述随运行时语言变化；`og:*`、`twitter:*`、JSON-LD 保持默认英文（社交爬虫不执行脚本） |
| D-003 | 页面元数据翻译进语言包（`document-titles.page-title` / `page-description`），缺项静默回退到服务端默认值，不走 `getTranslation()` 的缺键告警路径 |
| D-004 | 「关于」是 `index.html` 内的 `<x-about>`（`:target` 显隐），简介已在初始 HTML；sitemap 仍只有站点根 |
| D-005 | `Dialog.hide()` 恢复当前语言标题，移除硬编码英文标题 |
| D-006 | 第 1 轮壳世代 `1.12.4-wispdrop.3` → `.4`（壳文件变更需新令牌才能送达已安装客户端） |
| D-007 | canonical/`og:url`/JSON-LD `url` 按**请求来源**生成，复用 `resolveSitemapOrigin`（与 sitemap、robots 同一解析器），不引入构建期域名或环境变量 |
| D-008 | 只整体替换文件中 canonical 的默认来源；canonical 缺失/相对或来源不可解析时原样返回；来源经 `parseRequestHost` 白名单字符校验，不可注入 HTML |
| D-009 | `zh-HK`/`zh-TW` 文案沿用各自语言包既有用词（HK：檔案／區域網絡／毋須登記；TW：檔案／區域網路／無須註冊） |
| D-010 | 第 2 轮壳世代 `.4` → `.5`：语言包与 `index.html` 按世代缓存，`.4` 是否已部署无法从仓库判定，取新令牌保证送达 |

**未采用方案**：① 构建期/环境变量注入（仓库无构建步骤，且 `npm start` 与容器行为会分叉）；② 客户端改写 canonical（爬虫不保证执行脚本，canonical 是最不该依赖 JS 的标签）；③ 把域名写死在代码常量（等于把公开实例的身份强加给所有自建实例）。

## 4. 实际变更（文件 → 关键原因）

| 文件 | 变更与原因 |
| --- | --- |
| [server/shell.js](../../../server/shell.js)（新增 26 行） | `injectDeploymentOrigin(html, origin)`：从文件的 canonical 取默认来源；`origin` 可解析且不同时替换文档内全部该来源（canonical、`og:url`、JSON-LD `url` 同时指向同一部署）；无 canonical、相对 canonical、来源为空时原样返回。**只为来源替换而存在**，不解析 HTML。 |
| [server/server.js:62-78](../../../server/server.js#L62-L78) | 在 `express.static` **之前**注册 `GET ['/', '/index.html']`：异步读壳 → `res.type('html')` → `Cache-Control: public, max-age=0` → 注入来源 → `res.send`。读失败 `next()` 交回静态挂载，保留缺文件时的原行为。注册顺序保证壳不会以默认来源被静态中间件送出。 |
| [public/index.html:35-58](../../../public/index.html#L35-L58) | 静态描述改为英文（与标题、OG、`defaultLocale` 同语言）；新增 canonical、`og:type=website`（原 `article`）、`og:url`、`og:description`（与描述同源）；新增 `WebApplication` JSON-LD；注释说明公开来源是静态默认值、会被部署替换。**`<body>` 未增删任何节点或文本。** |
| [public/index.html:5](../../../public/index.html#L5)、`:66-69`、`:959-966` | 壳世代 8 处（`data-shell-generation` + 7 个 `?g=`）→ `1.12.4-wispdrop.5`。 |
| [public/scripts/localization.js:4-9](../../../public/scripts/localization.js#L4-L9) | 构造时捕获服务端默认标题与描述，作为缺项回退。 |
| [public/scripts/localization.js:100](../../../public/scripts/localization.js#L100)、`:111-129` | `setTranslation()` 末尾改调 `setDocumentMetadata(locale)`：一次写入 `lang`、`document.title`、`meta[name=description]`；`getPageTitle()` 供弹窗恢复标题。 |
| [public/scripts/localization.js:254-262](../../../public/scripts/localization.js#L254-L262) | `getMetadataTranslation(key)`：先当前包、再默认包，缺项返回 `undefined`，不产生缺键警告（50 个语言包都没有这两个键，且每次启动都会读）。 |
| [public/scripts/ui.js:958](../../../public/scripts/ui.js#L958) | `Dialog.hide()` 用 `Localization.getPageTitle()` 取代硬编码英文标题。 |
| [public/lang/en.json:226-227](../../../public/lang/en.json#L226-L227)、[zh-CN.json:227-228](../../../public/lang/zh-CN.json#L227-L228)、[zh-HK.json:205-206](../../../public/lang/zh-HK.json#L205-L206)、[zh-TW.json:205-206](../../../public/lang/zh-TW.json#L205-L206) | `document-titles.page-title` / `page-description`；英文值与静态 `<head>` 完全一致（由测试守护）。 |
| [public/service-worker.js:3](../../../public/service-worker.js#L3) | `cacheVersion = 'v1.12.4-wispdrop.5'`。 |
| [dev/checks/seo-metadata.test.mjs](../../../dev/checks/seo-metadata.test.mjs)（基线→候选 +192 行、10 条用例） | 静态 head 语言一致、canonical/OG、JSON-LD 且不写入 `<body>`、关于页文案与 sitemap 单条、运行时三项同步、缺项静默回退、部署来源替换、不可解析回退、三个中文包各自文案、弹窗标题恢复。 |
| [dev/checks/loopback-start.test.mjs:65-72](../../../dev/checks/loopback-start.test.mjs#L65-L72)、`:108-116` | 真实 Node 入口断言：回环来源写入 canonical/`og:url` 且页面无公开来源；`Host: files.example.com` → 该来源；`Host: bad host` → 200 + 默认来源。 |
| [dev/checks/icon-assets.test.mjs:23-24](../../../dev/checks/icon-assets.test.mjs#L23-L24)、[opfs-download-worker.test.mjs:207](../../../dev/checks/opfs-download-worker.test.mjs#L207)、[browser-loopback.mjs:3609](../../../dev/checks/browser-loopback.mjs#L3609) | 钉住缓存名/世代令牌的期望同步到 `.5`。 |
| [dev/checks/receive-ui.test.mjs:82](../../../dev/checks/receive-ui.test.mjs#L82)、[ui-accessibility.test.mjs:795](../../../dev/checks/ui-accessibility.test.mjs#L795) | 测试替身补 `Localization.getPageTitle`，与 `ui.js` 新依赖一致（首次运行暴露 10 条失败，见 §6）。 |
| [package.json](../../../package.json) | `test:check` 加入新测试文件。 |
| [docs/architecture.md:14](../../architecture.md#L14)、[docs/development.md:12](../../development.md#L12)、[docs/host-your-own.md:396-401](../../host-your-own.md#L396-L401) | 记录壳按请求来源替换的契约、测试入口，以及「同两条代理头同时决定 sitemap、robots 与 canonical」。 |

## 5. 与既有行为的差异（审查重点）

1. **静态默认语言**：`<meta name="description">` 由中文改为英文；中文文案移入 `zh-CN` 包，`zh-CN` 用户加载后仍显示中文描述。静态 `<title>` 未改。
2. **`og:type`**：`article` → `website`（主页 Web 应用的正确类型）。
3. **`/` 与 `/index.html` 的提供方式**：由 `express.static` 改为显式路由。附带变化：不再发送 `Last-Modified`，条件请求由 ETag 承担（实测 `If-None-Match` → 304 空 body）；`Content-Type`、`Cache-Control: public, max-age=0`、HEAD、静态资源、未知路径 301 均实测不变。
4. **绝对 URL 来源**：canonical、`og:url`、JSON-LD `url` 按请求来源生成；来源不可解析时保留文件默认值（仍 200）。不告警。
5. **弹窗关闭**：恢复「当前语言」标题，而非固定英文。
6. **SW 壳世代**：`1.12.4-wispdrop.3` → `.4`（第 1 轮）→ `.5`（第 2 轮）。令牌不透明，不代表发行版本；`.5` 使已安装客户端取得新壳与新语言包。
7. **未改动**：`/config`、`/ip`、WS 信令与心跳、静态资源、`/sitemap.xml` 的路径集合与 `<lastmod>` 来源、`/robots.txt` 策略语义、manifest、数据存储。

兼容性：无数据迁移、无协议变化、无新增依赖；旧版本 HTML 与新版本资源不混用（世代令牌机制不变）；静态托管 `public/` 的场景仍得到合法默认 canonical。

## 6. 自检命令与证据（全部本机、无外网）

| 命令 / 探针 | 实际结果 |
| --- | --- |
| `npm run check`（最终候选） | `Checked 32 JS files, 56 JSON files, 170 asset references and 114 i18n bindings; 0 problem(s).` |
| `npm run test:check`（最终候选） | `tests 161 / pass 161 / fail 0`（基线 151；第 1 轮 +7，第 2 轮 +3） |
| `node --test dev/checks/seo-metadata.test.mjs` | `10 pass / 0 fail` |
| 变异：临时删除 canonical 与 `og:url` | 该文件 `1 fail`；恢复后备份 sha256 一致、复跑通过 |
| 变异：把 `setDocumentMetadata(locale)` 换回只写 `lang` | `1 fail`（运行时三项同步用例）；恢复后哈希一致、复跑通过 |
| `node --test receive-ui transfer-flow resume-manager resume-timeout opfs-download-worker opfs-download-page stream-writer` | 实现后首次 `76 / 66 pass / 10 fail`，全部为 `TypeError: Localization.getPageTitle is not a function (ui.js:958)`（测试替身缺新依赖）；补替身后 `76 pass / 0 fail` |
| `node --test dev/checks/loopback-start.test.mjs` | `tests 3 / pass 3 / fail 0`（真实入口；含三种 Host 的 canonical 断言） |
| `node dev/checks/pwa-shell-upgrade.mjs --static-only` | `PASS: static gate (… new 1.12.4-wispdrop.5)` |
| `node dev/checks/pwa-shell-upgrade.mjs --browser <Chrome 158>` | exit 0；六阶段 PASS + 1 INFO，362 次夹具请求、无外网；`1.11.5-wispdrop.23` → `1.12.4-wispdrop.5` 预缓存 35 项、旧窗保留、旧缓存清除、离线壳与私有查询回退、带门控回滚不混用资产 |
| 本机实例（`TRUST_PROXY=1`，`PORT=34212`，临时 `RTC_CONFIG={"iceServers":[]}`，`WS_FALLBACK/SIGNALING_SERVER/DEBUG_MODE=false`），原始 socket | 默认 Host：canonical/`og:url`/JSON-LD 均 `http://127.0.0.1:34212/`；`Host: wispdrop.example.com` + `X-Forwarded-Proto: https`：均 `https://wispdrop.example.com/`；`Host: bad host`：200，三者均文件默认 `https://wispdrop.109601.xyz/`；`/index.html` 同样注入；`HEAD /` 200 `text/html; charset=utf-8`；ETag 条件请求 304 空 body；静态资源 200；未知路径 301 → `/` |
| headless Chrome（隔离 profile，`--dump-dom`，`--virtual-time-budget=9000`） | 第 1 轮：系统中文 → `lang="zh-CN"` + 中文标题/描述；`--lang=en-US` → `lang="en"` + 英文。第 2 轮：`--lang=zh-TW` → `lang="zh-TW"` + 繁体标题/描述，canonical 保持实例来源；两轮 Chrome stderr 均无页面 JS 错误 |
| `git diff --check` | 无输出（退出 0） |

复算入口：`git diff 2bdbc30..7044459 -- public server package.json dev/checks docs/architecture.md docs/development.md docs/host-your-own.md`（排除 `b2ed330` 涉及的 `docs/tasks/`）。

## 7. 未验证与残余风险

- **未验证**：真实 Googlebot/Bingbot、Search Console、社交卡片抓取器；真实 HTTPS 反向代理 + TLS 部署下的抓取与 canonical 选择；Chromium 158 之外浏览器；真实已安装 PWA 的升级（以夹具模拟）。
- **部署前提**：canonical 与 sitemap/robots 同源。反向代理必须转发公开 `Host`（TLS 终结时还需 `X-Forwarded-Proto`，并配置 `TRUST_PROXY`），否则三者会一起写成内部 `host:port` 或 `http`；已在 [host-your-own.md](../../host-your-own.md) 说明。Apache `ProxyPass` 默认不保留 Host，属已知部署陷阱。
- **记录层缺口**：无独立 `SPEC`/`PLAN`/`PROGRESS`（见 §0），需求与决策集中在 [TASK.md](TASK.md)。
- **已知取舍**：`og:*`/`twitter:*`/JSON-LD 不随运行时语言变化；`og:image`/`twitter:image` 仍为相对路径；静态标题首帧为英文；描述在 `index.html` 与 `en.json` 各存一份（由测试防漂移）；`/` 不再发送 `Last-Modified`；按来源变化的响应依赖 `max-age=0` + 按主机分键。
- **未决（负责人）**：是否将站点默认语言改为中文；是否把社交图片改为绝对地址；是否需要在来源与预期不符时告警。

## 8. 审查入口建议

1. 先核 [TASK.md](TASK.md) 的 REQ/D-00x 与本报告 §1/§3 是否一致，再核 §5 的行为差异是否都在授权范围内。
2. 重点代码：[server/shell.js](../../../server/shell.js) 的替换范围与回退条件；[server/server.js:62-78](../../../server/server.js#L62-L78) 的路由顺序、缓存头与读失败分支；[public/scripts/localization.js](../../../public/scripts/localization.js) 的静默回退与切换路径；三处世代令牌一致性（`index.html`、`service-worker.js`、测试期望）。
3. 可独立做变异验证：删 canonical、把注入函数改为原样返回、把 `setDocumentMetadata` 换回只写 `lang`、把路由移到 `express.static` 之后——前两项应分别使 §6 的对应用例失败。
4. 复跑 §6 的命令；`loopback-start.test.mjs` 需已装锁定依赖（`ws`）。
5. 本报告不代审查结论；请以实际源码、diff 与命令结果为准，发现问题写入 `REVIEW-00N.md` / `FIXES.md`，不修改本报告历史。
