# REVIEW-001 — T-0017 UI/性能/README 优化

- **任务 ID**：T-0017
- **审查轮次**：1
- **审查日期**：2026-12-10（Asia/Singapore）
- **审查者**：独立审查 Agent（只读审查）
- **审查依据**：`TASK.md`、`PROGRESS.md`、`IMPLEMENTATION-001.md`、`AGENTS.md`、`docs/tasks/PROTOCOL.md`、真实代码与 Git 工作区
- **批准态 SPEC/PLAN**：**缺失**（任务目录仅有 `TASK.md`、`PROGRESS.md`、`IMPLEMENTATION-001.md`）。标准任务应有批准态 `SPEC-001.md`/`PLAN-001.md`（`docs/tasks/PROTOCOL.md:8`），见 R-007；本审查只能以 `TASK.md` 的目标/范围/验收标准作为可核实的需求基线。
- **所审查的实施版本**：`IMPLEMENTATION-001.md`。该报告自称候选为 `HEAD`（报告第 5–6 行）、`TASK.md:12` 也写"当前候选：`HEAD`"，但全部改动均未提交，见 R-003。
- **基准提交**：`16de2ece8fc74651107c9d0a43e2a30413cdaf29`（`master...origin/master`，无本地领先提交）
- **实际候选**：基准提交 + `D:\project\WispDrop` 工作区未提交改动（8 个已修改文件 + 3 个未跟踪任务文档）。`server/https-dev.js` 与 `server/certs/*` 为未跟踪、未被任何任务记录列出的工作区制品，**不纳入本候选**（R-010）。

> 本审查只读：未修改任何业务源码、未改写 `IMPLEMENTATION-001.md`/`PROGRESS.md`/`TASK.md`、未提交、未推送、未合并、未运行 Docker/浏览器/CDP/CI。新增文件仅本报告；核对用的临时脚本写在系统 TEMP 并已删除。外部访问仅一次 Docker Hub 公共元数据 API（见 R-005）和一次 MDN 文档检索（用于确认 passive 语义），未访问任何生产服务。

## 1. 候选范围与差异标识

`git status --short --branch --untracked-files=all`（候选当时）：

```text
## master...origin/master
 M CONTRIBUTING.md
 M README.en.md
 M README.md
 M docs/tasks/INDEX.md
 M public/index.html
 M public/scripts/ui.js
 M public/styles/styles-deferred.css
 M public/styles/styles-main.css
?? docs/tasks/T-0017-ui-perf-readme-improvements/IMPLEMENTATION-001.md
?? docs/tasks/T-0017-ui-perf-readme-improvements/PROGRESS.md
?? docs/tasks/T-0017-ui-perf-readme-improvements/TASK.md
?? server/certs/cert.pem
?? server/certs/key.pem
?? server/https-dev.js
```

内容哈希（`git hash-object <file>`，按工作区内容计算、可重算）：

| 文件 | blob 哈希 | 差异 |
| --- | --- | --- |
| `CONTRIBUTING.md` | `554cb1a6305eef157c09f189e1bde69f8cb70963` | +36 / −15 |
| `README.en.md` | `5b348f0bfae7dbb9563927d81acd326c15669057` | +30 / −2 |
| `README.md` | `c2c9bee3ebe30a3a5e1905742334985e609c5fcf` | +46 / −2 |
| `docs/tasks/INDEX.md` | `ccf8059884111bbf58a4112865f57d8a5bab8c08` | +5 / −3 |
| `public/index.html` | `a4b43722783c758bb067f594270d2f09aded0efc` | +1 / −0 |
| `public/scripts/ui.js` | `6045765736ca28c187c757172829e178d4c754c0` | +6 / −6 |
| `public/styles/styles-deferred.css` | `0993c5bdd1a8e86c6e91b32387d8996a3ee96f0a` | +8 / −0 |
| `public/styles/styles-main.css` | `d4ee47c7ccf88e90085446ce82b9abd67be0a975` | +22 / −22 |
| `TASK.md`（未跟踪） | `008cb36225956e87bc2104f6978082bd8f556e35` | 新文件 |
| `PROGRESS.md`（未跟踪） | `ce08eeb4ac7e7c127a9865ec142e201489abdf92` | 新文件 |
| `IMPLEMENTATION-001.md`（未跟踪） | `2dc5f2678a1e77731cae6a566358c63b9a2812e4` | 新文件 |

