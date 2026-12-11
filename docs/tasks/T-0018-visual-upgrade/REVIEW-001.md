# REVIEW-001 — T-0018 整体视觉与交互升级（第一轮独立审查）

- **任务 ID**：T-0018
- **审查轮次**：1
- **审查日期**：2026-12-11（Asia/Singapore）
- **审查者**：独立审查 Agent（只读；仅新增本报告与同步 `TASK.md` 的审查指针）
- **审查对象**：[IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)（首次实施报告；仅绑定本轮 UI 候选，不声称完整任务交付）
- **有效依据**：[TASK.md](TASK.md)、[SPEC-001.md](SPEC-001.md)（`APPROVED`，无更高编号草案）、[PLAN-001.md](PLAN-001.md)（`APPROVED`）、[PROGRESS.md](PROGRESS.md)、[任务索引](../INDEX.md)
- **基准**：`724683e`
- **候选**：`HEAD` = `7a5f3b8815244fb53183201bad9889af35507d30`，**加未提交工作区差异**（14 个已跟踪文件修改 + 未跟踪的实施报告）。`git diff --binary HEAD -- public dev/checks` 的 SHA-256 独立复算为 `fda9c5db8fb7dbbe9a5ec119f5b4bef15702ea97458b1a3afd7056af9494e977`，与实施报告一致。
- **工作区**：`D:\project\WispDrop`（`git worktree list` 仅此一处）；`master` 与 `origin/master` 指向同一提交 `7a5f3b8`；`reflog` 显示该提交于 2026-12-11 00:34:04（+08:00）推送。**未提交差异未推送**，`PROGRESS` 的“本轮未推送”只覆盖这部分差异，不覆盖已推送的 W-001～W-006 提交。
- **关联历史**：无（T-0018 首次独立审查）。

> 本审查只读：未修改业务源码、未改写 `SPEC`/`PLAN`/`IMPLEMENTATION`/历史记录，未提交或推送。视觉判断以本机隔离 headless Chromium 的截图与本机预览为限，不代表手机真机、Safari/Firefox、屏幕阅读器或公网环境。

## 1. 范围与证据核对

### 1.1 恢复顺序与版本指针

按 `AGENTS.md` → `INDEX.md` → `TASK.md` → `SPEC-001` → `PROGRESS`/`PLAN-001` → `IMPLEMENTATION-001` → 真实代码/差异/命令结果核对：

- 任务目录内只有 `SPEC-001`、`PLAN-001`，均为 `APPROVED`；没有把编号更大的未批准草案当作基准。
- `TASK.md` 的基准（`724683e`）、候选（`7a5f3b8` + 本地差异）、有效实施报告（`IMPLEMENTATION-001`）与实际 Git 状态一致。
- `PROGRESS` 的工作项状态与提交链（`ed499f1`、`108ba1f`、`1b9fcd0`、`b594a99`、`c5cd937`、`1dfe56d`、`7a5f3b8`）与 `git log` 一致；`W-006`/`W-007` 确认未完成，`IMPLEMENTATION-001` 也明确没有宣称完成。
- `INDEX.md` 已将 T-0018 列为当前活动任务，下一编号 `T-0019`；本次不改索引。

### 1.2 候选范围（未提交差异标识）

已跟踪修改：`dev/checks/browser-loopback.mjs`、`dev/checks/icon-assets.test.mjs`、`dev/checks/opfs-download-worker.test.mjs`、`docs/tasks/INDEX.md`、`docs/tasks/T-0018-visual-upgrade/{PROGRESS,TASK}.md`、`public/index.html`、`public/lang/{en,zh-CN,zh-HK,zh-TW}.json`、`public/service-worker.js`、`public/styles/{styles-main,styles-deferred}.css`。未跟踪：`docs/tasks/T-0018-visual-upgrade/IMPLEMENTATION-001.md`。

候选相对基准 `724683e` 的完整代码差异还包括已提交的 `dev/checks/ui-accessibility.test.mjs` 与 `public/scripts/{ui,ui-main,network}.js`（见 7.3）。实施报告的内容哈希只覆盖工作区差异，不覆盖已提交提交链，这一区分本身成立。

### 1.3 报告与实际代码的一致性（独立核对结论）

