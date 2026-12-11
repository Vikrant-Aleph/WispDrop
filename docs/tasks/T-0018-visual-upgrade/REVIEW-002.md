# REVIEW-002 — T-0018 整体视觉与交互升级（第二轮独立审查：R-001～R-005 修复复验）

- **任务 ID**：T-0018
- **审查轮次**：2（修复复验）
- **审查日期**：2026-12-11（Asia/Singapore）
- **审查者**：独立审查 Agent（只读业务源码；仅更新问题台账、任务指针与本报告）
- **审查对象**：[FIXES.md](FIXES.md) 对 [REVIEW-001.md](REVIEW-001.md) 中 R-001～R-005 的修复；候选仍为 [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md) 所绑定的 UI 候选（未新增实施报告）
- **有效依据**：[SPEC-001.md](SPEC-001.md)（`APPROVED`）、[PLAN-001.md](PLAN-001.md)（`APPROVED`）、[TASK.md](TASK.md)、[PROGRESS.md](PROGRESS.md)；无更高编号草案
- **基准**：`724683e`；**候选**：`HEAD` = `7a5f3b8815244fb53183201bad9889af35507d30` 加未提交工作区差异。`git diff --binary HEAD -- public dev/checks` 的 SHA-256 独立复算为 `406b24c4f354418b93f8e4dfb6110a98705074c9198f021a1a199568b41fd98b`，与 `FIXES`/`TASK`/`PROGRESS` 一致；修复前为 `fda9c5db…e977`（REVIEW-001）。
- **工作区**：`D:\project\WispDrop`（单 worktree）。`master` 与 `origin/master` 同为 `7a5f3b8`；候选差异未提交、未推送。
- **关联历史**：REVIEW-001（R-001～R-005 的首次发现与证据）。本轮不改写该报告。

> 本审查只读业务源码：未修改 `public/`、`dev/` 或历史 `SPEC`/`PLAN`/`IMPLEMENTATION`/`REVIEW`；仅把 `FIXES` 的复审状态改为 `VERIFIED`、同步 `TASK`/`PROGRESS` 指针并新增本报告。视觉证据仍限本机隔离 headless Chromium，不代表真机或跨浏览器。

## 1. 范围与候选核对

- `git status --short --branch --untracked-files=all`：15 个已跟踪修改（`dev/checks/{browser-loopback,icon-assets,opfs-download-worker,ui-accessibility}`、`docs/tasks/INDEX.md`、任务目录 `PROGRESS`/`TASK`、`public/index.html`、`public/lang/{en,zh-CN,zh-HK,zh-TW}.json`、`public/service-worker.js`、`public/styles/{styles-main,styles-deferred}.css`）+ 审查开始时 3 个未跟踪记录（`FIXES`、`IMPLEMENTATION-001`、`REVIEW-001`；本轮新增本报告后为 4）。
- 修复增量只落在 `public/styles/styles-deferred.css`、`public/styles/styles-main.css`、`dev/checks/browser-loopback.mjs`、`dev/checks/ui-accessibility.test.mjs` 与记录文件；未新增业务模块、依赖或构建步骤。
- 历史记录未被改写：`IMPLEMENTATION-001` 仍绑定修复前哈希 `fda9c5db…`（第 5 行）；`REVIEW-001` 仍保留原“有条件通过”结论与 R-001～R-005 证据。
- `FIXES` 的核对结论、修复位置与证据与真实代码一致（逐项见第 3 节）；`TASK`/`PROGRESS` 的候选哈希、测试数量与命令结果与本次复跑一致。

## 2. 实际验证记录

环境：Windows，Node `v24.18.0`，npm `11.16.0`，Chrome `158.0.8127.108`；全部为回环/本机隔离夹具，无外部网络。