`git diff --check`：exit 0（无空白错误）。

实施报告遗漏：未记录 `docs/tasks/INDEX.md` 的修改（报告"任务文档"节只列 `TASK.md`/`PROGRESS.md`），也未按 `PROTOCOL.md:45` 记录工作区路径与差异标识（R-003）。

## 2. 实际验证记录

环境：Windows，Node `v24.18.0`，npm `11.16.0`；`node_modules` 已存在（未重跑 `npm ci`）。

| 命令 | 退出码 | 实际结果 | 评价 |
| --- | --- | --- | --- |
| `npm run check` | 0 | `Checked 32 JS files, 56 JSON files, 170 asset references and 111 i18n bindings; 0 problem(s).` | 与报告第 112 行一致，可复现 |
| `npm run test:check` | **1** | `tests 141 / pass 140 / fail 1`；失败项 `both README versions use valid local targets and agree on project and source details`（`dev/checks/readme-locales.test.mjs:33`） | **候选新增的回归，见 R-001** |
| 基线对照（脚本读取 `git show HEAD:README*.md`，复算 `readme-locales.test.mjs` 第二项测试的全部断言） | 0 | `HEAD baseline README passes the readme-locales content assertions` | 证明失败由本候选引入，不是既有失败 |
| `git diff --check` | 0 | 无输出 | 通过 |
| 浏览 `styles-main.css` / `styles-deferred.css` 花括号配平 | — | `213/213`、`136/136`；`.radar-core` 规则仅 1 处（461 行） | 无语法性断裂；但注释被误删，见 R-006 |
| 全仓检索 `removing` | — | 仅 `styles-deferred.css:23` 的选择器与无关同名词命中；无任何代码写入该属性 | 见 R-004 |
| 全仓检索 `type-secret|type-public-id` | — | `ui.js:155` 会移除/`ui.js:505` 会添加 `type-${roomType}`，选择器可达 | 边框改动生效路径成立 |
| Docker Hub API `GET /v2/repositories/wispdrop/wispdrop/` | HTTP 404 | 未找到该仓库 | 见 R-005 |
| `npm run test:security` | 未运行 | 候选未改服务端；且需专用授权/依赖 | 未验证项 |
| 浏览器 / 触屏 / PWA / Docker 构建运行 | 未运行 | 只读审查，无授权与环境编排 | 未验证项 |

**未验证事项**：CSS 改动的实际视觉效果、浅/深色对比度、悬停与过渡、真实触屏长按、Service Worker 离线、`docker run`/GHCR 拉取、`npm ci` 与 CI 托管执行。报告的"人工复验步骤"（第 134–150 行）没有执行记录。

## 3. 验收矩阵

以 `TASK.md` 的目标、范围与验收标准为基线（无 SPEC/PLAN，见 R-007）。