| 报告声明 | 独立核对结果 |
| --- | --- |
| 候选哈希 `fda9c5db…` | **一致**（原始字节重定向后复算） |
| `npm run check` 0 问题；`test:check` 144/144 | **一致**（本次复跑） |
| 收发/OPFS 补测 27/27 | **一致**（本次复跑） |
| 浏览器全套（`--ui --ui-screenshots`）退出 0、雷达 0.50/0.16 px、320–1920 矩阵、配对/房间、64 KiB 哈希 | **一致**（本次两次复跑均退出 0，数值与报告相符） |
| PWA 壳升级夹具“最后完整退出 0；最终候选复跑未退出” | **本次独立复跑退出 0**（353 次夹具请求，六阶段 PASS + 无门控信息行），该验证缺口可视为已闭合 |
| 本机预览 200 并供应候选世代 | **一致**（`http://127.0.0.1:3000/` 返回 200，`data-shell-generation="1.12.4-wispdrop.2"`） |
| “`--ui` 浏览器全套时序失败已消除” | **不完全成立**：仅带 `--ui-screenshots` 时稳定通过；不带截图时稳定失败（见 R-002） |

### 1.4 待确认事项

- W-001～W-006 的逐项推送发生在 2026-12-10 23:40 至 2026-12-11 00:34；`TASK.md` 记录的“改为全部完成后统一推送”与这些已推送提交的先后关系无法从仓库判定。**待负责人确认**，不影响本轮只读结论。
- 实施者记录的 `pwa-shell-upgrade` 夹具“收尾不退出”本次未复现（两次独立运行均正常退出）；原因**待确认**，按环境波动记录。

## 2. 实际验证记录

环境：Windows，Node `v24.18.0`，npm `11.16.0`，Chrome `158.0.8127.108`；全部为回环/本机隔离夹具，无外部网络、无生产服务。

| # | 命令 / 检查 | 退出码 | 实际结果 | 结论 |
| --- | --- | --- | --- | --- |
| 1 | `git status --short --branch --untracked-files=all`、`git worktree list`、`git rev-parse HEAD` | 0 | 14 改 + 1 未跟踪；单 worktree；`7a5f3b8`；`master...origin/master` 同步 | 候选状态确认 |
| 2 | `git diff --binary HEAD -- public dev/checks` → SHA-256 | 0 | `fda9c5db…e977` | 与报告一致 |
| 3 | `npm run check` | 0 | 31 JS、56 JSON、170 资源引用、114 i18n 绑定；0 问题 | **通过** |
| 4 | `npm run test:check` | 0 | `tests 144 / pass 144 / fail 0`（约 6.1 s） | **通过** |
| 5 | `node --test dev/checks/opfs-download-worker.test.mjs dev/checks/receive-ui.test.mjs` | 0 | 27/27 | **通过** |
| 6 | `node dev/checks/browser-loopback.mjs --ui --browser <Chrome>`（两次） | **1 / 1** | 均停在 `uiRadarLayoutCost`：`the decoration must not recalculate style every frame: 16.7/s`、`15.0/s`（预算 10/s），栈 `browser-loopback.mjs:902` ← `:2251` | **失败（可复现）** → R-002 |
| 7 | `node dev/checks/browser-loopback.mjs --ui --ui-screenshots --browser <Chrome>`（两次） | 0 / 0 | 38.8 s / 35.3 s；`running 0 layout(s)/0 style recalc(s)`；玻璃顶栏、雷达、安装、配对/房间、键盘、双向文字、64 KiB 哈希全部 PASS | **通过** |
| 8 | `node dev/checks/pwa-shell-upgrade.mjs --old-ref 724683e --browser <Chrome>` | 0 | 353 次夹具请求；安装 `1.12.4-wispdrop.1` → 等待升级 → `1.12.4-wispdrop.2` 预缓存 35 项、旧窗口保留、私有查询回退、离线壳、门控回滚、无门控 info | **通过** |
| 9 | `git diff --check` | 0 | 无空白错误（仅 LF/CRLF 提示） | **通过** |
| 10 | `GET http://127.0.0.1:3000/` | 200 | 65000 字节；`data-shell-generation="1.12.4-wispdrop.2"` | 预览供应候选 |
| 11 | `:where(` 检索 `public/` | — | 无匹配 | AC-003 静态成立 |
| 12 | 截图检查（报告证据目录与本轮 `wispdrop-ui-evidence-*`） | — | 深浅滚动毛玻璃、深色 390 首页、320×360 语言列表与报告描述一致；浅色 1440 首页无明显溢出 | 视觉与证据一致 |

