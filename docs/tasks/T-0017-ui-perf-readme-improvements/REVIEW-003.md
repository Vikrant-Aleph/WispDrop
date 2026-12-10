# REVIEW-003 — T-0017 UI/性能/README 优化（第三轮复审）

- **任务 ID**：T-0017
- **复审轮次**：3
- **复审日期**：2026-12-10（Asia/Singapore）
- **审查者**：独立审查 Agent（只读复审；仅同步任务记录）
- **复审对象**：[FIXES.md](FIXES.md) 中 R-007、R-009、R-010、R-012 的第二轮修复，以及新增的 [IMPLEMENTATION-002.md](IMPLEMENTATION-002.md) 所覆盖的实质重交付（SW 预缓存分层、设备卡片事件委托、CONTRIBUTING 保真、R-010 制品删除）
- **当前候选**：`HEAD` = `286ce0ee217593bed040fe3ccda3ac9f817a0d90`（记录提交）；**代码候选** = `0eb9f13`（`286ce0e` 相对它只改任务记录）。基准 = `16de2ec8fc74651107c9d0a43e2a30413cdaf29`
- **工作区**：复审开始时 `git status` 干净；无未跟踪 `server/*`。本轮审查仅同步 `FIXES.md`/`TASK.md`/`PROGRESS.md` 记录并新增本报告，均未提交。
- **关联版本**：[SPEC-001.md](SPEC-001.md)（新增 REQ-008/REQ-009、AC-009/AC-010 的范围变更说明）、[PLAN-001.md](PLAN-001.md)（新增 W-012/W-013）、[IMPLEMENTATION-002.md](IMPLEMENTATION-002.md)（实质重交付；未要求 `IMPLEMENTATION-003` 的局部修复除外）、[REVIEW-001.md](REVIEW-001.md)、[REVIEW-002.md](REVIEW-002.md)
- **提交链**：`c0756f9` → `0974c3d`（R-009）→ `abe972a`（事件委托）→ `0eb9f13`（SW 分层）→ `286ce0e`（R-010/R-012 记录、IMPLEMENTATION-002、SPEC/PLAN 范围留痕）；本地与 `origin/master` 同步

> 本复审只读：未修改任何业务源码、未改写历史 `REVIEW`/`IMPLEMENTATION`/`SPEC`/`PLAN`，未提交或推送。人工触屏/拖放/视觉/Docker/跨浏览器仍未执行。**发现一个新的 P1 回归（R-013），因此本轮结论为“未通过”。**

## 1. 复审验证记录

环境：Windows，Node `v24.18.0`，npm `11.16.0`，本地 Chrome `158.0.8127.108`；`node_modules` 已存在（未重跑 `npm ci`）。

| 命令 / 检查 | 退出码 | 实际结果 | 结论 |
| --- | --- | --- | --- |
| `git rev-parse HEAD` / `git status --short --branch --untracked-files=all` | 0 | `286ce0e`；`master...origin/master`；复审开始时无任何改动 | 候选已提交，工作区干净 |
| `git log --oneline c0756f9..HEAD` | 0 | 4 个提交：`0974c3d`、`abe972a`、`0eb9f13`、`286ce0e` | 与 FIXES 本轮链一致 |
| `npm run check` | 0 | `Checked 31 JS files, 56 JSON files, 170 asset references and 111 i18n bindings; 0 problem(s).` | **通过**（31 与删除 `server/https-dev.js` 一致） |
| `npm run test:check` | 0 | `tests 142 / pass 142 / fail 0` | **通过**（新增委托守卫） |
| `node --test dev/checks/icon-assets.test.mjs` | 0 | 7/7 | 通过；新增“install 层 + 背景层并集 = 声明清单”断言 |
| `node --test dev/checks/ui-accessibility.test.mjs` | 0 | 19/19 | 通过；含新增委托守卫 |
| `node dev/checks/pwa-shell-upgrade.mjs --static-only` | 0 | `PASS: static gate ...` | 通过 |
| `node dev/checks/pwa-shell-upgrade.mjs --browser <chrome>` | 0 | 6 阶段全部 PASS，362 次夹具请求，无外部网络；关键行 `35 assets precached for 1.12.4-wispdrop.1` | 通过；独立复现报告结论 |
| `node dev/checks/browser-loopback.mjs --browser <chrome>` | 0 | 两个 new profile 互发现；same-machine host DataChannel；`touchend`/contextmenu 委托路径下文字往返一致；65536 B 文件 SHA-256 一致；2.8 s | 通过；覆盖普通模式 contextmenu 委托与真实传输，未覆盖触屏/拖放/分享模式 |
| `git status`（复审后） | — | 仅 `FIXES.md`/`TASK.md`/`PROGRESS.md` 记录修改与新增 `REVIEW-003.md` | 无业务改动 |
| `git cat-file -s HEAD:.../REVIEW-002.md` 与工作区对比 | 0 | 均 `16964` 字节 | REVIEW-002 未被改写 |
| `Test-Path server/https-dev.js` / `Test-Path server/certs` | — | `False` / `False` | R-010 制品已删除，工作区干净 |