| 依据 | 项 | 结果 | 说明 |
| --- | --- | --- | --- |
| 目标 1 | UI 美观性（不破坏原设计） | **部分 / 未验证** | 卡片边框、按钮悬停、深色对比度、雷达核心过渡的规则存在且级联正确（hover/drop 规则特异性更高）；但"淡出过渡"实际未接通（R-004），且无浏览器目视验证 |
| 目标 2 | 降低客户端加载性能消耗 | **未达成 / 未证明** | 仅新增一个同文档已立即引用的 SVG 预加载；`事件委托`、`Service Worker 缓存策略` 未实施且无决策记录；被动标记与加载无关，并在 `touchend` 引入回归（R-002）；无任何加载度量 |
| 目标 3 | README 成为成熟网页工具项目 README | **部分** | 结构改善（徽章、快速开始、架构图、许可证分节），但 Docker 指引错误（R-005）、既有结构测试失败（R-001）、双语不一致与重复（R-011） |
| AC-1 | CSS 改进生效且不破坏布局 | **未满足** | 淡出未生效；布局/视觉未验证；报告将该效果写成已实现 |
| AC-2 | 事件监听器被动标记正确应用 | **未满足** | `touchend` 被动标记与 `_onTouchEnd` 的 `preventDefault()` 直接冲突（R-002） |
| AC-3 | 静态门禁通过（`npm run check`） | **满足（仅该命令）** | exit 0、0 问题；但仓库离线门禁还包含 `npm run test:check`，其失败（R-001），不能仅凭 `check` 宣称门禁通过 |
| AC-4 | README 与 CONTRIBUTING 更新完整 | **未满足** | R-001、R-005、R-009、R-011 |
| AC-5 | 任务记录完整 | **未满足** | 无 SPEC/PLAN；候选状态不实；报告验证节与真实命令不符；TASK 验收框未勾选（R-003、R-007、R-008） |
| 范围 | 设备卡片边框增强 | 达成（待目视） | `styles-deferred.css:28-38`；`.type-secret`→teal，公共房间→warning；hover/drop 仍可覆盖 |
| 范围 | 按钮悬停优化 | 达成（待目视） | `styles-main.css:240`；`.btn-grey` hover 增加 `--surface-raised` |
| 范围 | 色彩对比度增强 | 达成（规则存在） | `styles-main.css:52-53,83-84`，均为深色上下文 |
| 范围 | 过渡动效 | **部分** | 雷达核心颜色过渡生效；卡片淡出未接通（R-004） |
| 范围 | 事件监听器 passive | **有缺陷** | `touchstart` 两处合理；`touchend` 错误（R-002） |
| 范围 | 事件委托 | 未实施 | 报告第 121 行以"结构已足够清晰"为由跳过，无批准记录（R-007） |
| 范围 | 图标预加载 | 达成 | `index.html:51`；资源路径被静态门禁统计并通过；收益有限（同文档第 62 行已引用） |
| 范围 | Service Worker 缓存策略 | 未实施 | 报告称"无需修改"，无证据与决策（R-007） |
| 非目标 | 不改雷达波纹透明度 | 遵守 | 波纹 `opacity/.32`、reduced-motion `.14` 未改 |
| 非目标 | 不引入新依赖 | 遵守 | `package.json` 未改 |
| 非目标 | 不重构现有代码结构 | 基本遵守 | 仅规则位置移动，但移动过程中丢失注释（R-006） |

## 4. 发现清单

### R-001（P1）README 许可证段落改写导致 `npm run test:check` 回归失败

- **位置**：`dev/checks/readme-locales.test.mjs:33`；`README.md:101`；`README.en.md:85`
- **触发条件**：在候选工作区（或按该候选提交后的 CI）运行 `npm run test:check`；`.github/workflows/engineering-checks.yml` 的 `offline-checks` 会先跑 `test:check` 再跑 `check`。
- **实际结果**：exit 1，`tests 141 / pass 140 / fail 1`；该测试要求 README 含反引号包裹的 `GPL-3.0-only`，工作区文本已无此字面量，断言失败。
- **预期行为**：0 失败；README 保留测试契约要求的反引号许可证标识。基线 `HEAD` 内容经复算通过该测试的全部内容断言（标题断言涉及的行未改动）。
- **影响范围**：候选无法通过仓库既有离线门禁；若按当前工作区提交/推送，CI 转红；README 的许可证说明不再满足既定公开文档契约。
- **证据**：上述命令输出；两文件原先分别写作「**GNU 通用公共许可证第 3 版**（`GPL-3.0-only`）」和「**GNU General Public License v3.0** (`GPL-3.0-only`)」，工作区改为 `[GPL-3.0-only](LICENSE)` 后字面量消失；基线复算脚本 exit 0。
- **根因线索**：改写 README 时未检索引用该字面量的既有检查；自检只运行了 `npm run check`（报告第 107–115 行）。
- **最小修复建议**：两个 README 保留一个反引号包裹的 `GPL-3.0-only` 字面量（例如在 `[GPL-3.0-only](LICENSE)` 链接后追加「（`GPL-3.0-only`）」），或有意更新测试正则并在实施记录说明"文档契约变更"的依据；二选一由实施者/负责人决定并记录。
- **复验方法**：`npm run test:check` exit 0、`npm run check` exit 0。