说明：#6 与 #7 使用同一候选、同一浏览器与同一 Node，差异只在 `--ui-screenshots`；这是 R-002 的关键证据，不是零散的环境噪声。`uiStill` 在未开启截图时直接返回（`browser-loopback.mjs:1005`），而成本采样被移到 `uiStill('radar-390-light-offline')` 之后、两次 `uiRadarSettle` 之前（`:2251`），因此不带截图时采样落在页面有限动画/过渡尚未收敛的窗口内。

## 3. 需求与功能审查

### 3.1 交付内容核对

- **首屏视觉与特性标签**：`public/index.html:123-131` 新增 3 个 `li`，`en.json` 有对应键，`zh-CN/zh-TW/zh-HK` 补齐；缺键回退默认语言由 `public/scripts/localization.js:251-256` 保证。浏览器夹具断言了中文标签与 `fr` 英文回退，**成立**。
- **顶栏**：`styles-main.css:303-335` 改成 `position: sticky`、文档宽度内边距与 `@supports` 毛玻璃；不支持滤镜时保留实色背景；窄屏菜单用 `max-width: calc(100% - 2 * var(--gutter))` 限宽。浏览器夹具用真实滚动验证了吸顶、宽度、blur 与无横向溢出，**成立**。
- **主操作/危险操作**：`:where()` 列表已从 `public/` 移除；`public/index.html` 中 9 个 `btn-primary`（1 个首屏 + 8 个对话框）与 2 个 `btn-danger`；`x-paper` 旧主按钮规则收敛为边框色，渐变由主样式表复用；`.btn[disabled]`（`styles-main.css:262-268`）以更高特异性重置背景与阴影，禁用态仍可辨识，**成立**。
- **卡片状态**：`styles-deferred.css:21`、`47-62` 提供 hover 抬升/阴影、`:active` 缩放、`:focus-visible` 边框；`[status]`/`[drop]` 排除在 hover/active 外，事件委托单测通过，**成立**（`[removing]` 的一处覆盖见 R-004）。
- **通知类型**：`ui.js` 的 `Toast.icons` 与 `_onNotify` 支持字符串、`{message, persistent}` 和 `type`，未知类型回退 `info`；图标 symbol、`data-type` 与语义色齐备；新增单测通过，**成立**。`ui.js`/`ui-main.js`/`network.js` 的真实调用点只是把既有文案附上类型，未改业务分支。
- **对话框一致性**：仅遮罩模糊与面板描边调整；标题区/按钮区的结构统一未完成（`W-006` `IN_PROGRESS`），**未达成**。
- **微交互**：首屏入场、按钮扫光、卡片过渡、对话框遮罩；`prefers-reduced-motion` 下全局关闭动画/过渡，浏览器夹具验证了雷达静态帧与交互，**大部分成立**（`box-shadow` 过渡见 R-001）。
- **README**：`git diff 724683e` 无 README 变更；`readme-locales` 通过只说明旧结构未坏，**未达成** `AC-008`。
- **缓存世代**：`public/index.html` 与 `public/service-worker.js` 同步为 `1.12.4-wispdrop.2`，`pwa-shell-upgrade` 独立复跑退出 0，**成立**。

### 3.2 验收矩阵