| # | 命令 / 检查 | 退出码 | 实际结果 | 结论 |
| --- | --- | --- | --- | --- |
| 1 | `git diff --binary HEAD -- public dev/checks` → SHA-256 | 0 | `406b24c4…d98b` | 与 `FIXES` 一致 |
| 2 | `npm run check` | 0 | 31 JS、56 JSON、170 资源引用、114 i18n 绑定；0 问题 | **通过** |
| 3 | `npm run test:check` | 0 | `tests 147 / pass 147 / fail 0`（约 5.8 s） | **通过**（较修复前 +3） |
| 4 | `node --test dev/checks/ui-accessibility.test.mjs` | 0 | 23/23；新增 3 项：卡片抬升/移除、打印回退、性能采样收敛 | **通过** |
| 5 | `node --test dev/checks/opfs-download-worker.test.mjs dev/checks/receive-ui.test.mjs` | 0 | 27/27 | **通过** |
| 6 | `node dev/checks/browser-loopback.mjs --ui --browser <Chrome>`（两次） | **0 / 0** | 两次均 PASS；雷达成本 `0 layout / 1 style`，`0.95` 与 `0.91` style recalc/s（预算 10/s）；`browser loopback smoke` 20.4 s | **通过**（修复前 2/2 失败） |
| 7 | `node dev/checks/browser-loopback.mjs --ui --ui-screenshots --browser <Chrome>` | 0 | PASS；`0 layout / 0 style recalc`；玻璃顶栏、320–1920 矩阵、配对/房间、键盘、双向文字、64 KiB 哈希、层级检查全部通过；32.9 s | **通过** |
| 8 | `node dev/checks/pwa-shell-upgrade.mjs --old-ref 724683e --browser <Chrome>` | 0 | 357 次夹具请求；六阶段 PASS + 无门控 info；`1.12.4-wispdrop.2` 预缓存 35 项、离线壳、私有查询回退 | **通过** |
| 9 | `git diff --check` | 0 | 仅 LF/CRLF 提示，无空白错误 | **通过** |
| 10 | 复算 `HEAD` 的修复特征（负向对照） | — | `HEAD` 卡片过渡含 `box-shadow 220ms`；无 `x-peer::before`；hover 未排除 `[removing]`；无 `@media print`；无 `uiWaitForQuiescence` | 新断言在修复前会失败，负向对照成立 |
| 11 | 独立复跑计算样式探针（隔离 Chrome，非实施者原目录） | 0 | 卡片 `transition-property` = `opacity, transform, background-color, border-color`；`::before` 阴影、`opacity` 0→1、`z-index: -1`、仅 `opacity` 过渡；`[removing]`+hover 时 `transform` 为 `scale(0.963…)` 的离场中间值而非 `translateY(-2px)`；打印媒体下标题 `color: rgb(25, 29, 50)`、`background-image: none`、`clip: border-box` | **通过** |
| 12 | 查看修复截图（`%TEMP%\wisp-fix-evidence\card-rest.png`/`card-hover.png`） | — | 静止为中性边框与基础阴影；悬停为抬升、主色边框、阴影加深，无异常裁切 | 视觉与修复说明一致 |

## 3. 逐项修复复验

### R-001（P2）——卡片阴影过渡 → **VERIFIED**

- **代码**：`public/styles/styles-deferred.css:21-38`。卡片 `transition` 已不含 `box-shadow`（`:26`：`opacity`/`transform`/`background-color`/`border-color`）；新增 `x-peer::before`（`:28-38`）承载 `box-shadow: var(--shadow-hover)`，以 `opacity` 过渡，`pointer-events: none`、`z-index: -1`、`border-radius: inherit`；hover 只把该层 `opacity` 设为 1（`:69-71`）。
- **验证**：独立探针读到 `transition-property` 无 `box-shadow`；`::before` 静止 `opacity: 0`、悬停 `1`、`z-index: -1`；截图显示阴影仍平滑增强。
- **测试**：`card elevation and removal states stay inside the compositor budget`（`ui-accessibility.test.mjs:144`）通过；修复前 `HEAD` 含 `box-shadow 220ms` 且无 `::before`，该测试会失败。
- **结论**：AC-007 的“新过渡仅合成器友好属性”对该改动成立。