### R-002（P2）`touchend` 监听器被标记 `passive`，使 `_onTouchEnd` 的 `preventDefault()` 失效

- **位置**：`public/scripts/ui.js:577`（新增监听）、`:589`（移除监听）、`:741-753`（`_onTouchEnd`，`:746` 为 `e.preventDefault()`）
- **触发条件**：触屏设备在普通模式长按设备卡片，松手时间落在 500–610 ms 之间（`_touchTimer` 尚未触发）；`_onTouchEnd` 走 `else if (this._touchTimer)` 分支。
- **实际结果**：`passive: true` 表示监听器永不应调用 `preventDefault()`，调用会被忽略（[MDN addEventListener](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener)；Chrome 会打印 `Unable to preventDefault inside passive event listener`）。因此该分支不再取消 `touchend` 的默认动作，卡片的 `<label>` 默认激活（文件选择器）可能同时发生；后半句为推导，需真机确认。
- **预期行为**：取消 `touchend` 默认动作，只弹出"发送文字"对话框，不打开文件选择器。
- **影响范围**：README 明确把"长按设备卡片"作为触屏发送文字的方式；该路径由本候选改动引入行为回归。`touchstart` 的两处被动标记本身合理（处理器不取消默认行为）。
- **证据**：`ui.js:736-753` 的真实处理逻辑；`ui.js:577` 的 `{ passive: true }`；全仓仅此一处 `touchend` 使用 `preventDefault`；同批对 `removeEventListener` 也传 `{ passive: true }`，说明选项是机械套用。
- **根因线索**：把"已知不取消默认行为"的优化项批量套到所有触摸监听器，未逐个核对处理器是否调用 `preventDefault`。附带观察：既有 610 ms 定时器分支对已派发的 `touchstart` 调 `preventDefault` 本身也难以生效（不是本候选引入），因此修复后应整体复核长按行为，而不是只补一个选项。
- **最小修复建议**：`touchend` 的 `addEventListener`/`removeEventListener` 都不加 `passive`；如需进一步降低滚动阻塞，只在确认不取消默认行为的事件上启用，或把默认抑制改到正确的非被动事件上。
- **复验方法**：DevTools 触屏模拟或真机：短按仍打开文件选择器；长按约 550 ms 松手只开文字对话框；长按约 700 ms 行为不变；控制台无 passive 干预警告。记录设备/浏览器版本。

### R-003（P2）实施报告与 TASK 记录的候选状态不实，验证证据无法绑定到候选

- **位置**：`IMPLEMENTATION-001.md:5-7`、`:105-115`；`TASK.md:12`；`PROGRESS.md:45-49`
- **触发条件**：任何按报告"候选提交 `HEAD`"复核的人。
- **实际结果**：`HEAD`（`16de2ec`）不包含任何本任务改动；8 个修改与 3 个文档新增全部在工作区。报告未记录工作区路径、变更文件清单、差异标识，且漏记 `docs/tasks/INDEX.md` 的修改。
- **预期行为**：按 `docs/tasks/PROTOCOL.md:45` 记录未提交候选：`HEAD` **加**工作区路径、变更路径/状态、可重算哈希或等价差异标识，并说明验证针对该差异、排除会变化的记录文件。
- **影响范围**：复审与验收无法把"静态门禁通过"等证据对应到真实差异；按 `HEAD` 复验会得到不同结论（基线 `test:check` 通过，工作区失败）。
- **证据**：`git status`/`git rev-parse HEAD`；本报告第 1 节哈希表。
- **根因线索**：把"未提交工作区"简写成 `HEAD`，沿用模板字段而未按协议更新。
- **最小修复建议**：把候选字段改为 `16de2ec + 工作区 8 改 / 3 增（清单与哈希见 REVIEW-001 第 1 节）`，或提交后引用提交号；在该候选上重跑并记录全部验证命令。
- **复验方法**：报告候选字段与 `git status`/哈希可一一对应；记录的命令能在该候选上复现。