| 编号 | 标准（摘要） | 结果 | 证据与说明 |
| --- | --- | --- | --- |
| AC-001 | 深浅主题新增阴影/层次变量；对比度不低于基准 | **部分验证** | `--shadow-raised`/`--shadow-hover` 在浅色、深色自动、深色显式三处均定义（`styles-main.css:34-35/81-82/114-115`）；新 `--brand-gradient`/`--glass`/`--grid-line` 由主题变量派生。对比度未量化测量（见第 8 节） |
| AC-002 | hero 下 3 个特性标签，键在 `en.json`，其他语言回退 | **达成** | 首页结构、`en.json`、三个中文包；回退路径 `localization.js:251-256`；浏览器夹具断言中文标签与 `fr` 回退 |
| AC-003 | 主操作显式类；`:where()` 移除；禁用主按钮仍呈禁用样式 | **达成** | 9 个 `btn-primary`、2 个 `btn-danger`；`public/` 无 `:where(`；`.btn[disabled]` 重置；`test:check` 通过 |
| AC-004 | 卡片 hover/focus-visible/active/drop/status 规则存在且互不覆盖；委托守卫通过 | **达成** | 四条状态规则分离；`[removing]` 与 hover 的冲突见 R-004（不属于 AC-004 列举状态，但属卡片视觉缺陷） |
| AC-005 | `notify-user` 三种调用形式；toast 带 `data-type` 且图标随类型；新增单测 | **达成** | `Toast.icons`/`_onNotify`；新测试覆盖字符串、persistent、四种类型、未知类型回退与 symbol 存在性；旧实现无 `dataset`/`href` 逻辑，测试在旧代码上会失败（负向对照成立） |
| AC-006 | 所有对话框标题区与按钮区同一结构 | **未达成** | `W-006` `IN_PROGRESS`；本轮只有遮罩/面板样式；报告已声明不宣称完成 |
| AC-007 | 新过渡仅用合成器友好属性；reduced-motion 下无动画 | **部分达成** | reduced-motion 由全局规则与对话框遮罩覆盖，夹具通过；卡片新增 `box-shadow 220ms` 过渡不属合成器友好属性（R-001） |
| AC-008 | README 双语新结构就位，`readme-locales` 通过 | **未达成** | 无 README 差异；`W-007` 仍为 `TODO` |
| AC-009 | `npm run check`、`npm run test:check` 通过 | **达成** | 0 问题；144/144 |

### 3.3 行为、兼容与边界

- **旧调用兼容**：Toast 对字符串与 `{message, persistent}` 保持原行为，新字段可选；`error` 不改变播报区（`role="status"`）以外行为。单测覆盖。
- **i18n 回退**：新键只在 `en` 与三个中文包；其他语言走既有回退；浏览器夹具在 `fr` 下验证了英文回退，没有把缺键当错误处理。
- **禁用/键盘**：主按钮禁用时仍是中性底与无阴影；对话框键盘焦点、提交语义、按钮 id 与 `close` 属性未变（测试与浏览器夹具通过）。
- **雷达**：波纹透明度、8 圈动画、固定定位与锚定写入机制未被本轮改动；新增的 `.radar-core::after` 是静态装饰环。首屏 0.50 px、首设备 0.16 px、离开 0.20 px 均在本机复现。
- **缓存/升级**：世代同步与升级路径独立验证通过；`manifest.json`/路由/预缓存分层未改。
- **视觉边界**：headless 截图只能证明桌面 Chromium 的 CSS 视口表现；触屏、iOS 安全区、Safari/Firefox 的 `backdrop-filter`/`color-mix`/`:has()` 表现未验（第 8 节）。

## 4. 架构与维护性审查

- 样式仍按 `SPEC-001` 约定分置 `styles-main.css`（首屏/全局）与 `styles-deferred.css`（卡片/对话框），没有新增文件或构建步骤；依赖方向未变。
- 新语义色全部由既有 `--primary`/`--teal`/`--warning`/`--danger`/`--surface` 派生，未引入新色板；`--brand-gradient`/`--glass`/`--grid-line` 放在 `:root` 并引用主题变量，深浅主题自动跟随，这一处抽象有真实收益。
- 顶栏用“文档宽度 + 计算内边距”代替 `vw`，并用 `@supports` 做渐进增强；雷达动画只作用于 `#center` 的兄弟节点（`.hero`/`.quick-actions`），注释说明了“不能在雷达祖先上创建变换定位上下文”的不可见约束，设计可检验。
- Toast 的类型映射集中在 `Toast.icons`，`_onNotify` 单点消费；调用点只加字段，没有复制业务规则。卡片状态集中在 `x-peer` 规则，未引入 JS。
- 已知的维护性缺口在记录层而非代码层：`PLAN-001` 的文件范围与 `IMPLEMENTATION-001` 的实施范围没有覆盖已提交的 `network.js`/`ui-main.js` 调用点（R-003）。

## 5. 正确性、安全与稳定性审查

- 未触碰 `server/`、信令、传输、存储、SW 路由与隐私策略；`notify-user` 只是事件负载从字符串扩展为对象，未改变鉴权、数据访问边界或网络行为。
- 未新增依赖、外链、凭据或日志内容；截图与夹具均为本机回环，没有写入真实用户数据。
- 稳定性关注点集中在验证工具：`--ui` 模式的性能采样不稳定（R-002）；对话框遮罩 `backdrop-filter: blur(6px)` 与吸顶栏毛玻璃在低端移动设备上的滚动/绘制成本**未测量**（第 8 节风险，不列为已证实缺陷）。
- 未发现 P0/P1。