### R-002（P2）——`--ui` 门禁失败 → **VERIFIED**

- **代码**：`dev/checks/browser-loopback.mjs:1009` 新增 `uiWaitForQuiescence(context)`（字体就绪、两帧、有限动画结束/800 ms 上限）；`uiStill` 复用（`:1022`）；`uiEmptyPortion` 在 `uiRadarLayoutCost` 前显式等待（`:2261-2262`）；采样位置与 390×800 视口不变。
- **验证**：`--ui` 两次均退出 0（`0.95`、`0.91` style recalc/s）；`--ui --ui-screenshots` 退出 0（`0.00/s`）。修复前同一命令 2/2 失败（16.7/s、15.0/s）。
- **测试**：`the --ui performance sample waits for a settled page in both screenshot modes`（`:182`）通过；修复前无 `uiWaitForQuiescence`，会失败。
- **结论**：门禁不再依赖截图开关；两种模式结论一致。

### R-003（P3）——报告/计划文件范围 → **VERIFIED**

- **代码/记录**：`PROGRESS.md:21-37` 新增“候选文件范围”，按 `git diff 724683e --name-status` 列出已提交与未提交文件；`TASK.md:19` 指向该节；按审查建议保留已批准 `PLAN-001` 原文，差异与处理记录在 `FIXES` R-003。
- **核对**：`git diff 724683e --name-status` 的 21 项（16 个代码/配置 + 5 个已跟踪记录）均在表中出现；表内另列 3 个未跟踪记录（`IMPLEMENTATION-001`/`REVIEW-001`/`FIXES`），属记录完整性，`FIXES` 的“21 项”指 diff 口径。
- **观察**：表格把“diff 清单”与“未跟踪记录”合并展示，严格说表中条目多于 21；不影响可追溯性，建议下次记录时区分口径。
- **结论**：报告/计划范围缺口已闭合；`PLAN-001` 未擅自改写，符合流程。

### R-004（P3）——`[removing]` 被 hover 变换覆盖 → **VERIFIED**

- **代码**：`styles-deferred.css:64` 与 `:69` 的 hover 选择器补 `:not([removing])`，与 `:active`（`:74`）一致；`[removing]` 的 `scale(0.95)` 保留（`:39-42`）。
- **验证**：独立探针在强制 hover 后设置 `[removing]`，`transform` 为 `matrix(0.963…, 0, 0, 0.963…, 0, -0.55…)`（向 `scale(0.95)` 过渡），不是 `translateY(-2px)` 的悬停终值。
- **测试**：同一卡片测试断言 hover 与 `:active` 均排除 `[removing]`；通过。
- **结论**：离场变换优先级已修正。

### R-005（P3）——打印时渐变标题透明 → **VERIFIED**

- **代码**：`styles-main.css:483-490` 新增 `@media print`：`background-image: none`、`-webkit-background-clip`/`background-clip: border-box`、`color: var(--ink)`。
- **验证**：独立探针在打印媒体下读到 `color: rgb(25, 29, 50)`（`--ink` `#191d32`）、`background-image: none`、`clip: border-box`。
- **测试**：`the gradient title degrades to readable text when backgrounds are not painted`（`:173`）通过；修复前无该块，会失败。
- **结论**：打印/禁用背景图时标题恢复为可读前景色。

### 新增问题

- **无新增 P0/P1/P2 缺陷。**
- P3 级观察：R-003 的“21 项”与表格条目数口径不一致（见上）；新增三项回归测试是“源码形状”测试（静态正则），能防策略回退，但行为结论仍依赖浏览器门禁与实际探针；这两点不阻断。

## 4. 验收矩阵（复验后）