测试改动抽查：`icon-assets.test.mjs` 的契约由“install 缓存全部声明资源”改为“install 缓存壳层 + 两层并集覆盖声明清单且无重复”，仍会拒绝遗漏；`pwa-shell-upgrade.mjs` 的浏览器断言改为“等待世代预缓存完整 install 层”，保留并集静态断言；`ui-accessibility.test.mjs` 新增 9 类事件的委托守卫。未发现通过删除断言或放宽门槛获得的通过。

## 2. 逐项复验结论

| ID | 轮次 2 状态 | 本轮结论 | 证据与说明 |
| --- | --- | --- | --- |
| R-001～R-006、R-008、R-011 | VERIFIED | **维持 VERIFIED** | 本轮提交未改动相关 README 语义、样式注释、passive 修复与移除过渡；`npm run check`/`test:check` 复跑通过，`readme-locales` 仍覆盖 GPL 字面量 |
| R-007 | FIXED_PENDING_REVIEW | **VERIFIED** | 两项均已实施：`service-worker.js` 两层预缓存（浏览器夹具 35 项 install 层、离线壳/升级路径 PASS）；`ui.js` 卡片事件委托到 `x-peers`（委托守卫 19/19；loopback 普通模式 contextmenu 与真实传输 PASS）。SPEC 已补 REQ-008/REQ-009、AC-009/AC-010，PLAN 补 W-012/W-013；`TASK.md` 批准表述与本轮范围一致。触屏长按、拖放、分享模式仍属人工未验证（不改变“范围已实施”的结论）；其 SW 实现另见 R-013 |
| R-009 | FIXED_PENDING_REVIEW | **VERIFIED** | `CONTRIBUTING.md:7` 书名已恢复基线全文；`:38` 测试要求改为 `npm run check` + `npm run test:check` 并指向开发说明；`Priorities`、issues/PRs、Dependabot、翻译路径均已恢复（`CONTRIBUTING.md:3-16,42-50`） |
| R-010 | FIXED_PENDING_REVIEW | **VERIFIED（授权备注）** | `server/https-dev.js`、`server/certs/*` 已删除，`git status` 干净；`npm run check` 的 JS 计数 32→31 与删除一致；未读取私钥、未提交任何私钥。授权来自 FIXES/IMPLEMENTATION-002 记录的负责人会话指示（「测试用的，删掉就好」），仓库内无独立证据，按记录接受；不阻断 T-0017 |
| R-012 | FIXED_PENDING_REVIEW | **VERIFIED（记录指针已同步）** | TASK/PROGRESS/FIXES 的代码候选一致为 `0eb9f13`；INDEX 已去掉“无活动任务”与“T-0017 活动”并存的矛盾；本轮复审将 HEAD `286ce0e`（记录提交）与候选一并写入 FIXES/TASK/PROGRESS 并记录于本报告。轻微残余：`IMPLEMENTATION-002` 未单列“候选提交”字段、PROGRESS 原链未列 `286ce0e`（本复审已补记录线索），不构成阻断 |
| **R-013（本轮新增 P1）** | — | **OPEN** | SW 分层后，非默认语言在离线首次访问时可能使应用初始化整体失败；与 PLAN 中“默认语言包……回退语言始终可离线”的承诺不符。详见第 3 节 |

## 3. 新发现：R-013（P1）非默认语言离线首次访问可中断初始化

