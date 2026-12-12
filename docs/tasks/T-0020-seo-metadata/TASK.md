# T-0020｜SEO 与多语言页面元数据补充

- 类型/规模：SEO + i18n，**轻量**（局部、可逆、单一事实来源内改动；沿用 T-0015/T-0019 的单文件记录格式，不预建 `SPEC`/`PLAN`/`IMPLEMENTATION` 空壳）。
- 状态：实施与本地自检完成，**未走独立审查与正式验收**；已按负责人指示推送 `origin/master`（实现提交 `f568459`）。未打标签、未发布、未部署。
- 授权：负责人本轮直接给出五条需求（严格视觉约束、动态 `lang`/标题/描述、canonical 与 Open Graph、JSON-LD、核对关于页与 sitemap），并随后指示「每做一步改动都 push」。未授权打标签、发布、部署、改依赖或合并上游。
- 基准：`origin/master` = `2bdbc30`（`docs(T-0019): accept, archive and record the v1.12.7 release`）；实现前工作区干净。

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
| `node --test dev/checks/receive-ui.test.mjs transfer-flow resume-manager resume-timeout opfs-download-worker opfs-download-page stream-writer` | 首次 `76 / 66 pass / 10 fail`，全部为 `TypeError: Localization.getPageTitle is not a function (ui.js:958)`；补测试替身后 `76 pass / 0 fail` |
| `node dev/checks/pwa-shell-upgrade.mjs --static-only` | `PASS: static gate (old 32b14ba… = unversioned, new 1.12.4-wispdrop.4)` |
| `node dev/checks/pwa-shell-upgrade.mjs --browser <Chrome 158>` | exit 0；六阶段 PASS + 1 条 INFO，359 次夹具请求，无外网；`1.11.5-wispdrop.23` 安装 → 等待升级 → `1.12.4-wispdrop.4` 预缓存 35 项、旧窗保留、关闭旧窗后删除旧缓存并重载、离线壳与私有查询回退、带门控回滚不混用资产 |
| 本机 Node 实例（`--localhost-only`，`PORT=34211`，临时 `RTC_CONFIG={"iceServers":[]}`，`WS_FALLBACK/SIGNALING_SERVER/DEBUG_MODE=false`） | `GET /` → 200、66309 字节；`<html lang="en" data-shell-generation="1.12.4-wispdrop.4">`；head 含新描述、canonical、`og:type=website`、`og:url`；JSON-LD 解析为 `WebApplication`（名称/网址/`UtilitiesApplication`/功能/`sameAs`）；7 处 `?g=` 均为 `.4` |
| 隔离临时 profile 的 headless Chrome（`--dump-dom`，`--virtual-time-budget=9000`） | 系统默认中文：`<html lang="zh-CN">`、中文标题与中文描述；`--lang=en-US`：`<html lang="en">`、英文标题与英文描述；Chrome stderr 无页面 JS 错误（仅无关的扩展注册表警告） |
| `git diff --check` | 无输出（退出 0） |

## 未解决问题与风险

- **未验证**：真实 Googlebot/Bingbot、Search Console、社交卡片抓取器；真实部署（HTTPS/反向代理）下的抓取；除 Chromium 158 外的浏览器。本记录只证明「服务端 HTML 正确、运行时一致、回环浏览器行为正确」。
- **待确认（负责人）**：① canonical、`og:url` 与 JSON-LD `url` 按需求写死为 `https://wispdrop.109601.xyz/`，自建实例也会声明该规范地址，可能把自建站点的收录归并到公开实例；是否要保持写死、或改为按请求来源生成，需要负责人决定（本轮按需求原样实现）。② 是否要给其余中文语言包（`zh-HK`、`zh-TW`）补 `document-titles.page-*`；目前它们回退到英文默认值。③ 若希望部署站点默认中文，需要另行把静态 `lang`/标题/描述/JSON-LD 与 `en`/`zh-CN` 文案对调（D-001 的反向选择）。
- **剩余风险**：`og:title`/`og:description`、`twitter:*` 与 JSON-LD 不随运行时语言变化（D-002），分享抓取器始终看到英文默认值；本地化标题依赖语言包加载完成，首帧仍是英文静态标题（与改动前一致）；描述文本在 `index.html` 与 `en.json` 各存一份，由新测试防止漂移；壳世代递增会让已安装客户端下次访问重取壳（已由 PWA 门禁覆盖，但真实老 profile 仅用夹具验证）。
- **提交范围说明**：推送 `f568459` 时本地 `master` 另有前序未推送提交 `b2ed330`（`docs(T-0019): …`，非本任务产出，工作区在我开始前已存在），随同一次 `git push` 进入 `origin/master`。未改动其内容。
- **工作区与可访问性**：实现已推送（`origin/master = f568459`）；本 `TASK.md` 与索引更新随其后一次 `docs(T-0020)` 提交推送。跨分支/worktree 以远端提交为准。
