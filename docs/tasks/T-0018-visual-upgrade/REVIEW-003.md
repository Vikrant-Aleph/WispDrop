# REVIEW-003 — T-0018 整体视觉与交互升级（第三轮独立审查：IMPLEMENTATION-002 与 R-006/R-007 复验）

- **任务 ID**：T-0018
- **审查轮次**：3（复审已处理问题 + 首次独立审查 IMPLEMENTATION-002）
- **审查日期**：2026-12-11（Asia/Singapore）
- **审查者**：独立审查 Agent（只读业务源码；仅更新问题台账、任务指针与本报告）
- **审查对象**：[IMPLEMENTATION-002.md](IMPLEMENTATION-002.md)（AC-006/AC-008 的实施交付）与 [FIXES.md](FIXES.md) 中待复审的 R-006/R-007；历史 [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)、[REVIEW-001.md](REVIEW-001.md)、[REVIEW-002.md](REVIEW-002.md) 作为证据保留
- **有效依据**：[SPEC-001.md](SPEC-001.md)（`APPROVED`）、[PLAN-001.md](PLAN-001.md)（`APPROVED`）、[TASK.md](TASK.md)、[PROGRESS.md](PROGRESS.md)；无更高编号草案
- **基准**：`724683e`；**候选**：`HEAD` = `7a5f3b8815244fb53183201bad9889af35507d30` 加未提交工作区差异。完整差异（`public dev/checks README.md README.en.md`，原始字节）SHA-256 = `46e0b71e5abe6f01345dc1a62e46bde77fbd7a40218bd121bd8e15e61ffc8c80`，与 `IMPLEMENTATION-002`/`TASK` 一致；当前 `public dev/checks` 差异 = `ecd14aafd506c64818e201938b69c31fae50083998ae8b59557531ac648cf412`。`FIXES` 的 `66cd0837…bd01` 是 R-006/R-007 修复时点、AC-006/AC-008 实施前的快照，不是当前候选。
- **工作区**：`D:\project\WispDrop`（单 worktree）；`master` 与 `origin/master` 同为 `7a5f3b8`；18 个已跟踪修改 + 5 个未跟踪记录（本报告后为 6）；未提交、未推送。
- **关联历史**：REVIEW-001（R-001～R-005 首发现）、REVIEW-002（R-001～R-005 `VERIFIED`；R-006/R-007 以 P3 观察提出并随后在 FIXES 正式编号）。

> 本审查只读业务源码：未修改 `public/`、`dev/`、`README*` 或历史 `SPEC`/`PLAN`/`IMPLEMENTATION`/`REVIEW`；仅把 `FIXES` R-006/R-007 标为 `VERIFIED`、同步 `TASK`/`PROGRESS` 指针并新增本报告。视觉证据限本机隔离 headless Chromium；未访问生产系统、未读取宿主剪贴板。

## 1. 范围与证据核对

- 版本与指针：`SPEC-001`/`PLAN-001` 仍为唯一 `APPROVED` 版本；`IMPLEMENTATION-002` 是本轮实质交付，`IMPLEMENTATION-001` 保留历史 UI 候选；`REVIEW-001`/`REVIEW-002` 未被改写（mtime 与本报告核对一致）。
- 候选覆盖：`git diff 724683e --name-status` 共 24 项（19 个产品、测试、配置及根文档 + 5 个已跟踪任务记录），与 `PROGRESS.md:24-35` 的“口径一”一致；未跟踪记录 5 个（`PROGRESS.md:37-42`），本报告新增后为 6。
- R-006/R-007 是 REVIEW-002 “新增问题”里的两项 P3 观察，实施者在 FIXES 中正式编号并保留原文；本轮按稳定 ID 复验，不另建并行编号。
- 本轮代码增量集中在：[index.html](../../../public/index.html) 十个对话框的结构、[styles-deferred.css](../../../public/styles/styles-deferred.css) 的共享标题/操作区样式、双语 [README.md](../../../README.md)/[README.en.md](../../../README.en.md)、[readme-locales.test.mjs](../../../dev/checks/readme-locales.test.mjs) 的结构测试、[browser-loopback.mjs](../../../dev/checks/browser-loopback.mjs) 的计算样式/对话框几何断言、壳世代 `.2 → .3`。未改业务脚本逻辑（`public/scripts/*` 的差异仍来自 REVIEW-001 之前的 `type` 字段修复）。
- 记录缺口检查：`IMPLEMENTATION-002` 已覆盖 AC-006/AC-008 的实际改动、验证与边界；R-006/R-007 属局部修复，按协议记入 `FIXES`，不要求重复 `IMPLEMENTATION`；本轮未发现需要新建实施报告的未记录重大变更。