| 编号 | 结果 | 说明 |
| --- | --- | --- |
| AC-001 | **部分验证** | 阴影/层次变量与主题派生成立；新渐变标题、毛玻璃顶栏、toast 的渲染对比度仍未量化 |
| AC-002 | **达成** | 特性标签、`en` 键、中文包与缺键回退；浏览器夹具通过 |
| AC-003 | **达成** | 9 个 `btn-primary`、2 个 `btn-danger`；无 `:where(`；禁用态样式；`test:check` 通过 |
| AC-004 | **达成** | hover/focus-visible/active/drop/status 分离；R-004 修复了 `[removing]` 覆盖；委托测试通过 |
| AC-005 | **达成** | 字符串/persistent/typed 三种形式；`data-type` 与图标；单测覆盖 |
| AC-006 | **未达成** | `W-006` 仍 `IN_PROGRESS`；本轮未扩大完成声明 |
| AC-007 | **达成** | R-001 修复后新过渡仅 `opacity`/`transform`/颜色；reduced-motion 全局关闭动画/过渡，夹具通过 |
| AC-008 | **未达成** | `W-007` 仍 `TODO`；无 README 差异 |
| AC-009 | **达成** | `check` 0；`test:check` 147/147 |

## 5. 未验证事项与剩余风险

- 真机触屏、iOS 安全区、Safari/Firefox 的 `backdrop-filter`/`color-mix`/`:has()`/`background-clip: text`、屏幕阅读器仍未验证（与 REVIEW-001 相同）。
- 对比度仍未量化；`AC-001` 只能算结构达成。
- 修复证据的边界：卡片探针使用合成卡片 + 强制伪类，未覆盖真实对端断开的完整离场时序；打印回退以媒体模拟验证，未走真实打印到 PDF；视觉仍限 headless Chromium。
- `[removing]` 的离场在 200 ms 过渡内从悬停位移继续收敛，属既有 transition 行为，不影响优先级结论；真实设备上未见异常的证据尚缺。
- `pwa-shell-upgrade` 本次 357 次请求退出 0；未再出现实施者记录的夹具收尾不退出。

## 6. 结论

**本轮修复复审：通过。R-001～R-005 全部 `VERIFIED`，无新增 P0/P1/P2。**

**T-0018 任务：仍为有条件通过，未通过验收。**

- 理由：REVIEW-001 的两项 P2 与三项 P3 已由代码、回归测试、独立浏览器门禁与计算样式探针确认关闭；但 `AC-006`（对话框结构统一）与 `AC-008`（双语 README）仍是未实现的硬性验收项，`AC-001` 的对比度与真机/跨浏览器边界也未验证。修复通过不等于任务完成、验收、合并或发布。
- 后续条件：完成 `W-006`/`AC-006`、`W-007`/`AC-008` 后按实质交付补新的 `IMPLEMENTATION`，再做最终验收；真机视觉/对比度/安全区与 Safari/Firefox 抽查由负责人补齐。

## 7. 记录同步

- 更新：[FIXES.md](FIXES.md) R-001～R-005 状态 `FIXED_PENDING_REVIEW` → `VERIFIED`（矩阵与逐项状态）；[TASK.md](TASK.md) “最新独立审查”指向本报告；[PROGRESS.md](PROGRESS.md) 顶部复审状态与 W-010 状态同步。
- 新增：本报告。
- 未修改：任何业务源码、`SPEC-001`、`PLAN-001`、`IMPLEMENTATION-001`、`REVIEW-001`、`INDEX.md`；未提交、未推送。
- 集成/发布仍为 `NOT_MERGED / NOT_RELEASED`；审查通过不等于验收、归档或发布授权。

## 8. 下一步建议

请负责人继续 `W-006`/`W-007`（对话框结构统一与双语 README），完成后再生成新的 `IMPLEMENTATION` 并安排最终验收；验收前补做真机视觉/对比度/安全区与 Safari/Firefox 抽查，并一并确认 `REVIEW-001`/本报告记录的第 5 节剩余风险。