## 6. 测试与工程审查

- `npm run test:check` 的 144 项覆盖：新增 Toast 类型测试是行为级测试，使用真实 `ui.js` 与隔离上下文，断言 `data-type`、`href`、播报文本、持久提示不排定隐藏、未知类型回退与四个 symbol 存在；旧实现无这些逻辑，测试会失败，负向对照成立。
- `browser-loopback` 新增 `uiGlassHeaderPortion`（真实滚动、吸顶、无溢出、blur、中文标签、雷达同心）与语言列表 `spilledLabels` 断言，属于加强；`uiInstallPortion` 把“视口恢复 + 帮助隐藏”合并进 `waitFor`，失败仍会超时抛出，覆盖未削弱，只是错误信息不如独立断言具体（观察，不单列问题）。
- 未发现删除旧断言、跳过测试或削弱门禁；生成令牌相关的 `icon-assets`/`opfs-download-worker`/`swLogPrivacy` 断言随世代同步，属必要更新。
- CI（`.github/workflows/engineering-checks.yml`）只跑 `test:check` 与 `check`；浏览器 UI/性能门禁仍是本机手动验证，R-002 因此不会被 CI 捕获。该边界与项目现状一致，但使 `--ui` 失败更值得修复。

## 7. 发现清单

### R-001 — 卡片新增 `box-shadow` 过渡，不满足“仅合成器友好属性”的验收标准（P2）

- **位置**：`public/styles/styles-deferred.css:21`（`x-peer` 的 `transition`），配合 `:47-53` 的 hover 阴影变化。
- **触发条件**：支持 hover 的指针设备悬停任意设备卡片。
- **实际结果**：`box-shadow` 在 220 ms 内插值，属绘制属性，不是 `opacity`/`transform`/颜色类属性。
- **预期行为**：`REQ-007`/`AC-007` 要求“新过渡仅用合成器友好属性”；`PLAN-001` §3.4 也限定 `opacity`/`transform`/颜色。
- **影响**：低；每帧额外绘制，低端设备悬停时可能有轻微卡顿；同时使 AC-007 不能判为完全达成。
- **证据**：上述 CSS 行；`styles-main.css` 中按钮过渡已改为只保留颜色/阴影的静态变化，卡片却新增了阴影过渡。
- **根因线索**：实现时把“悬停有阴影变化”与“过渡列表”一并加上，未按 REQ-007 过滤 `box-shadow`。
- **最小修复建议**：从 `transition` 列表移除 `box-shadow`（阴影即时切换），或把阴影放在伪元素上只过渡 `opacity`；若坚持保留，须由有权用户明确修订 `AC-007`，实施者不应单方面改验收标准。
- **复验方法**：`git grep "box-shadow 220ms" -- public/styles` 为空；悬停截图；`npm run test:check`。

### R-002 — `--ui` 浏览器门禁稳定失败；性能采样依赖截图开关（P2）

- **位置**：`dev/checks/browser-loopback.mjs:2251`（成本采样位置）、`:902`（`stylePerSecond` 断言）、`:1004-1005`（`uiStill` 未开截图直接 return）。
- **触发条件**：`node dev/checks/browser-loopback.mjs --ui --browser <Chrome>`（文档声明的有效用法，不带 `--ui-screenshots`）。
- **实际结果**：两次独立运行均在 `uiRadarLayoutCost` 失败：`the decoration must not recalculate style every frame: 16.7/s`、`15.0/s`（预算 10/s），退出码 1；同一候选带 `--ui-screenshots` 两次均退出 0（`0.00 style recalc/s`）。
- **预期行为**：证据截图是可选项，性能采样不应因是否截图而改变结论；`--ui` 应稳定通过或给出可解释的确定性失败。
- **影响**：这是本轮唯一能自动检查视觉/雷达行为的门禁；其失败会与真实回归混淆，也会让“最终全套退出 0”的结论依赖一个不相关的开关。不直接影响用户。
- **证据**：本报告第 2 节 #6/#7；失败栈均指向 `:2251`；候选的工作区差异把采样从两次 `uiRadarSettle` 之后移到之前，而 `uiStill` 在无截图时不做字体/有限动画收敛等待。
- **根因线索**：采样提前到 `uiStill('radar-390-light-offline')` 之后立即执行，离线提示的有限动画/过渡尚未结束；带截图时 `uiStill` 的等待恰好完成收敛，掩盖了问题。
- **最小修复建议**：把采样恢复到两次 settle 之后，或在采样前显式等待与 `uiStill` 相同的收敛条件（`document.fonts.ready`、两帧 `requestAnimationFrame`、有限动画结束或短延时）；两种模式都记录一次干净运行。
- **复验方法**：分别运行 `--ui` 与 `--ui --ui-screenshots`，均退出 0，并记录 `style recalc/s`；在报告中同时给出两次运行。