## 2. 实际验证记录

环境：Windows，Node `v24.18.0`，npm `11.16.0`，Chrome `158.0.8127.108`；全部为回环/本机隔离夹具，无外部网络。

| # | 命令 / 检查 | 退出码 | 实际结果 | 结论 |
| --- | --- | --- | --- | --- |
| 1 | `git diff --binary HEAD -- public dev/checks README.md README.en.md` → SHA-256 | 0 | `46e0b71e…8c80` | 与 IMPLEMENTATION-002/TASK 一致 |
| 2 | `git diff --binary HEAD -- public dev/checks` → SHA-256 | 0 | `ecd14aaf…f412` | 当前 UI/测试差异；66cd 为历史快照 |
| 3 | `git diff 724683e --name-status` | 0 | 24 项（19 + 5 记录） | 与 PROGRESS 口径一一致 |
| 4 | `npm run check` | 0 | 31 JS、56 JSON、170 资源引用、114 i18n 绑定；0 问题 | **通过** |
| 5 | `npm run test:check` | 0 | `tests 149 / pass 149 / fail 0`（约 9.5 s） | **通过**（较 REVIEW-002 +2） |
| 6 | `node --test dev/checks/readme-locales.test.mjs` | 0 | 5/5；新增“结构/占位/Mermaid/Docker”测试通过 | **通过** |
| 7 | `node --test dev/checks/ui-accessibility.test.mjs dev/checks/receive-ui.test.mjs dev/checks/opfs-download-worker.test.mjs` | 0 | 51/51，含十个对话框结构测试与三项回归 | **通过** |
| 8 | `git diff --check` | 0 | 无空白错误 | **通过** |
| 9 | `node dev/checks/browser-loopback.mjs --ui --browser <Chrome>` | 0 | 24.4 s；雷达 `0 layout / 1 style`（`0.93/s`，预算 10/s）；`PASS: computed styles…`；分享/剪贴板与 320 RTL 房间断言通过；配对、房间、文件、文字、键盘、8 宽度矩阵通过 | **通过** |
| 10 | `node dev/checks/browser-loopback.mjs --ui --ui-screenshots --browser <Chrome>` | 0 | 38.3 s；`0 layout / 0 style recalc`；全部用例 PASS，截图目录由夹具打印 | **通过** |
| 11 | `node dev/checks/pwa-shell-upgrade.mjs --old-ref 724683e --browser <Chrome>` | 0 | 353 次夹具请求；`.1 → .3` 升级、旧窗口保留、`.3` 预缓存 35 项、离线壳、私有查询回退、门控回滚通过 | **通过** |
| 12 | `GET http://127.0.0.1:3000/` | 200 | `data-shell-generation="1.12.4-wispdrop.3"` | 预览供应当前候选 |
| 13 | 查看报告列出的截图（`%TEMP%\wispdrop-ui-evidence-gBVteL`） | — | 分享确认、剪贴板、320 阿语房间、受收文件对话框均存在且与报告描述一致 | 证据可访问 |
| 14 | 负向对照（`git show HEAD:`） | — | `HEAD` 的对话框仍是 `.row`/`.btn-row` 旧结构，README 仍是旧目录；新静态断言会失败；`HEAD` 无 `uiWaitForQuiescence`、无 `::before` 抬升层、无打印回退 | 负向对照成立 |

实施报告记录的 `149/149`、`5/5`、`51/51`、`24.4 s`、`0.92 style recalc/s`、`38.7 s`、`.3` 预览均与本次实测吻合；`355` 次请求实测为 `353`，属夹具计数波动，不构成缺陷。

## 3. 历史问题复验

| ID | 状态 | 证据 |
| --- | --- | --- |
| R-001～R-005 | **维持 VERIFIED** | REVIEW-002 已逐项独立复验；本轮未回退相关代码。R-001/R-005 另由新增浏览器计算样式断言持续守卫（见 R-007） |
| R-006（P3，记录口径） | **VERIFIED** | `PROGRESS.md:22-46` 拆成口径一（当前 diff 24 项：19 + 5 记录）与口径二（未跟踪记录）；本轮 `git diff 724683e --name-status` 实测 24 项，与口径一一致。`FIXES` 本条写的“21 项”是 R-006 修复时点（AC 实施前）的快照，已由 PROGRESS 的 24 项更新；属历史计数，不是当前错误 |
| R-007（P3，行为证据） | **VERIFIED** | `browser-loopback.mjs:2329-2361` 在真实连接对端上读取卡片/`::before`/打印媒体计算样式；本次 `--ui` 与 `--ui --ui-screenshots` 均输出 `PASS: computed styles: card transition "opacity, transform, background-color, border-color" without box-shadow, elevation layer opacity-only; printed title rgb(25, 29, 50) with no background image` 并退出 0。静态源码断言保留为快速守卫 |