### R-004（P2）`x-peer[removing]` 淡出效果未接通，属死代码；报告却称"已实现淡出"

- **位置**：`public/styles/styles-deferred.css:21-26`；`public/scripts/ui.js:177-183`
- **触发条件**：任何不存在的"移除前设置 `removing` 属性"路径。
- **实际结果**：全仓没有任何代码设置 `removing` 属性（检索仅命中该 CSS 选择器与无关同名词：测试名称、`stream-writer.js` 的局部变量）；`_onPeerDisconnected` 直接 `$peer.remove()`，节点立即从 DOM 消失。新增的 `transition: opacity/transform` 没有任何可触发的状态变化。
- **预期行为**：要么在移除前设置属性、等 `transitionend`（带超时兜底）后再移除；要么不添加该规则，也不在实施报告中声称实现。
- **影响范围**：声称的设备卡片淡出不会发生；死样式增加维护噪声；验收矩阵"过渡动效"中该项不成立。
- **证据**：`grep -n "removing"` 结果；`IMPLEMENTATION-001.md:26-32` 的完成声明。
- **根因线索**：CSS 与 JS 生命周期未对齐，报告按设计意图而非实际效果书写。
- **最小修复建议**：接通淡出（含减少动效与快速连续断开时的兜底），或删除规则并修正报告/验收矩阵。
- **复验方法**：两台浏览器断连后观察卡片是否淡出并在动画结束后移除；`grep` 确认属性有写入方；DevTools 中移除节点前可见 `removing` 属性与过渡。

### R-005（P2）README 新增 Docker 快速开始引用不存在的镜像，且与同文及部署文档矛盾

- **位置**：`README.md:14`、`:36`、`:93`；`README.en.md:14`、`:36`、`:77`；对照 `.github/workflows/github-image.yml:20-21`（仅 GHCR）、`.github/workflows/docker-image.yml`（仅本地 `docker build -t wispdrop:local`）、`docs/host-your-own.md:31`
- **触发条件**：用户照 README 执行 `docker run -p 3000:3000 wispdrop/wispdrop:latest`，或点击 Docker 徽章。
- **实际结果**：`https://hub.docker.com/v2/repositories/wispdrop/wispdrop/` 返回 **404**（2026-12-10 核对）；本仓库工作流不发布 Docker Hub 镜像；同文 `README.md:93`/`README.en.md:77` 又写"上游 PairDrop 镜像不包含本项目的改动"，与快速开始互相矛盾；`-p 3000:3000` 把所有接口暴露，与部署文档 `-p 127.0.0.1:3000:3000` 的默认绑定不一致，且未提示 HTTPS/可信代理要求。
- **预期行为**：只提供已验证的获取方式（GHCR 实际镜像名或本地 `docker build`），徽章指向真实仓库；绑定方式与安全前提与部署文档一致。
- **影响范围**：新用户按文档操作会失败；徽章为坏链/误导；同文自相矛盾降低文档可信度；全接口绑定与项目默认安全建议冲突。
- **待确认**：负责人是否计划或已手工向 Docker Hub 发布该镜像（本仓库无对应工作流）。若确有计划，应给出构建来源、标签与更新方式，再把命令写进 README。
- **证据**：上述 API 结果与工作流文本；`docs/host-your-own.md:31`、`:356` 的 GHCR/本地构建说明。
- **最小修复建议**：改为已验证镜像或 `docker build` 指引；同步徽章；补充 `127.0.0.1` 绑定与 HTTPS 提示；删除与第 93 行矛盾的表述。
- **复验方法**：按新命令实际拉取/构建并访问首页与 `/config`；徽章链接可访问；两条 README 表述一致。

### R-006（P2）移动 `.radar-core` 规则时误删两行注释，注释语义断裂