- **位置**：`public/service-worker.js:116-126`（install 只缓存壳层 + `lang/en.json`）、`:230-241`（`fillLanguageCache` 尽力而为）、`:299`（未纳入 `waitUntil`）；`public/scripts/localization.js:57-60`（`setInitialTranslation`）、`:109-122`（`fetchTranslationsFor` 无 catch）；`public/scripts/main.js:266-274`（`initialize()` 无 catch）。
- **触发条件**：离线打开已安装 PWA，且当前语言不是 `en`，且该语言的 `lang/<locale>.json?g=<generation>` 既不在 install 层、也未被 `fillLanguageCache` 补入、也未被 fetch 处理器在首次使用时缓存。典型路径：SW 代际更新激活后，后台补入被浏览器终止/未完成；或语言包从未在该代际下取用；随后离线启动。旧实现 install 缓存全部语言，因此该触发不存在。
- **实际结果（代码路径）**：`fetchTranslationsFor` 的 `fetch` 在离线 cache miss 时 reject；`fetchTranslationsFor` 无 `try/catch`，`fetchTranslations`、`setTranslation`、`setInitialTranslation` 逐层 reject；`initialize()` 在第一个 `await` 处中止，后续 `showLoading`、`fadeIn`、`hydrate`（含连接/UI 初始化）均不执行；`main.js:266` 的 `initialize().then(...)` 没有 `.catch`，产生 unhandled rejection。PLAN 声称的“回退语言”没有被实际使用——`fetchDefaultTranslations()` 已取到 `en`，但失败路径未回退到它。
- **预期行为**：语言包不可用时回退到默认 `en`（已缓存），继续初始化；或确保所需语言在离线启动前可用。至少不能因单个语言包缺失而使应用壳/连接初始化为失败。
- **影响范围**：非英语用户在 SW 更新/激活窗口内离线启动，可能看到初始化停在早期阶段、无 WS/设备发现；这是对既有“全部声明语言随 install 预缓存”行为的兼容性回归。即使按 SPEC 接受“该语言离线不可用”的边界，也不应接受“应用无法初始化”。
- **证据**：上述代码路径；`PLAN-001.md:64`（“默认语言包留在 install 层，因此应用壳与回退语言始终可离线”）；`SPEC-001.md:82-83`（语言包可能尚未进入缓存的边界）；真实浏览器夹具与 loopback 只使用 `en`/`en-GB`/`en-US`，没有覆盖非默认语言离线启动。
- **根因线索**：SW 分层把“语言包未缓存”从异常变成可达边界，但本地化初始化假设语言 fetch 一定成功；默认翻译虽已取到，却缺少失败回退路径。
- **最小修复建议**：
  1. 在 `fetchTranslationsFor` 外包 `try/catch`，网络/离线失败时返回 `false`（与现有非 200 分支一致），或让 `setInitialTranslation` 在 `setTranslation` 失败时保留/设置默认 locale 并继续；确保 `initialize` 不会因此 reject。
  2. 增加回归验证：单元测试模拟 `fetch` reject，断言 `setInitialTranslation` 完成且 `getTranslation` 使用默认语言；或在 `pwa-shell-upgrade`/浏览器夹具中删除非默认语言缓存、切离线后启动，断言初始化完成且使用默认语言。
- **复验标准**：离线、非默认 locale、语言包 cache miss 时，应用仍完成初始化（无 unhandled rejection；UI/WS 初始化继续）；`npm run check`、`npm run test:check`、`pwa-shell-upgrade --static-only` 与 `--browser`、`browser-loopback` 均通过；新增失败回退测试在旧实现上会失败、修复后通过。

> 严重度说明：R-013 属于“用户可见的初始化失败 + 兼容性回归”，按 P1 记录；若负责人认为该离线边界可接受，必须以明确的风险接受记录放行，且不能把“应用初始化失败”作为接受项。

## 4. 验收矩阵