`FIXES` 无 `REJECTED`/`DEFERRED` 项；R-006/R-007 的“核实属实”与修复位置经代码核对成立。

## 4. IMPLEMENTATION-002（AC-006/AC-008）独立审查

### 4.1 AC-006 对话框一致性

- **结构**：十个 `x-dialog` 全部以 `.dialog-header`（首子元素）开始、以直承按钮的 `.dialog-actions`（末子元素）结束；标题 `aria-labelledby` 指向带 `dialog-title` 的 `h2`，`.dialog-title` 居中；标题区下分隔线、操作区上分隔线由共享样式提供。静态测试 [ui-accessibility.test.mjs:105](../../../dev/checks/ui-accessibility.test.mjs#L105) 逐对话框断言了 ID 顺序、按钮顺序、`role="dialog"`/`aria-modal`、表单包裹与关闭按钮 `type="button"`；10/10 通过。
- **视觉顺序**：主按钮在 DOM 最后；浏览器 `uiModal`（[browser-loopback.mjs:1230](../../../dev/checks/browser-loopback.mjs#L1230)）按真实 `direction` 检查主按钮到达逻辑内联末端，并检查无横向溢出、按钮可达/不被遮挡。本次在语言、配对、房间（1440 与 320 阿语）、配对管理、收件请求/结果、分享确认、剪贴板对话框上均通过。
- **行为保持**：`index.html` 差异只改结构与顺序；按钮 ID、`close`、`type="submit"`、`disabled`、`autofocus`、表单 `action="#"` 与提交语义均保留；`public/scripts/*` 本轮无新增差异。真实配对、加入/保留房间、文件接收（SHA-256）、文字往返、分享模式、剪贴板对话框打开/关闭、键盘焦点恢复均在浏览器夹具中通过。
- **RTL/窄屏**：320px 阿语房间对话框的主按钮 Join 位于逻辑末端（左侧），关闭对话框不退出房间；操作区在 320px 换行成多行，Join 需在对话框内滚动到达。夹具逐个动作 `scrollIntoView` 并断言可达；报告已披露该行为。
- **结论**：AC-006 达成；未发现功能回归。

### 4.2 AC-008 双语 README

- 两份 README 均为 136 行、同一章节顺序：特性、快速开始（含使用步骤）、相比 PairDrop、架构图、浏览器支持、隐私与安全、自部署（本地/Docker/对外）、参与和反馈、许可证、项目来源；顶部保留明暗主题截图文本占位与状态锚点。新增 [readme-locales.test.mjs:42](../../../dev/checks/readme-locales.test.mjs#L42) 断言章节顺序、占位、特性列表、快速开始步骤、Mermaid、Docker 命令；5/5 通过。
- 本地链接目标全部存在；中英本地目标集合（除各自指南外）一致；指南语言互链测试通过。PairDrop 1.11.3 的比较基线、GPL-3.0-only、上游溯源和第三方声明均保留；未出现 `beta`、`buymeacoffee` 或错误仓库链接。
- 新增内容中需核实的事实：四个 STUN 端点与 `rtc_config.default.json`/`Dockerfile` 一致；直接 Node/默认 Compose 的单 STUN 与 `server/index.js` 默认一致；NAT 标签与 `ice-probe.js` 的 `NAT4-like`/`STUN blocked`/`unknown` 且不显示 `cone-like` 一致；README 锚点（`#specify-stunturn-servers`、`#websocket-fallback-for-vpn`、`#built-in-stun-list-ice-diagnostics-and-nat-heuristic`、`#公开网站发布前核对`）对应标题均存在。
- **未验证**：Mermaid 图未在 GitHub/本地渲染器实际渲染（语法为标准 `flowchart LR` + 双向标签）；未发起网络访问核验外部链接。
- **结论**：AC-008 达成；截图仍为占位，未表述为实拍。

### 4.3 壳世代 `.3` 与测试

- `data-shell-generation`/`cacheVersion`/资源查询串/断言均同步为 `1.12.4-wispdrop.3`；`check-project`、`icon-assets`、`opfs-download-worker`、`swLogPrivacy` 与 PWA 升级夹具一致。仅改世代字面值，未改缓存键规则、预缓存分层或路由。
- 新增/加强的测试真实可失败：十个对话框结构测试在 `HEAD` 旧结构上会失败；README 结构测试在旧目录上会失败；R-007 计算样式断言在 `HEAD` 无 `::before`/打印回退/旧过渡上会失败。未发现删除或削弱既有断言。
- CI（`engineering-checks.yml`）仍只跑 `check`/`test:check`；浏览器夹具为本机手动门禁，与前几轮一致。

## 5. 新增发现与观察

- **无新增 P0/P1/P2 缺陷。**
- **P3/验证边界观察（不新增编号，不阻断）**：
  1. `FIXES` 的 R-006 “21 项”与候选标识 `66cd…` 是 R-006/R-007 修复时点快照；当前候选为 `46e0…`（完整）/`ecd14aaf…`（UI+测试），PROGRESS 已按 24 项更新。建议台账补一行当前候选指针，避免跨记录误读。
  2. 320px 阿语房间操作区换行后主按钮 Join 在首屏下方，需要滚动；报告已披露、夹具验证可达。若追求首屏可见，可作为后续 UX 待办。
  3. Mermaid 未实际渲染；`.2 → .3` 升级路径未单独测试（PWA 门禁为 `.1 → .3`，机制相同）。
  4. `[removing]` 与 hover 的组合仍只在一次性强制伪类探针中观察，未进入可重复门禁（报告已披露）。
  5. AC-001 的渲染对比度、真机触屏/安全区、Safari/Firefox 与屏幕阅读器仍属最终验收的人工确认范围。

## 6. 验收矩阵

| 编号 | 结果 | 说明 |
| --- | --- | --- |
| AC-001 | **部分验证（结构/令牌达成）** | 深浅主题变量、`ui-accessibility` 对比度令牌测试、截图均通过；渲染对比度未量化，按 SPEC §6 由负责人最终验收确认 |
| AC-002 | **达成** | 三标签、默认语言键、中文包与缺键回退；浏览器夹具 |
| AC-003 | **达成** | 显式 `btn-primary`/`btn-danger`；`:where()` 已移除；禁用态 |
| AC-004 | **达成** | 卡片状态规则；R-004 修复维持；委托测试 |
| AC-005 | **达成** | 类型化 `notify-user`、`data-type`、图标与兼容单测 |
| AC-006 | **达成** | 十个对话框统一结构；静态 + 浏览器几何 + 真实流程；IDs/属性/提交语义保留 |
| AC-007 | **达成** | 合成器友好过渡；reduced-motion；R-001 修复 |
| AC-008 | **达成** | 双语新结构、占位、Mermaid、比较、隐私/自部署/许可；`readme-locales` 5/5 |
| AC-009 | **达成** | `check` 0；`test:check` 149/149 |

## 7. 未验证事项与剩余风险

- AC-001 渲染对比度未量化；真机触屏、iOS 安全区、Safari/Firefox 的 `backdrop-filter`/`color-mix`/`:has()`/`background-clip: text`、屏幕阅读器未验证；Mermaid 未实际渲染；真实打印到 PDF 未走。
- 320px 阿语房间操作区需滚动；`[removing]`+hover 组合仍只有探针证据；`.2 → .3` 升级路径未单独夹具。
- 未访问生产服务、未读取宿主剪贴板、未构建 Docker（本轮未改容器配置）；无新增依赖或构建步骤。

## 8. 结论

**通过（本轮独立复审）；审查循环可以结束。**

- R-001～R-007 全部 `VERIFIED`；AC-006/AC-008 已实施并由静态测试、浏览器几何断言、真实配对/房间/文件/文字/分享/剪贴板流程与 README 夹具独立确认；AC-009 门禁通过；无 P0/P1/P2。
- 剩余事项是**最终验收的人工确认**（AC-001 渲染对比度、真机/跨浏览器/屏幕阅读器）与第 5 节 P3 观察的后续取舍，不是本轮代码缺陷，也不要求新一轮实现审查。
- 本审查不构成需求变更、合并、推送或发布授权；`T-0018` 仍未完成最终验收、归档或集成。

## 9. 记录同步

- 更新：[FIXES.md](FIXES.md) R-006/R-007 状态 → `VERIFIED`，补当前候选指针与本轮复审说明；[TASK.md](TASK.md) 最新独立审查 → 本报告；[PROGRESS.md](PROGRESS.md) 复审状态与 W-011 → `DONE`。
- 新增：本报告。
- 未修改：任何业务源码、`SPEC-001`、`PLAN-001`、`IMPLEMENTATION-001/002`、`REVIEW-001/002`、`INDEX.md`；未提交、未推送。

## 10. 下一步建议

请负责人按当前候选（`46e0b71e…8c80`）办理最终验收：打开本机预览与两份 README，补做真机/触屏、Safari/Firefox、屏幕阅读器和 AC-001 渲染对比度确认，并对第 5 节的 P3 观察（320px 操作区、Mermaid 渲染、`.2 → .3` 升级）决定是否作为后续待办；确认后按项目流程验收、归档，未经授权不合并或发布。