- **位置**：`public/styles/styles-main.css:478-479`（相对基准 `16de2ec`）
- **触发条件**：阅读雷达动画的性能设计说明。
- **实际结果**：diff 删除 “ring once at its layout size and the compositor animates the layer, so a” 与 “frame costs no style recalculation, layout or paint on the main thread. The” 两行，现文变成 “The browser rasterises the previous `inline-size` animation relaid out and repainted ...”，句子不成立，性能设计的关键解释（合成器动画，无重排/重绘）丢失；报告中"修复注释格式问题（缺少 `/*` 开头）"的描述与真实 diff 不符。
- **预期行为**：移动规则不改变注释内容；注释说明为什么这样设计。
- **影响范围**：性能关键文件的维护理由被削弱，后续维护者容易误读；实施报告与 diff 不一致。
- **证据**：`git diff -- public/styles/styles-main.css`；`git show HEAD:public/styles/styles-main.css` 对应段落。
- **根因线索**：整块剪切/粘贴时选择范围覆盖了注释行。
- **最小修复建议**：恢复被删的两行，确认注释完整；规则位置移动本身可以保留（`.radar[data-sharing] .radar-core` 特异性更高，级联不受影响，已核）。
- **复验方法**：`git diff` 中该注释段不再出现删除行；通读段落语义完整。

### R-007（P2）标准任务缺少批准态 SPEC/PLAN，范围偏离无决策记录，任务状态与报告互相矛盾

- **位置**：`docs/tasks/T-0017-ui-perf-readme-improvements/`（仅 `TASK.md`、`PROGRESS.md`、`IMPLEMENTATION-001.md`）；`TASK.md:16-22`（范围）、`:30-36`（验收）；`IMPLEMENTATION-001.md:117-121`；`PROGRESS.md:7-14`；`docs/tasks/INDEX.md` 活动任务说明
- **触发条件**：核对"已批准范围"与实际交付。
- **实际结果**：`PROTOCOL.md:8` 要求标准（多文件/重要行为变更）任务具备 `SPEC-001`/`PLAN-001`，本任务没有；`TASK.md` 范围含"事件委托""Service Worker 缓存策略"，报告把两者记为未实施/无需修改，但无 `DECISIONS.md`、无批准记录；`TASK.md:32-36` 验收复选框全部未勾选，`PROGRESS.md:7-14` 却全部标 ✅；`INDEX.md` 写"当前默认活动任务：无。T-0017 为最新活动任务"，自相矛盾。
- **预期行为**：批准态需求/方案可追溯；范围变更或跳过有明确决策与批准；任务状态与实施/验证事实一致。
- **影响范围**：审查者只能以 `TASK.md` 摘要作为需求基线，无法核实批准的 REQ/AC、加载性能目标与偏离依据；后续验收和归档缺少可靠事实来源。
- **证据**：目录文件列表；两处未实施项的报告文字；TASK/PROGRESS 状态对照。
- **根因线索**：可能按轻量路径实施但未显式变更记录规模并取得批准；进度表按预期而非证据更新。
- **最小修复建议**（由实施者/负责人完成，审查者不代写）：补齐批准态 SPEC/PLAN，或明确记录"本任务按轻量记录规模获准"的依据与批准人/时间/范围；对事件委托与 Service Worker 的跳过写决策与批准；同步 TASK/PROGRESS/INDEX 状态。
- **复验方法**：任务目录存在批准依据且 `TASK.md` 指针一致；状态与 `npm run test:check`/`check` 结果、真实 diff 一致。

### R-008（P3）验证表把未执行的检查写成已通过，"无已知风险"不成立

