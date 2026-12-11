# FIXES — T-0018 审查问题台账

- 实时问题状态；历史 [REVIEW-001.md](REVIEW-001.md)、[REVIEW-002.md](REVIEW-002.md) 的结论与原文不改写。
- 基准：`724683e`；候选：`7a5f3b8` + 工作区差异。差异哈希：REVIEW-001 前 `fda9c5db…e977` → R-001～R-005 修复后 `406b24c4…d98b` → R-006/R-007 修复后 `66cd0837…bd01`（历史快照；AC-006/AC-008 实施后的当前候选见“候选标识”）。
- 状态：`OPEN` / `CONFIRMED` / `FIXED_PENDING_REVIEW` / `VERIFIED` / `REJECTED` / `DEFERRED`。主开发不自行标记 `VERIFIED`。
- 复审：[REVIEW-002.md](REVIEW-002.md)（2026-12-11）确认 R-001～R-005 全部 `VERIFIED`，无新增 P0/P1/P2；其两项 P3 观察由本轮 R-006/R-007 处理。
- 复审：[REVIEW-003.md](REVIEW-003.md)（2026-12-11）确认 R-006/R-007 `VERIFIED`，并以当前候选 `46e0b71e…8c80`（完整）/`ecd14aaf…f412`（public+dev/checks）复核 R-001～R-005 未回退；审查循环可结束，待最终验收。

## 处理矩阵

| ID | 严重度（审查） | 核实结论 | 实际优先级 | 状态 |
| --- | --- | --- | --- | --- |
| R-001 | P2 | 属实 | P2 | VERIFIED |
| R-002 | P2 | 属实（修复前已复现） | P2 | VERIFIED |
| R-003 | P3 | 属实 | P3 | VERIFIED |
| R-004 | P3 | 属实 | P3 | VERIFIED |
| R-005 | P3 | 属实 | P3 | VERIFIED |
| R-006 | P3（REVIEW-002 观察） | 属实（记录口径） | P3 | VERIFIED |
| R-007 | P3（REVIEW-002 观察） | 属实（证据层次） | P3 | VERIFIED |

## R-001 — 卡片 `box-shadow` 过渡不符合“仅合成器友好属性”

- **首次发现**：REVIEW-001（第 1 轮）；**严重度**：P2；**实际优先级**：P2；**状态**：`VERIFIED`（REVIEW-002 复验通过）。
- **核实**：属实。`x-peer` 过渡列表含 `box-shadow 220ms`，悬停时阴影在 220 ms 内插值；`box-shadow` 是绘制属性，不属 `REQ-007`/`AC-007` 允许的 `opacity`/`transform`/颜色类。
- **根因**：实现悬停抬升时把阴影变化一并写进过渡列表，未按 `REQ-007` 过滤。
- **修复**：抬升阴影改由 `x-peer::before` 承载（`box-shadow: var(--shadow-hover)`、`opacity: 0`、`z-index: -1`、`pointer-events: none`），只过渡 `opacity`；元素自身过渡列表移除 `box-shadow`，保留透明度、位移、背景与边框颜色。视觉上阴影仍平滑增强。
- **修改位置**：`public/styles/styles-deferred.css`（`x-peer` 基础规则、新增 `x-peer::before`、hover 规则）。
- **验证**（真实计算样式，本机 Chrome 158，强制 `:hover`）：
  - `transition-property` = `opacity, transform, background-color, border-color`（无 `box-shadow`）。
  - `::before` 的 `transition-property` = `opacity`，`z-index` = `-1`，静止 `opacity` = `0`，悬停 `opacity` = `1`。
  - 截图对比（系统临时目录，不随 Git 分发）：`%TEMP%\wisp-fix-evidence\card-rest.png`、`card-hover.png`；悬停态显示卡片上移、边框转主色、阴影加深。
- **回归测试**：`dev/checks/ui-accessibility.test.mjs` — `card elevation and removal states stay inside the compositor budget`。
- **负向对照**：修复前的 `HEAD` 版本含 `box-shadow 220ms` 且无 `x-peer::before`，该测试当时会失败（见下“负向对照”）。