### R-003 — 实施报告/计划的文件范围与已提交候选不一致（P3）

- **位置**：`PLAN-001.md:11-20`（影响范围明确“不涉及 `network.js`”）、`IMPLEMENTATION-001.md:4-13`（只描述工作区差异）、`public/scripts/network.js`（5 处）、`public/scripts/ui-main.js`（2 处）、`public/scripts/ui.js`（类型接入）。
- **触发条件**：按报告重建候选或核对“业务/配对/传输是否变化”。
- **实际结果**：`IMPLEMENTATION-001` 绑定 `7a5f3b8`，但实施范围只覆盖本地工作区差异；已提交的 `1dfe56d` 把 `network.js`、`ui-main.js`、`ui.js` 的真实提示改为带类型，报告未列出这些文件，`PLAN-001` 还把它们排除在影响范围外。行为上这些改动只是附加 `type` 字段，未改配对/传输分支，因此不是功能缺陷。
- **预期行为**：报告应能让读者从文件范围重建候选；计划的影响范围与实际实施应一致。
- **影响**：审查与验收的可追溯性；后续若需要回滚或定位提示行为变化，缺少明确文件清单。
- **证据**：`git log --oneline 724683e..HEAD -- public/scripts/network.js public/scripts/ui-main.js` → `1dfe56d`；`git diff 724683e --numstat` 显示 `5/5`、`2/2`、`38/25`。
- **根因线索**：先按“每项提交”推进，后补一份只描述当前工作区的报告；未回填已提交的文件范围。
- **最小修复建议**：由实施者在下一份实施记录（或 `PROGRESS` 的文件范围说明）中补齐实际文件清单；如负责人认为 `network.js` 需要纳入计划，按流程修订计划并注明批准依据。审查者不代写。
- **复验方法**：`git diff 724683e --name-only` 与报告/计划文件范围逐项比对。

### R-004 — `[removing]` 卡片在悬停时被 hover 变换覆盖（P3）

- **位置**：`public/styles/styles-deferred.css:47-53`（hover：`transform: translateY(-2px)`，特异性 0,4,0）对 `:23-26`（`[removing]`：`transform: scale(0.95)`，0,2,0）。
- **触发条件**：设备卡片被标记 `[removing]` 时指针仍悬停在卡片上（例如对端断开/被移除）。
- **实际结果**：hover 规则的特异性更高，`transform` 取 `translateY(-2px)`，卡片的收缩离场被替换成上浮；`opacity` 仍按 200 ms 淡出。
- **预期行为**：移除态应优先，与 `:active` 的写法一致（`:56` 已排除 `[removing]`）。
- **影响**：短暂的视觉不一致（卡片上浮而非收缩）；无功能影响。
- **证据**：CSS 特异性推导；`:active` 已排除 `[removing]`，hover 未排除，属遗漏。
- **最小修复建议**：hover 选择器加 `:not([removing])`。
- **复验方法**：悬停卡片后让对方断开/移除，观察离场；或用浏览器夹具断言 `[removing]` 时 `transform` 仍是 `scale(0.95)`。

### R-005 — 渐变标题在打印/禁用背景图时不可见（P3）

- **位置**：`public/styles/styles-main.css:473-479`（`.hero h1 { color: transparent; background-clip: text }`）。
- **触发条件**：打印到 PDF，或浏览器/用户设置“不打印背景图形”（Chrome 默认不打印背景）。
- **实际结果**：背景图不绘制时标题文字为透明，页面顶部主标题缺失。
- **预期行为**：无渐变时仍以可读前景色显示标题（forced-colors 已有回退，打印没有）。
- **影响**：低（文件传输应用的打印路径不常见），但属于可见的降级缺陷。
- **证据**：上述规则；全文件无 `@media print` 回退。
- **最小修复建议**：`@media print { .hero h1 { background-image: none; color: var(--ink); } }`（或同时重置 `-webkit-text-fill-color`）。
- **复验方法**：Chrome 打印预览（关闭“背景图形”）检查标题可见。