- **位置**：`IMPLEMENTATION-001.md:105-132`、`:152-154`
- **触发条件**：阅读自检证据。
- **实际结果**：唯一真实命令是 `npm run check`；`dev/checks/check-project.mjs` 没有 CSS 解析（其 `stylesheet` 命中只是 HTML `link rel` 路径检查），但验证表列出"CSS 语法 通过"；"Service Worker 配置 通过"实际是 SW 字面预缓存检查；`npm run test:check` 未运行（实际失败，R-001）；浏览器复验步骤未执行、无记录；结论却写"无已知风险"。
- **预期行为**：按实际执行的命令、覆盖范围、未验证项和剩余风险书写，不把推断或计划写成已验证。
- **影响范围**：夸大验证覆盖，直接导致 R-001 未被发现；误导验收。
- **证据**：报告第 105–132 行；`dev/checks/check-project.mjs` 检索结果；`test:check` 失败输出；`PROGRESS.md:45-54` 的"下一步"仍写"用户验收测试"。
- **最小修复建议**：重写验证节：列出实际命令与退出码、明确 CSS 无自动检查、列出未执行的浏览器/触屏验证；删除"无已知风险"，改列真实剩余风险。
- **复验方法**：报告中每条证据都对应可复现命令；未验证项与剩余风险明确列出。

### R-009（P3）CONTRIBUTING 改写引入截断链接文案并删掉有效贡献指引

- **位置**：`CONTRIBUTING.md:7`、`:38`；对照 `16de2ec` 版本
- **触发条件**：贡献者阅读贡献指南或点击书单链接。
- **实际结果**：链接文案由 `Insanely Simple: The Obsession that Drives Apple's Success` 截断为 `Insanely Simple: The Success`（URL 未变）；删除"翻译提交到 `public/lang/`、上游 Weblate 只维护 PairDrop 字符串"和"不接受依赖更新 PR（Dependabot）"两条可执行规则；新增 `Include tests for new functionality`，而 `docs/development.md:28` 明确"没有单独 Lint、类型检查、业务 `npm test`"，仓库实际门禁是 `npm run check`/`test:check`。
- **预期行为**：改写后信息完整、与仓库真实流程一致。
- **影响范围**：贡献者得到错误或缺失的指引；外链文案错误降低文档质量。
- **证据**：diff 与基线文本；`docs/development.md:28`。
- **最小修复建议**：恢复完整书名与两条规则（或迁移并链接）；把"为新功能加测试"改为实际门禁表述。
- **复验方法**：比对基线内容与 `docs/development.md`；链接文案完整。

### R-010（P2，非 T-0017 引入，待确认归属）工作区存在未跟踪的 HTTPS 开发脚本与私钥，未被 `.gitignore` 覆盖

- **位置**：`server/https-dev.js`、`server/certs/cert.pem`、`server/certs/key.pem`；`.gitignore:4`（仅 `/dev/certs`）
- **触发条件**：后续任何 `git add -A` / `git commit -a` 类操作。
- **实际结果**：三者均未被提交、未被任何源码/脚本引用（仅 `https-dev.js` 内部引用证书路径）、未被任何任务记录列出；证书为私有局域网地址的自签名证书（生成于 2026-12-10 18:05，早于 T-0017 的 18:44）；本审查**未读取私钥内容**，也未把它们纳入 T-0017 候选。
- **预期行为**：开发证书与私钥不进版本库；工作区制品有明确归属或清理。
- **影响范围**：一旦随候选提交，私钥进入 Git 历史并可能被推送，属安全事件；未记录脚本会混入候选。
- **证据**：`git status`；`.gitignore` 检索；`git log --all -- server/https-dev.js server/certs` 无记录。
- **最小修复建议**（负责人/实施者）：确认归属；不纳入 T-0017；提交前删除或在 `.gitignore` 增加 `/server/certs`（及确认 `https-dev.js` 的去留）。
- **复验方法**：`git status --untracked-files=all` 不再出现私钥；`.gitignore` 规则生效（`git check-ignore -v server/certs/key.pem`）。

### R-011（P3）README 双语结构不一致，且"快速开始"与"从源码运行"重复