## R-002 — `--ui` 门禁稳定失败；性能采样依赖截图开关

- **首次发现**：REVIEW-001；**严重度**：P2；**实际优先级**：P2；**状态**：`VERIFIED`（REVIEW-002 复验通过）。
- **核实**：属实且已复现。修复前 `node dev/checks/browser-loopback.mjs --ui --browser <Chrome>` 退出 1：`the decoration must not recalculate style every frame: 14.4/s, budget 10/s`（栈 `browser-loopback.mjs:902` ← `:2251`）；同一候选带 `--ui-screenshots` 退出 0。
- **根因**：收敛等待（字体就绪、两帧、有限动画结束）内嵌在 `uiStill()` 中，而 `uiStill()` 在未开截图时提前返回；离线上报的有限过渡仍在运行时就开始采样，把过渡的样式重算计入雷达预算。同一等待被截图开关隐式决定，结论因此取决于无关开关。
- **修复**：把收敛等待提取为 `uiWaitForQuiescence(context)`；`uiStill()` 与性能采样都调用它；采样位置和 390×800 视口不变。
- **修改位置**：`dev/checks/browser-loopback.mjs`（新增 `uiWaitForQuiescence`、`uiStill` 复用、`uiEmptyPortion` 在 `uiRadarLayoutCost` 前显式等待）。
- **验证**（同一候选、同一 Chrome 158）：
  - `--ui`（不带截图）：退出 0，`running 0 layout(s)/1 style recalc(s) in 1042 ms`（`0.96 style recalc/s`，预算 10/s）；全套用例 PASS，含 320–1920 响应式矩阵、配对/房间、双向文字、64 KiB 文件哈希。
  - `--ui --ui-screenshots`：退出 0，`0 layout(s)/0 style recalc(s)`；证据截图目录由夹具打印。
- **回归测试**：`ui-accessibility.test.mjs` — `the --ui performance sample waits for a settled page in both screenshot modes`（断言共享等待存在、采样不依赖 `uiScreenshots`）。
- **负向对照**：修复前 `HEAD` 版本无 `uiWaitForQuiescence`，该测试当时会失败。

## R-003 — 实施报告/计划文件范围与已提交候选不一致

- **首次发现**：REVIEW-001；**严重度**：P3；**实际优先级**：P3；**状态**：`VERIFIED`（REVIEW-002 复验通过）。
- **核实**：属实。`IMPLEMENTATION-001` 只绑定工作区差异，未列出已提交 `1dfe56d` 触及的 `public/scripts/{network,ui-main,ui}.js`；`PLAN-001` 影响范围仍写“不涉及 `network.js`”。行为上只是给既有提示附加 `type` 字段，未改业务分支。
- **修复**：在 `PROGRESS.md` 新增“候选文件范围”一节，按 `git diff 724683e --name-status` 列出完整清单并区分已提交/未提交；`TASK.md` 指向该节。按审查者建议不改写已批准 `PLAN-001` 原文，也不修改历史 `IMPLEMENTATION-001`；差异与处理依据记录在本条。
- **修改位置**：`docs/tasks/T-0018-visual-upgrade/PROGRESS.md`、`TASK.md`。
- **验证**：`git diff 724683e --name-status` 与 `PROGRESS.md` 表格逐项比对一致（21 项）。

## R-004 — `[removing]` 卡片悬停时被 hover 变换覆盖

