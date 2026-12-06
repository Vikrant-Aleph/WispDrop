# T-0006 / REVIEW-001：构建网页原作者个人链接清理（第 1 轮）

- 任务：T-0006｜审查轮次：第 1 轮｜日期：2026-12-06（Asia/Shanghai）｜审查者：独立审查 Agent。只读审查业务源码；本轮只新增本报告，未修改业务源码、`TASK`、历史实施/审查记录或共享索引。
- 审查对象：`D:\project\WispDrop` / `master`；HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7`（领先 `origin/master` 7 个提交），无暂存；候选为 HEAD 加 7 个未提交路径（5 个已跟踪修改、2 个未跟踪新增）。
- 有效依据：T-0006 为轻量任务，无独立 `SPEC`/`PLAN`/`IMPLEMENTATION`/`PROGRESS`；[TASK](TASK.md) 的「授权依据」「需求与验收」「实际修改及影响」「验证结果」是本轮需求、范围与实施记录。该规模符合[任务协议](../PROTOCOL.md#L7)的轻量记录约定，不把缺少独立实施报告判为缺口，也不把编号更大的记录当作依据。T-0003 的历史 `SPEC`/`REVIEW`/`REPORT`/测试未改。
- 授权边界：TASK 记录用户 2026-12-06（Asia/Shanghai）的明确要求；审查者未独立核验会话原文，也未联网核验远程仓库。未获提交、推送、合并、发布、部署或真实生产环境授权。
- 结论：**有条件通过**。当前候选在静态页面、当前客户端运行时与回环入口满足 TASK 的 REQ/AC，无 P0/P1；发布/验收前需处理 R-001、R-002 与用户入口确认，并修正索引生命周期状态（R-003）。本结论不是正式验收、合并或发布授权。

## 1. 候选与证据建立

### 1.1 恢复顺序与有效版本

按 [AGENTS.md](../../../AGENTS.md) → [任务索引](../INDEX.md) → [TASK](TASK.md) → [PROTOCOL](../PROTOCOL.md) → [开发与验证](../../development.md) 读取，并对照真实 Git 状态、diff 与运行结果。T-0006 是唯一候选任务；未发现以未批准新版或失效实施报告作为依据的情况。`TASK` 第 11 行明确记述本次范围局部取代 T-0003 `REQ-002` 的“保留原仓库链接”和 X 分享默认值，且不改写 T-0003 历史记录；实际 Git 状态与该记述一致。

`TASK` 已记录用户授权、`REQ-001`～`REQ-003`、`AC-001`～`AC-003`、逐文件修改、验证与剩余风险。T-0006 没有单独 `SPEC`/`PLAN`，也没有 `IMPLEMENTATION`；按轻量任务约定，`TASK` 本身承担目标、修改、范围、验证和未决项记录。因此本轮不以“缺少 IMPLEMENTATION”判为实施记录缺口，但该记录不是独立实施报告，其完成声明仍按真实 diff 和本轮复跑逐项核对。

### 1.2 基准、候选与差异标识

| 项目 | 实测 |
| --- | --- |
| 分支 / HEAD | `master` / `172f18dae66921d2c7f04580fba3ae79c24034c7`；领先 `origin/master` 7 个提交 |
| 基准 | 同上 HEAD（父提交为 `da917fc`，T-0005 本地集成） |
| worktree | 唯一 `D:\project\WispDrop`；无其他 worktree |
| 暂存区 | 空 |
| 已跟踪未暂存修改 | 5 个文件；`git diff --numstat` 为 `docs/host-your-own.md` 4+/18−、`docs/tasks/INDEX.md` 4+/3−、`public/index.html` 3+/24−、`public/scripts/ui.js` 0+/13−、`server/index.js` 0+/20−；无二进制、无空白错误 |
| 未跟踪候选文件 | [TASK.md](TASK.md)、[tests/about-links.test.mjs](tests/about-links.test.mjs)；本报告写入后新增 `REVIEW-001.md`，不纳入下列候选指纹 |
| 当前候选指纹 | 见下方；审查期间未发现源码变化 |

候选文件 SHA-256（审查时点，均为工作区原始字节）：

```text
826a14d9403e9549f965fdb3137fb8beea9842ea5d04247e8b74ebf3a2022649  docs/host-your-own.md
df87d61a4cadb0ccfa4fea192c6f2f47c3bf0668fdf61edeb58b060c1957f3de  docs/tasks/INDEX.md
86ef80631303740f488bfda271b73e583d2e369cb6037ddede9625f8121a5038  docs/tasks/T-0006-about-links/TASK.md
65851a440162b0e0fd38ecfea72b3db016770f119f66612fd32d41520e290fa6  docs/tasks/T-0006-about-links/tests/about-links.test.mjs
ae0d2b3d8a092cbd684de508fa416f9c965da777490b901b3669f9f5f910a707  public/index.html
642b2c018bf70b343d4f1621c1c2633f84b7903374c7b6e8fdc49f35f1ed0e2b  public/scripts/ui.js
cbffd522006c2b3bab9d38d7a6c1cb813e758ffa228ec88b6e44ac0a827d40c2  server/index.js
```

重算方式：对上述 7 个路径按字典序排序，以“每条 `<文件 SHA-256>  <相对路径>` 以 LF 连接”的 UTF-8 字节再取 SHA-256；完整候选指纹为 `46a1a120341ccf677706c4eec46ebd8381bd757dc02d8f802777b7e9c4cc8195`。排除两份记录文件（`INDEX.md`、`TASK.md`）后的代码/文档/测试指纹为 `c5341355390309dc56d64b59d1baf219feca6f62628cd3ecba4c0b4e6b48fb1a`。本报告不纳入候选指纹。

### 1.3 实施记录与真实差异的一致性

`TASK` 的「实际修改及影响」逐项与真实 diff 相符：

- [index.html](../../../public/index.html#L19) 保留 `meta name="author"`；[og:author](../../../public/index.html#L22) 改为指定仓库；`twitter:author` 删除；
- [关于区](../../../public/index.html#L749-L768) 只保留 GitHub 与 FAQ 两个外部链接；donation、X/Twitter、Mastodon、Bluesky 四个 `<a>` 删除，custom/privacy 两个隐藏按钮保留；
- [ui.js](../../../public/scripts/ui.js#L2634-L2671) 删除四个按钮的 DOM 引用、X 分享 URL 与旧配置应用，保留 custom/privacy；
- [server/index.js](../../../server/index.js#L86-L97) 的 `/config` 按钮对象只保留 `custom_button`、`privacypolicy_button`；
- [host-your-own.md](../../../docs/host-your-own.md#L464-L483) 同步删除四个环境变量说明，保留 custom/privacy 并修正默认按钮描述；
- 专项测试 [about-links.test.mjs](tests/about-links.test.mjs) 存在并与 TASK 描述的 4 项一致。

未发现报告把计划预期写成已完成、遗漏实际改动或把旧提交验证当作当前候选证据。TASK 第 33 行声称的回环结果也在本轮独立复现（见 §2.2、§5）。TASK 明确保留的未改项（翻译键、SVG 符号库、[README](../../../README.md)、[THIRD-PARTY-NOTICES](../../../THIRD-PARTY-NOTICES.md)、Git 远程）与实际 diff 一致。

## 2. 需求与功能审查

### 2.1 验收矩阵

| 需求 / 验收标准 | 本轮结论 | 证据 |
| --- | --- | --- |
| `REQ-001`：关于页及元数据 GitHub 链接改为指定仓库 | **通过** | [og:author](../../../public/index.html#L22)、[GitHub 按钮](../../../public/index.html#L749)、[FAQ 链接](../../../public/index.html#L764) 均为 `https://github.com/Vikrant-Aleph/WispDrop`；静态 grep 未发现旧作者 GitHub 链接 |
| `REQ-002`：移除原作者其他个人/社交/捐赠链接及按钮 | **当前静态/新客户端通过；旧缓存客户端受 R-001/R-002 影响** | 关于区仅 2 个 `http(s)` 链接；旧按钮 DOM 引用、X 分享 URL、旧 `/config` 字段均已移除；回环 DOM 无 donation/X/Mastodon/Bluesky；未在真实旧 PWA 升级场景验证 |
| `REQ-003`：保留 GPL-3.0 署名、版权注释、根许可证与上游文档溯源 | **通过** | [中英署名段落](../../../public/index.html#L744-L745)、`meta name="author"`、Font Awesome 版权注释（如 [index.html:816](../../../public/index.html#L816)）保留；[LICENSE](../../../LICENSE) 与 [faq.md](../../faq.md) 无改动 |
| `AC-001`：静态页面与运行时 DOM 仅保留用户仓库和 FAQ 链接 | **通过** | 关于区 `href` 计数为 2；运行时 DOM 同；custom/privacy 仍 `hidden` |
| `AC-002`：`npm run check`、`npm run test:check`、专项测试通过；回环可见 GitHub/FAQ，四个旧按钮不存在 | **通过** | 见 §5 实跑记录；headless Chrome 1280×900 截图与 DOM 均只显示 GitHub、FAQ 两个图标 |
| `AC-003`：署名、`meta name="author"`、Font Awesome 注释、`LICENSE`、`docs/faq.md` 保留 | **通过** | 同上；[LICENSE](../../../LICENSE) 与 [faq.md](../../faq.md) 的 `git status` 无修改；专项测试静态断言通过 |

### 2.2 功能、边界与运行路径

- **静态页**：`public/index.html` 的关于区只含用户仓库与 `blob/master/docs/faq.md` 两个外部 `href`；placeholder `<a href="#">` 关闭按钮不属于外部链接。未发现 `schlagmichdoch`、`buymeacoffee`、`x.com/intent`、`mastodon.social`、`bsky.app` 等旧目标残留在 `public/` 与 `server/` 的运行代码中。
- **服务端 `/config`**：在回环端口 31876 以临时 `{"iceServers":[]}`、`WS_FALLBACK=false`、`SIGNALING_SERVER=false` 启动，实际 `GET /config` 返回 `{"signalingServer":false,"buttons":{"custom_button":{},"privacypolicy_button":{}}}`。字段确实只剩两个。
- **配置兼容**：在端口 31877 另起隔离服务，设置 `CUSTOM_BUTTON_ACTIVE/LINK/TITLE`、`PRIVACYPOLICY_BUTTON_ACTIVE` 以及已删除的 `DONATION_BUTTON_ACTIVE`、`TWITTER_BUTTON_ACTIVE`、`MASTODON_BUTTON_ACTIVE`、`BLUESKY_BUTTON_ACTIVE`。`/config` 返回的 custom 三个值正常；removed 按钮字段为**不存在**，旧环境变量被忽略。
- **运行时 DOM**：headless Chrome `158.0.8127.108`、临时 profile、`http://127.0.0.1:31876/#about`。DOM 中关于区只有 GitHub 与 FAQ 两个外部链接；四个旧按钮均不存在；custom/privacy 仍隐藏。截图 1280×900 目视确认为两个图标（GitHub、帮助）；GitHub 的悬停标题为 `PairDrop 在 GitHub 上开源`，FAQ 为 `常见问题`。服务器测试后已停止，端口关闭。
- **仍保留的 custom/privacy 行为**：专项测试第 4 项用实际 `AboutUI` 验证 custom 的 link/title/显示和 privacy 的隐藏逻辑；本轮另复跑通过。静态 HTML 中两者无 `href` 且 `hidden`，与服务器空配置的默认行为一致。
- **升级/兼容**：旧缓存客户端问题见 R-001；Service Worker 缓存导致旧链接继续显示见 R-002。这两项不影响新访客或无缓存客户端。

### 2.3 配置与旧数据

- 已配置四个已删除环境变量的部署将不再渲染这些按钮；TASK 第 23 行已说明这一影响。这是用户“去掉按钮”的直接结果，未发现会导致启动失败或数据迁移的路径。
- 新 `/config` 仅移除字段，未改变 `signalingServer`、WebSocket 配置或其他运行时协议；`dev/checks/loopback-start.test.mjs` 通过。
- 旧的 `about.buy-me-a-coffee_title`、`about.tweet_title`、`about.mastodon_title`、`about.bluesky_title` 翻译键和对应 SVG 符号仍留在文件中，但已无 DOM 引用；属于不可达内容，不构成功能缺陷（见 §6 观察项）。

## 3. 架构与维护性审查

- **职责边界**：`AboutUI` 只持有 About 按钮的 DOM 引用并应用 `/config` 的 `buttons`；服务端只组装环境变量。本次删除保持该边界，没有把配置逻辑复制到页面或引入新状态所有者。
- **重复规则**：未新增重复业务规则；四个按钮的可见性/链接/标题规则已从 UI、服务端和文档三处同步移除，没有留下仍在生效的半套规则。
- **抽象与依赖**：没有为简单删除引入新抽象或依赖；`_evaluateBtnConfig` 的既有用法未扩大。改动范围与目标匹配，符合 KISS/YAGNI。
- **不可达遗留**：四个翻译键与 `#donation`、`#x-twitter`、`#mastodon`、`#bluesky` SVG 符号仍在文件中。它们不渲染、不影响维护边界；TASK 明确“不改翻译键、SVG 符号库”，故不作为缺陷，只作为可选清理。
- **文档一致性**：`docs/host-your-own.md` 的按钮配置说明与实际 `/config` 字段一致；[README](../../../README.md)、[THIRD-PARTY-NOTICES](../../../THIRD-PARTY-NOTICES.md)、许可证与上游溯源未改，符合 TASK 声明的范围。[faq.md](../../faq.md) 仍含上游个人/捐赠链接，但其不属于“public/ 页面及其运行时配置”的已声明范围；是否需要同步清理属于范围待确认（§7），不是已证实的实现缺陷。

## 4. 正确性、安全与稳定性审查

- **输入/数据访问**：本次改动不接收新用户输入，不新增认证、授权、存储或数据库路径；关于页两个链接是硬编码常量，FAQ 目标存在性依赖远程仓库（§7）。
- **外部链接安全**：两个新链接保留 `target="_blank"` 与 `rel="noreferrer"`；没有新增 `javascript:` 或可注入来源。删除四个环境变量驱动的外部按钮还缩小了可配置外链面。
- **凭据与日志**：未改变日志、凭据、隐私或生产数据路径；回环测试使用临时 RTC JSON，未写工作区或外部服务。
- **并发/生命周期**：未改变 WebSocket、WebRTC、下载、缓存清理或超时逻辑。Service Worker 缓存生命周期问题是既有机制的发布路径风险，见 R-002。
- **错误传播**：当前客户端在空配置下不抛错；旧客户端混合版本下存在未处理 Promise 拒绝，见 R-001。该问题有直接代码与 VM 证据，不是推测。
- **生产边界**：本次只启动本地回环服务、使用临时 profile，未访问真实凭据、生产服务或外部社交链接。

## 5. 测试与工程审查

### 5.1 实跑记录

环境：Windows、Node `24.18.0`、npm `11.16.0`、Chrome `158.0.8127.108`；`node_modules` 已存在（上次安装时间 2026-12-05）。所有服务仅绑定 `127.0.0.1`。

| 验证 | 命令 / 入口 | 实际结果 |
| --- | --- | --- |
| 专项测试 | `node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs` | 退出 0；4/4 通过 |
| 静态门禁 | `npm run check` | 退出 0；`Checked 29 JS files, 56 JSON files and 177 asset references; 0 problem(s).` |
| 无依赖检查器测试 | `npm run test:check` | 退出 0；24/24 通过 |
| 启动/配置回归 | `node --test dev/checks/loopback-start.test.mjs` | 退出 0；1/1 通过（HTTP `/config`、WS 心跳） |
| 历史专项对照 | `node --test docs/tasks/T-0003-wispdrop-brand/tests/brand-review.test.mjs` | 退出 1；6 项中 2 通过、3 失败、1 跳过。失败含旧上游链接断言、旧 X 分享 URL 与旧按钮配置夹具，符合 TASK 第 39 行“被本次需求取代”；该文件不是任何门禁，未计为本次缺陷 |
| 空白/行尾 | `git diff --check` | 退出 0，无输出 |
| 实际 `/config` | 端口 31876 回环服务 | 200；`{"signalingServer":false,"buttons":{"custom_button":{},"privacypolicy_button":{}}}` |
| custom/removed env | 端口 31877 隔离服务 | custom 的 active/link/title 正常；removed 四字段不存在 |
| 浏览器关于页 | headless Chrome 临时 profile `/#about` | DOM 仅 GitHub、FAQ 两个外部链接；截图两个图标；无旧按钮 |
| 旧客户端兼容探针 | `vm` 载入 `git show HEAD:public/scripts/ui.js` + 实际新配置 | **失败**：`TypeError: Cannot convert undefined or null to object`；custom link 未应用（R-001） |

### 5.2 测试质量评估

- 专项测试不是只读文本的“空断言”：它核对关于区 `href` 计数与目标、页面元数据、`ui.js`/服务端字段、custom/privacy 的运行时应用与空配置早退；能在真实回退时失败。
- 它仍未覆盖：真实 `/config` HTTP 响应、旧缓存客户端的混合版本、真实 PWA 升级、远程仓库/FAQ 路径。本轮已用实际回环服务补充真实 `/config` 验证；旧缓存客户端只做了 VM 代码级复现，真实 PWA 升级与远程路径仍受授权和环境限制。
- 现有 `test:check`、`check` 与启动测试没有被删除或削弱；本次只新增一个独立测试文件，未改旧断言。T-0003 的 `brand-review.test.mjs` 经对照复跑为 2 通过 / 3 失败 / 1 跳过：失败包含旧上游链接断言与依赖已删除 X 分享/旧按钮的夹具，符合 TASK 第 39 行对其被本次需求取代的说明；它是历史证据、本来就不是门禁，未将其失败混入本次缺陷，也未修改该文件。另有一项失败是该历史夹具与当前 UI 的漂移，不影响当前候选的门禁与验收结论。
- 专项测试未注册进 npm 脚本、CI 或检查器（[test 第 6 行](tests/about-links.test.mjs#L6)），所以 `npm run check`/`test:check` 不会因未来回退而失败。这是可选工程改进 R-004，不影响本轮通过。

## 6. 发现清单

无 P0/P1。P2 两项、P3 两项。

| ID | 级别 | 标题 | 状态 |
| --- | --- | --- | --- |
| R-001 | P2 | 移除 `/config` 字段未保留过渡兼容，旧缓存客户端抛出 `TypeError` | `OPEN`（需修复或负责人接受） |
| R-002 | P2 | Service Worker 缓存版本未变，已安装客户端仍展示旧上游链接 | `OPEN`（发布前需负责人/用户决策） |
| R-003 | P3 | 索引将尚待用户入口确认的 T-0006 标为 `DONE` | `OPEN`（索引维护者修正） |
| R-004 | P3 | 专项测试未接入门禁，未来回退不会由 CI 发现 | `OPEN`（可选） |

### R-001（P2）移除 `/config` 字段未保留过渡兼容，旧缓存客户端抛出 `TypeError`

- **位置**：[server/index.js:86–97](../../../server/index.js#L86-L97)、[server.js:53–58](../../../server/server.js#L53-L58)、[ui.js:2642–2649](../../../public/scripts/ui.js#L2642-L2649)、[service-worker.js:175–217](../../../public/service-worker.js#L175-L217)。
- **触发条件**：已安装 PWA 或受控客户端仍加载改动前的 `ui.js`（缓存优先），在新服务端上请求 `/config`；旧 `_onConfig` 依次读取 `btnConfig.donation_button` 等已删除字段。旧代码见 `git show HEAD:public/scripts/ui.js` 第 2651–2657 行。
- **实际结果**：用 Node `vm` 载入真实 HEAD `ui.js`、真实当前 `/config` JSON（`{custom_button:{},privacypolicy_button:{}}`）后，`_onConfig` 拒绝为 `TypeError: Cannot convert undefined or null to object`；`custom-btn` 的配置未应用。新 `ui.js` 对同一配置正常解析。未在真实旧 PWA profile 中复现，但代码路径直接指向该结果。
- **预期行为**：服务端字段变更后的过渡期，旧客户端至少不应产生未处理异常；剩余 custom/privacy 配置应继续生效。或由有权部署明确接受旧客户端混合版本错误。
- **影响范围**：已缓存旧客户端的 About 定制按钮失效并产生未处理 Promise 拒绝；旧 HTML 同时会继续显示旧上游按钮（见 R-002）。新访客、当前客户端不受影响。
- **根因线索**：配置 schema 直接删字段，而 `_evaluateBtnConfig` 假定 `config` 总是对象；缓存优先的 Service Worker 使旧 JS 长期存在，形成“旧 JS + 新配置”混合版本。
- **最小修复建议**：在一个过渡版本里让服务端对四个旧字段返回空对象 `{}`（这样旧客户端的 `Object.keys({}).length === 0` 会早退，而新页面不会渲染按钮）；下一个缓存版本后再删除。长期可在 `_evaluateBtnConfig` 加 `if (!config) return;` 防御。只改客户端不能保护已缓存的旧 JS。若采用过渡空字段，需同步把专项测试从“源码不得出现字段名”改为“空字段不渲染/旧客户端早退”的行为断言；若选择不修，须由有权人书面接受混合版本错误与定制按钮失效。
- **复验方法**：重跑上述 VM 探针（HEAD `ui.js` + 新配置）应不再 reject；`npm run test:check`、`npm run check`、`git diff --check`；若可得真实旧 profile，刷新后确认 console 无 `TypeError` 且 custom/privacy 能应用。

### R-002（P2）Service Worker 缓存版本未变，已安装客户端仍展示旧上游链接

- **位置**：[service-worker.js:3](../../../public/service-worker.js#L3)、[service-worker.js:175–217](../../../public/service-worker.js#L175-L217)、[service-worker.js:222–240](../../../public/service-worker.js#L222-L240)；TASK 第 41 行。
- **触发条件**：将含本次静态文件变更的版本部署给已安装/受控客户端，其 Service Worker 缓存仍为 `v1.11.3-wispdrop.7`；SW 对同源 GET 缓存命中即返回，`cacheVersion` 与 `service-worker.js` 内容均未变，浏览器不会安装新 SW。
- **实际/推导结果**：`index.html`、`ui.js` 等命中旧缓存，关于页继续显示原作者链接和旧按钮；`/config` 是网络请求，因此旧客户端还会进入 R-001 的混合版本路径。TASK 已记录“既有缓存不会自动刷新”，并注明需另行授权变更缓存版本；本轮未在真实 PWA profile 中复现。
- **预期行为**：部署后新页面的关于区不再出现原作者个人链接；若服务尚未上线或明确接受旧客户端继续使用旧页面，则应在 T-0006 记录中写明该接受的适用条件，而不能仅沿用 T-0003 针对“旧品牌”的接受。
- **影响范围**：已安装 PWA 与长期回访用户不满足 `REQ-002`；新访客或无缓存用户不受影响。与 R-001 叠加时，旧客户端体验更差。
- **根因线索**：Service Worker 采用缓存优先策略，版本号未递增；T-0003/R-001 的接受理由是“服务尚未上线”，T-0006 的 TASK 也写明版本变更需另行授权，说明尚未完成本次发布决策。
- **最小修复建议**：在获授权后递增 `cacheVersion`，并验证旧缓存清理与升级；或由有权人书面接受“旧客户端继续显示旧链接直到下一次版本升级”。审查者不代改 SW，也不把既有品牌风险接受自动扩大为本次链接变更的接受。
- **复验方法**：用旧缓存 profile 加载候选并确认缓存标题更新、旧缓存清理；或在 SW 模拟中确认新版本安装；部署后检查旧客户端关于区 DOM 不再含旧链接。

### R-003（P3）索引将尚待用户入口确认的 T-0006 标为 `DONE`

- **位置**：[INDEX.md:23](../INDEX.md#L23) 与 [TASK.md:3](TASK.md#L3)。
- **触发条件**：阅读任务索引或据此判断验收状态。
- **实际结果**：TASK 写“实施与自检完成，用户入口确认待办”；INDEX 却写“DONE（实施与静态/回环浏览器自检通过；用户入口视觉确认待办）”。当前无 `REPORT`/正式验收记录，也无用户确认。按 [PROTOCOL](../PROTOCOL.md#L37)，`DONE` 需要正式记录与索引收尾，`ACCEPTED` 需要必要的人工确认。
- **预期行为**：在用户确认和正式验收前使用 `IN_REVIEW`（待用户确认）等真实状态，确认后再转 `ACCEPTED`/`DONE`；不能只把待办写在括号里却使用完成态。
- **影响范围**：治理/验收状态不准确，可能让负责人误判任务已完成；无运行时影响。
- **根因线索**：轻量任务把“实施与自检完成”直接映射成索引 `DONE`，忽略了 TASK 自己记录的待确认项。
- **最小修复建议**：索引维护者在本轮审查后把 T-0006 状态改为 `IN_REVIEW`（待用户入口确认）并在 TASK 同步；待用户确认、完成验收记录后再 `DONE`。审查者不改共享索引。
- **复验方法**：核对 INDEX/TASK 状态一致，且状态变化有对应确认/验收记录，不是仅改标签。

### R-004（P3）专项测试未接入门禁，未来回退不会由 CI 发现

- **位置**：[about-links.test.mjs:6](tests/about-links.test.mjs#L6)、[package.json](../../../package.json) 的 `check`/`test:check` 脚本；TASK 第 21 行。
- **触发条件**：未来有人把旧作者链接、旧按钮或旧 `/config` 字段改回 `public/`、`ui.js` 或 `server/index.js`。
- **实际结果**：专项测试独立运行 4/4 通过，但未注册进 npm 脚本、CI 或 `check-project.mjs`；`npm run check` 只做通用静态检查，不会因这些回归失败。
- **预期行为**：如果“关于区只保留用户 GitHub 与 FAQ”是长期需求，应把关键断言接入 `test:check` 或独立检查器；若仅作为一次性任务证据，应在 TASK 中明确其不提供回归保护。
- **影响范围**：未来回退不会被当前门禁发现；不影响本候选正确性。
- **根因线索**：任务测试放在 `docs/tasks/` 下，项目门禁只加载 `dev/checks/`。
- **最小修复建议**：将静态部分移入 `dev/checks/` 并注册到 `test:check`，或增加一个小型检查器；工作量小、收益明确，但不作为本轮验收硬门禁。
- **复验方法**：向 `public/index.html` 注入旧链接后，相关门禁应失败。

### 非阻断观察（不判缺陷）

- **GitHub 按钮悬停文案**：52 个语言包中有 49 个的 `about.github_title` 仍含 `PairDrop`（例如 [en.json:121](../../../public/lang/en.json#L121) 及 zh-CN 的“PairDrop 在 GitHub 上开源”），本轮 DOM 已确认。T-0003 曾把 49 条 `about.github_title` 作为“上游链接标题”保留；本次 GitHub 链接已换成用户仓库，原“上游链接”理由不再适用。TASK 已把“视觉文案复核定”列为待用户确认，故本轮按待确认处理，不判缺陷；若用户要求按钮文案也指向 WispDrop，需另改语言包并重跑。
- **翻译键与 SVG 符号**：四个旧按钮的翻译键和 `#donation`、`#x-twitter`、`#mastodon`、`#bluesky` 符号仍在文件中（如 [index.html:811–814](../../../public/index.html#L811-L814)），但已无 DOM 引用。TASK 明确说本次不改，故仅作可选清理，不影响行为。

## 7. 未验证事项与待确认

| 事项 | 状态 / 原因 |
| --- | --- |
| 用户指定的 `https://github.com/Vikrant-Aleph/WispDrop` 是否存在、默认分支是否为 `master`、是否有 `docs/faq.md` | **待确认**。TASK 第 37 行已记录未联网核验，本机 `origin` 仍为 `.../Vikrant-Aleph/PairDrop.git`。若仓库名或分支/路径不同，GitHub 与 FAQ 链接会 404；这是用户可见的外部依赖，需用户/负责人确认。未做外网请求，避免扩大授权。 |
| 用户入口视觉确认 | **待用户确认**。本轮已独立以 Chrome 158 回环渲染并目视确认两个图标；但 TASK 把“用户入口确认”列为待办，审查者不能代替用户作正式确认。 |
| GitHub 按钮 tooltip（49/52 语言包仍为 PairDrop） | **待用户决定**。见 §6 观察；若只要求链接，可接受；若要求按钮文案也改，需新改动与复验。 |
| `docs/faq.md` 中仍存在上游 GitHub、Buy Me A Coffee、讨论区等原作者个人链接（[faq.md:55](../../faq.md#L55)、[:169](../../faq.md#L169)、[:184](../../faq.md#L184)、[:208](../../faq.md#L208)、[:267–272](../../faq.md#L267-L272)） | **范围待确认**。TASK 把范围限定为 `public/` 页面及运行时配置，未明确把 FAQ 文档列入；但 FAQ 按钮会打开该文档，文档内仍有捐赠/上游链接。若用户目标是“从关于页可达的个人链接都清理”，需要另列范围；本轮不将其判为已证实缺陷。 |
| 真实已安装 PWA 升级 / 旧缓存 profile | **未验证**。R-001/R-002 由代码路径与 VM/静态推导，未在真实旧 profile 复现；无发布/生产环境授权。 |
| 其他浏览器、真实外链点击、远程社交抓取 | **未验证**。本轮仅 Chrome 158 回环；未点击外链，未触达远程仓库或社交服务。 |
| 浏览器 console 日志 | **未采集**。本轮用 `--dump-dom` 与截图；当前客户端 DOM 正常，但未单独记录 console 是否有非致命警告。 |
| Docker、托管 CI、发布产物、TLS/反向代理 | **未验证/不适用**。本改动不触及容器、CI 工作流或依赖；未运行这些环境。 |

## 8. 结论、条件与复审范围

**结论：有条件通过。**

理由：本轮在真实候选上独立复跑了专项测试 4/4、`npm run check`、`npm run test:check` 24/24、启动/配置回归 1/1、`git diff --check`，并实际启动回环服务核对 `/config`、custom/removed 环境变量和 Chrome 关于页；`REQ-001`/`REQ-003`、`AC-001`/`AC-002`/`AC-003` 均可核实满足，未发现 P0/P1、功能数据破坏、安全回归或旧断言被删除。T-0006 的代码改动与 TASK 记录一致，未发现伪造实施报告。两项 P2 属于升级/发布路径而非当前静态验收失败：R-001 是旧缓存客户端加载新配置时的具体异常，R-002 是 Service Worker 缓存导致旧链接继续展示；两者都应在部署或正式验收前由有权人决定“修复”还是“书面接受”。此外，用户入口视觉确认仍待办，索引状态提前标为 `DONE`。

**尚需满足的条件：**

1. **用户/负责人确认入口**：对回环关于页的两个图标（GitHub、FAQ）和悬停文案范围作正式确认；若要求 tooltip 也改为 WispDrop，则另列改动并复验。
2. **R-002 的发布决策**：在部署或验收前，由有权人决定递增 `cacheVersion`/验证旧客户端升级，或书面接受“已安装客户端在下次版本前继续显示旧链接”；不得把 T-0003 针对旧品牌的接受自动当作本次链接变更的接受。
3. **R-001 的兼容处置**：主开发至少在过渡版本保留四个旧 `/config` 空字段，或由负责人明确接受旧客户端混合版本异常与定制按钮失效；如改源码，需重跑专项测试与 Fingerprint。
4. **R-003 的记录收尾**：索引维护者把 T-0006 从 `DONE` 改为真实状态（如 `IN_REVIEW`，待用户确认），待用户确认与验收记录后再归档；审查者不改共享索引。

P3 的 R-004 为可选工程改进，不阻断验收；§7 的远程仓库/FAQ 路径与 FAQ 内容属于待确认事项，须由用户或负责人决定是否补充范围。允许接受的剩余风险应由有权人**在 T-0006 记录中**确认，不能以审查通过替代。

**复审范围：**

- 若只处理记录/状态（R-003、用户确认）：复核 INDEX/TASK 状态与用户确认记录即可，无需重跑源码门禁；确认后仍需检查 `REQ-002` 的旧客户端边界是否已按 R-002 处置。
- 若修改源码（R-001 服务端/客户端、R-002 缓存版本、tooltip/FAQ）：重跑 `node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs`、`npm run check`、`npm run test:check`、`git diff --check`，重算候选指纹；新增/修改测试按 R-004 方向接入门禁更好。
- 若修复 R-001：额外重跑本报告的旧 HEAD `ui.js` + 新配置 VM 探针，确认无拒绝且 custom/privacy 仍生效；若可得真实旧 profile，确认浏览器无 console `TypeError`。
- 若递增 `cacheVersion`：额外验证旧缓存清理/新 SW 安装，以及旧 profile 刷新后的关于页 DOM；这是部署前证据，不能用新 profile 通过代替。
- 若调整文案或 FAQ：用 headless Chrome 重新核对关于区两个链接、图标数量与无旧按钮，并检查对应语言包/文档没有新引入旧作者链接。

**修复优先级：** R-002（发布前决策）＝ R-001（过渡兼容）＞ R-003（记录状态）＞ R-004（可选门禁）。R-001 与 R-002 均不是 P0/P1，但不处理就不能宣称“部署后所有客户端均不再显示原作者链接”；R-002 的决定依赖负责人/用户授权，审查者不代做。

本审查只评估当前未提交候选，不代表正式验收、代码合并、发布或需求变更；候选仍为 `NOT_MERGED` / `NOT_RELEASED`。审查者未修改业务源码、`TASK`、历史实施/审查记录或共享索引。