- **位置**：`README.md:20-38` 与 `:84-91`；`README.en.md:20-37` 与 `:68-75`；`README.md:47-61`（架构图仅中文版）
- **触发条件**：维护或阅读双语 README。
- **实际结果**：同一组 `npm ci` / `npm start -- --localhost-only` 命令在两种语言里各出现两次；中文版新增"架构图"章节，英文版没有，两个版本结构不对称。
- **预期行为**：同一事实单一来源；两种语言承载同一结构。
- **影响范围**：文档重复维护易漂移；英文读者缺少架构说明。
- **证据**：上述行号与 diff。
- **最小修复建议**：合并为单节（或在"从源码运行"用链接引用快速开始）；决定架构图是否双语，若只保留中文版应在英文版说明。
- **复验方法**：双语目录结构对照；同一命令只出现一次。

## 5. 未验证事项与剩余风险

- **未验证**：CSS 改动的真实视觉效果（颜色、对比度、悬停、过渡）、浅/深色与跟随系统主题、真实触屏长按、Service Worker 离线/缓存、`npm ci`、Docker/GHCR 拉取与运行、PWA 安装、托管 CI。
- **未验证的推导**：R-002 中"长按同时打开文件选择器"由平台语义（passive 忽略 `preventDefault`）与代码路径推导，需真机或触屏模拟确认；R-004 的"无淡出"由全仓检索确认，未在浏览器中目视。
- **剩余风险**：R-001 使候选目前不能通过仓库既有离线门禁；R-002 的触屏回归尚未在真实设备上量化；R-005 的 Docker 获取方式若不做修正会持续误导用户；R-007 使后续验收缺乏批准态需求基线；R-010 的条件性私钥风险在提交前必须消除。
- **未发现**：P0；改动范围内未发现认证/授权、数据访问、凭据记录、注入或并发方面的新增缺陷（本轮改动不涉及服务端与传输逻辑）。

## 6. 结论

**未通过。**

理由：

1. **R-001（P1）可在本地复现**：`npm run test:check` exit 1（141 项中 1 项失败），失败由本候选的 README 改写引入，基线 `HEAD` 通过；CI 会先跑该命令，候选无法按当前状态通过仓库门禁。
2. **AC-2 未满足**：`touchend` 的 `passive` 与 `preventDefault` 冲突，触屏长按路径被改动（R-002）；至少需在真实触屏路径上恢复或验证原行为。
3. **验收与记录不可追溯**：候选写成 `HEAD` 而实际未提交（R-003），无批准态 SPEC/PLAN 且范围偏离无决策（R-007），验证表把未执行的检查写成通过并称"无已知风险"（R-008）；这些不能靠复审者补写。
4. 其余 P2/P3（R-004、R-005、R-006、R-009、R-011）属应在本轮一并修正的实现与文档质量问题；R-010 非本任务引入，但提交前必须处理。

P1 不构成"可由有权用户接受即放行"的例外情形：它指向现有门禁失败与文档契约破坏，硬性验收要求未满足。`npm run check` 单独通过不能替代仓库的完整离线门禁。

## 7. 复审范围与建议修复优先级

- **必须先处理**：R-001（恢复 `test:check` 绿）→ R-002（恢复触屏行为并做真机/模拟记录）。
- **应在本轮处理**：R-003、R-005、R-004、R-006、R-007、R-008。
- **可随后处理**：R-009、R-011；R-010 由负责人决定归属并在任何提交前消除。
- **复审需携带**：更新后的候选（提交号或工作区路径 + 文件清单/哈希）、修正后的 `IMPLEMENTATION`（实质变化按 `PROTOCOL.md` 递增或进 `FIXES`）、R-001～R-008 的修复证据、`npm run test:check` 与 `npm run check` 的完整输出、触屏长按与浏览器视觉复验记录（含设备/浏览器版本）。
- **复审范围**：R-001～R-008 的状态，以及受影响的 AC-1～AC-5；R-009/R-011 一并抽查。复审通过前不视为验收、归档、可合并或可发布。

## 8. 下一步建议

请负责人把当前候选（工作区，含 `REVIEW-001.md` 与 R-001～R-010）交给主开发 Agent，按「审查问题核实、根因修复与验证」流程处理：先修复 R-001 与 R-002 并补齐真实实施记录，再统一修正文档与记录问题，然后申请本审查者复审。审查者不代做修复，也不更改实施报告。