| 编号 | 验收标准 | 结果 | 说明 |
| --- | --- | --- | --- |
| AC-001 | 设备卡片语义色边框 | 代码达成 / 视觉未验证 | 本轮未改样式；loopback 冒烟未做像素断言 |
| AC-002 | 雷达核心与卡片移除过渡 | 代码达成 / 视觉未验证 | 本轮未改样式/移除逻辑 |
| AC-003 | 深色 `--muted`/`--faint` 提高 | 达成 | 未改 |
| AC-004 | 需 `preventDefault()` 的触摸处理器非 passive | 达成 | 委托后的 `touchend` 仍非 passive；`touchstart` 走容器 passive；`ui-accessibility` 守卫通过 |
| AC-005 | 品牌 SVG preload | 达成 | 未改 |
| AC-006 | README 双语一致、`readme-locales` 通过 | 达成 | `test:check` 通过 |
| AC-007 | CONTRIBUTING 保留有效指引 | 达成 | 书名/门禁/Priorities/链接核对通过 |
| AC-008 | `check` + `test:check` 通过 | 达成 | exit 0 |
| AC-009 | install 不含非默认语言；两层并集完整；浏览器升级/离线壳通过 | 达成（文字层） | 浏览器夹具 35 项、6 阶段 PASS；非默认语言离线回退见 R-013 |
| AC-010 | 卡片事件仅在 `x-peers` 绑定；普通/分享语义不变；守卫旧失败新通过 | 代码+静态达成 / 触屏与拖放未验证 | 委托守卫、loopback contextmenu/传输通过；触屏/拖放/分享模式待人工 |

## 5. 未验证事项与剩余风险

- **未验证**：触屏长按与拖放、分享模式 pointerdown、浏览器实机视觉（边框/淡出/雷达/深色对比度）、Docker 本地构建、跨浏览器矩阵、托管 CI 实际结果。
- **SW 背景补入**：浏览器夹具验证了 install 层与离线壳，但没有等待并断言背景语言全部补入；`fillLanguageCache` 的完成度仍是尽力而为，且其运行时正确性未被自动化覆盖（与 R-013 相关）。
- **委托守卫**：`ui-accessibility.test.mjs` 只验证监听位置与 `touchend` 非 passive，不验证路由/事件语义；本轮靠代码审查与 loopback 的 contextmenu/传输冒烟，触屏/拖放仍依赖人工。
- **记录残余**：`IMPLEMENTATION-002` 未单列候选提交字段；FIXES/PROGRESS 的记录提交哈希在本轮复审前为占位/缺失（本轮已补 `286ce0e` 线索）。不影响代码结论，建议收尾时补齐。

## 6. 结论

**未通过。**

- 原 P1（R-001）与此前 P2/P3 的修复均维持 VERIFIED；R-007/R-009/R-010/R-012 的第二轮修复已验证；两套门禁、SW 浏览器夹具、loopback 冒烟均通过。
- 但本轮新增的 **R-013（P1）** 是当前候选中的真实回归：SW 分层把“语言包未缓存”变为可达状态，而本地化初始化没有默认回退，离线非默认语言启动可能整体中止。PLAN 对“回退语言始终可离线”的承诺与该代码路径不符。
- 因此不结束审查循环、不建议最终验收、不视为合并或发布授权。R-013 修复并复验（或由有权负责人明确接受该特定离线风险并记录）后，方可重新评估通过。
- R-013 的修复属于局部代码改动，建议以 `FIXES` 记录真实修复与验证证据；若实施者认为改动实质，再按 `PROTOCOL` 交付新的 `IMPLEMENTATION` 版本。

## 7. 记录同步

- 已同步：`FIXES.md`（R-007/R-009/R-010/R-012 → VERIFIED、新增 R-013 OPEN、本轮结论）、`TASK.md`（阶段、候选、最新审查指针）、`PROGRESS.md`（阶段与审查结论）；新增本报告。均未提交。
- 未修改：`REVIEW-001.md`、`REVIEW-002.md`、`IMPLEMENTATION-001.md`、`IMPLEMENTATION-002.md`、`SPEC-001.md`、`PLAN-001.md`、`docs/tasks/INDEX.md`、任何业务源码。
- 复审范围以本报告与历史稳定 ID 为准；R-013 为新增连续 ID，R-001～R-012 沿用原编号。

## 8. 下一步建议

请主开发 Agent 处理 R-013：在 `fetchTranslationsFor`/`setInitialTranslation` 增加默认语言回退并补回归测试（离线 cache miss 的非默认 locale 应完成初始化），复跑 `npm run check`、`npm run test:check`、`pwa-shell-upgrade --static-only`/`--browser` 与 `browser-loopback`，在 `FIXES` 记录证据；随后交独立复审确认 R-013。条件满足前不办理最终验收、合并或发布。