## 8. 未验证事项与剩余风险

- **真实设备/浏览器**：触屏、iOS 安全区与 `viewport-fit=cover`、Safari/Firefox 的 `backdrop-filter`/`color-mix`/`:has()`/`background-clip: text` 表现、屏幕阅读器均未验证。吸顶栏 `top: env(safe-area-inset-top)`（`styles-main.css:311-312`）配合 `body` 的同名安全区内边距（`:150`），在刘海屏上滚动时顶部安全区条带不会被顶栏覆盖；这是设计取舍，需真机确认是否可接受。
- **对比度**：新渐变标题、毛玻璃顶栏、语义色 toast 的渲染对比度未量化；`AC-001` 只能算结构达成。现有 `ui-accessibility` 的“控件边界用对比度令牌”测试通过，但没有覆盖新组合。
- **性能**：顶栏毛玻璃与对话框全屏 `backdrop-filter: blur(6px)` 在低端移动设备上的滚动/绘制成本未测量；本轮只验证了雷达主线程成本（通过）。
- **视觉验收**：headless 截图不能替代负责人对设计意图的确认；报告已把这一项交给用户。
- **既有问题**：`PROGRESS` 早前记录的 `cli-instance.test.mjs` 既有失败已从本轮记录移除，`IMPLEMENTATION-001` 仍提到“此前单列的 CLI 问题未宣称完成”；该问题不在 `test:check` 与本轮范围内，未复验。
- **`pwa-shell-upgrade`**：实施者记录的“夹具收尾不退出”未复现；若再次出现，应按夹具问题单独记录。

## 9. 结论

**有条件通过（仅限本轮 UI 候选与截图审核范围）；T-0018 任务未通过验收。**

理由：

- 本轮声明的 UI 工作与验证证据可独立复现：特性标签、主/危险按钮类、Toast 类型、卡片状态、吸顶毛玻璃、缓存世代与浏览器夹具均与报告一致；`check` 0 问题、`test:check` 144/144、补测 27/27、PWA 壳升级门禁退出 0。
- **不能判“通过”**：`AC-006`（对话框结构统一）与 `AC-008`（双语 README）是已批准规格中的硬性要求，当前未实现（报告与 `PROGRESS` 已如实声明）；`AC-007` 因 R-001 只算部分达成；R-002 使 `--ui` 验证门禁稳定失败。
- **没有发现 P0/P1**；P2 两项（R-001、R-002）应在最终验收前处理，P3 三项按收益/成本由负责人决定。

放行条件：

1. R-001 修复，或由有权用户明确修订 `AC-007` 并记录依据；不得由实施者单方面降低标准。
2. R-002 修复，并在报告中记录 `--ui` 与 `--ui --ui-screenshots` 两种模式的干净运行。
3. 完成 `W-006`/`AC-006` 与 `W-007`/`AC-008`，按实质交付补新的 `IMPLEMENTATION` 记录后再评审。
4. 负责人补做真机视觉/对比度/安全区、至少 Safari 与 Firefox 的抽查；确认 R-003～R-005 的处理或接受。
5. 剩余风险（第 8 节）由负责人确认；本审查不构成合并、推送或发布授权。

## 10. 记录同步

- 新增：本报告。
- 修改：`TASK.md` 的“最新独立审查”指针（仅指向本报告与结论，不改实施/需求内容）。
- 未修改：任何业务源码、`SPEC-001`、`PLAN-001`、`IMPLEMENTATION-001`、`PROGRESS.md`、`INDEX.md`、历史审查；未提交、未推送。
- `T-0018` 的阶段仍为 `IN_PROGRESS`，集成/发布仍为 `NOT_MERGED / NOT_RELEASED`；审查不等于验收、归档或发布。

## 11. 下一步建议

请负责人把当前候选（`7a5f3b8` + 工作区差异，哈希 `fda9c5db…`）、本报告与 R-001/R-002 一并交给主开发 Agent，用“审查问题核实、根因修复与验证”处理两项 P2，并继续完成 `W-006`/`W-007`；修复完成后再就受影响范围复审，并对 R-003～R-005 与真机视觉边界一并给出结论。