- **首次发现**：REVIEW-001；**严重度**：P3；**实际优先级**：P3；**状态**：`VERIFIED`（REVIEW-002 复验通过）。
- **核实**：属实。hover 选择器特异性（0,4,0）高于 `x-peer[removing]`（0,2,0），指针留在被移除卡片上时 `transform` 取 `translateY(-2px)`，覆盖离场缩放；`:active` 已排除 `[removing]`，hover 遗漏。
- **修复**：hover 规则补 `:not([removing])`，与 `:active` 一致；抬升层同样只在非移除态显示。
- **修改位置**：`public/styles/styles-deferred.css`（`@media (hover: hover) and (pointer: fine)` 内的两条规则）。
- **验证**（强制 `:hover` 同时设置 `[removing]`，读取真实计算样式）：`transform` = `matrix(0.963897, 0, 0, 0.963897, 0, -0.55589)`（向 `scale(0.95)`、`translateY(0)` 过渡的中间值），`opacity` = `0.278`；未见 `translateY(-2px)` 的悬停终值，说明移除变换优先。
- **回归测试**：`card elevation and removal states stay inside the compositor budget`（断言 hover 排除 `[removing]`、`:active` 同样排除）。

## R-005 — 渐变标题在打印/禁用背景图时不可见

- **首次发现**：REVIEW-001；**严重度**：P3；**实际优先级**：P3；**状态**：`VERIFIED`（REVIEW-002 复验通过）。
- **核实**：属实。`.hero h1` 在 `@supports` 内用 `background-clip: text` + `color: transparent`；打印默认不绘制背景图时标题透明。`forced-colors` 已有回退，打印没有。
- **修复**：新增 `@media print` 回退：`background-image: none`、`background-clip: border-box`、`color: var(--ink)`。
- **修改位置**：`public/styles/styles-main.css`（`@media print`）。
- **验证**（`Emulation.setEmulatedMedia` 切到 `print`）：`color` = `rgb(25, 29, 50)`（即 `--ink` `#191d32`），`background-image` = `none`，`background-clip` = `border-box` → 标题以可读前景色渲染。
- **回归测试**：`the gradient title degrades to readable text when backgrounds are not painted`。

## R-006 — R-003 的“21 项”与表格条目数口径不一致（REVIEW-002 观察）

- **首次发现**：REVIEW-002（第 2 轮“新增问题”P3 观察）；**严重度**：P3；**实际优先级**：P3；**状态**：`VERIFIED`（REVIEW-003 复验通过）。
- **核实**：属实，属记录口径问题而非代码缺陷。`FIXES` R-003 写“与 `PROGRESS.md` 表格逐项比对一致（21 项）”，而当时 `PROGRESS` 的表格把 5 个已跟踪记录与 3 个未跟踪记录合并展示，条目数多于 21。
- **修复**：`PROGRESS.md` 把该节拆成两个口径——口径一为 `git diff 724683e --name-status` 的 21 项（16 个代码/配置 + 5 个已跟踪记录）；口径二单列不在 diff 内的未跟踪记录（含本轮新增 `REVIEW-002` 后为 4 个）。R-003 的既有条目按复审原文保留，本条目只记录口径修正。
- **修改位置**：`docs/tasks/T-0018-visual-upgrade/PROGRESS.md`。
- **验证**：`git diff 724683e --name-status` 输出 21 行，与口径一逐项一致；口径二只列 `git status` 中的 `??` 记录文件。
- **复审补充（REVIEW-003）**：AC-006/AC-008 实施后 `git diff 724683e --name-status` 为 24 项（19 个产品/测试/配置/根文档 + 5 个已跟踪记录），`PROGRESS.md` 当前口径一已更新为 24 项；本条“21 项”是 R-006 修复时点（AC 实施前）的快照，不是当前错误。

## R-007 — 修复证据依赖源码形状断言，行为结论未进门禁（REVIEW-002 观察）

- **首次发现**：REVIEW-002；**严重度**：P3；**实际优先级**：P3；**状态**：`VERIFIED`（REVIEW-003 复验通过）。
- **核实**：属实。R-001/R-005 的自动化证据此前只有 `ui-accessibility.test.mjs` 的正则源码断言；真实计算样式结论来自一次性探针，没有进入可重复门禁。
- **修复**：在 `uiSinglePortion`（已有真实连接对端）新增计算样式断言：真实卡片的 `transition-property` 不含 `box-shadow`；`::before` 抬升层 `transition-property` 为 `opacity`、静止 `opacity: 0`、`z-index: -1`；打印媒体下 `.hero h1` 的 `background-image` 为 `none`、`background-clip` 为 `border-box`、`color` 非透明。静态源码断言保留为快速守卫。
- **修改位置**：`dev/checks/browser-loopback.mjs`（`uiSinglePortion`）。
- **验证**：`node dev/checks/browser-loopback.mjs --ui --browser <Chrome>` 退出 0，日志输出 `PASS: computed styles: card transition "opacity, transform, background-color, border-color" without box-shadow, elevation layer opacity-only; printed title rgb(25, 29, 50) with no background image`；`--ui --ui-screenshots` 同样退出 0。
- **负向对照**：修复前的卡片过渡含 `box-shadow`、无 `::before` 抬升层、无 `@media print` 回退，这些计算值断言当时会失败。
- **边界**：`[removing]` 与 hover 的优先级仍需强制伪类才能观察，门禁未覆盖该组合（见“剩余风险与边界”）。
- **复审（REVIEW-003）**：当前候选上复跑 `--ui`（24.4 s、`0.93 style recalc/s`）与 `--ui --ui-screenshots`（38.3 s、`0.00`）均退出 0，PASS 行与上一致；同一候选的 `--ui` 计算样式断言持续守卫。

## 负向对照（修复前失败、修复后通过）

对 `HEAD`（修复前提交）中的同名文件检索修复特征，确认新断言当时会失败：

| 断言依赖 | 修复前 `HEAD` |
| --- | --- |
| `x-peer` 过渡不含 `box-shadow` | 含 `box-shadow 220ms`（会失败） |
| 存在 `x-peer::before` 抬升层 | 不存在 |
| hover 排除 `[removing]` | 未排除 |
| `@media print` 标题回退 | 不存在 |
| `uiWaitForQuiescence` 共享等待 | 不存在 |

以上特征同时是 R-007 新增计算样式断言的前提：修复前的过渡列表、缺失的 `::before` 与打印回退都会让那些断言失败。

## 与后续实施的关系

- REVIEW-001/REVIEW-002 时 AC-006/AC-008 未实施，不作为本台账的问题编号处理。后续实施及验证见 [IMPLEMENTATION-002.md](IMPLEMENTATION-002.md)，不改变本台账的独立复审状态。

## 剩余风险与边界

- 视觉验证限于本机隔离 Chrome 158 的 CSS 视口与 headless 截图；真机触屏、iOS 安全区、Safari/Firefox 的 `backdrop-filter`/`color-mix`/`:has()`/`background-clip: text` 仍未验证。
- `[removing]` 与 hover 的优先级只在强制伪类的探针中观察，未进入可重复门禁：真实对端断开时的完整离场时序仍属人工/专项验证范围。
- 打印回退以媒体模拟验证，未走真实打印到 PDF。
- `AC-001` 的渲染对比度仍未量化。
- 尚未提交与推送；复审需要同一工作区（`D:\project\WispDrop`）或等值差异。

## 候选标识

- REVIEW-001 修复前：`fda9c5db8fb7dbbe9a5ec119f5b4bef15702ea97458b1a3afd7056af9494e977`。
- R-001～R-005 修复后（REVIEW-002 复核）：`406b24c4f354418b93f8e4dfb6110a98705074c9198f021a1a199568b41fd98b`。
- R-006/R-007 修复后、AC-006/AC-008 实施前（历史快照）：`66cd08373d6ec201e963310457ab88364d5791061f1ea34d184b72f82aedbd01`。
- IMPLEMENTATION-002 当前候选（REVIEW-003）：完整差异 `46e0b71e5abe6f01345dc1a62e46bde77fbd7a40218bd121bd8e15e61ffc8c80`（含双语 README）；`public dev/checks` 差异 `ecd14aafd506c64818e201938b69c31fae50083998ae8b59557531ac648cf412`。
