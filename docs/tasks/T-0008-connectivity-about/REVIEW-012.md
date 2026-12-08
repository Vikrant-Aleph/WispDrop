# T-0008 / REVIEW-012：R-015 / R-016 返修复审（徽标中轴对齐）

- 任务：`T-0008-connectivity-about`｜审查轮次：第 12 轮｜日期：2026-12-08（Asia/Shanghai）｜审查者：独立审查 Agent。只读复审：未修改产品代码、实施报告或历史审查；仅新增本报告，测量脚本与变异夹具都在临时目录完成并已清理。
- 复审对象：[IMPLEMENTATION-010.md](IMPLEMENTATION-010.md)；来源 [REVIEW-011.md](REVIEW-011.md) 的 R-015（P2）与 R-016（P3）。
- 候选：`D:\project\WispDrop` / `master`，修复提交 **`bf65936`**（`fix: align the NAT badge midline with the discovery panel`），工作区干净；`master` 领先 `origin/master`（`673c88f`）**1 个提交**。`v1.11.5` 标签仍指向 `d9cc33b`，**未移动**。
- 结论摘要：**通过（限本地候选）。** R-015 与 R-016 均已真实修复并独立复验：四种宽度 × 两种页脚状态共 8 组组合的中线差全部为 **0.00 px**，无横向溢出；变异实验证明新断言可捕获原缺陷（还原旧 CSS → Δ = −7.50 px、断言失败）。门禁、完整套件、浏览器回环全部通过。**未发现新的 P0/P1/P2/P3。**
- **重要边界**：本结论只针对 `bf65936` 这个**未发布**候选。已发布的 `v1.11.5` 仍带 R-015 缺陷；是否以新版本（如 `v1.11.6`）发布修复、是否保留 `v1.11.5` 标签，需负责人决定。审查通过不等于发布授权。

## 1. 候选与改动范围

| 项目 | 实测 |
| --- | --- |
| 提交 | `bf65936b134f52f24852a8c15b18b82a917ad2f4`；父提交 `673c88f`（v1.11.5 发布记录）。 |
| 产品路径 | 4 个：`public/styles/styles-main.css`、`public/service-worker.js`、`dev/checks/browser-loopback.mjs`、`dev/checks/icon-assets.test.mjs`、`dev/checks/opfs-download-worker.test.mjs`（后三为缓存名/断言同步）。 |
| 未改 | `index.html` 结构、`nat-type.js`、事件接线、语言包、服务端与信令协议。 |
| 缓存世代 | `.22` → **`.23`**，`icon-assets`/`opfs-download-worker`/`browser-loopback` 三处断言同步，旧世代清除列表加入 `.21`、`.22`。 |
| 标签 | `v1.11.5` 仍为 `d9cc33b`，未重写、未移动。 |

## 2. R-015 复验（P2：中线偏移）

**根因确认**：`.discovery-wrapper` 的 `margin: 15px auto auto` 在 `align-items: center` 的 `.discovery-row` 内，外边距参与对齐盒计算，使内容盒上移约半个外边距（7.5 px）；徽标无此外边距。

**修复方式**（[styles-main.css](../../../public/styles/styles-main.css#L516-L575)）：

- `.discovery-wrapper` → `margin: 0 auto auto`（移除参与居中的 `margin-top`）；
- `.discovery-row` → 承担 `margin-top: 15px`（保持方框相对页面的既有下移量）、`flex-wrap: nowrap`；
- `.discovery-row .discovery-wrapper` → `min-width: 0`（允许方框收缩、内部自行换行）；
- `.discovery-row .badge-nat-type` → `flex: none`（徽标不被压缩）。

**独立测量**（本机 Chrome 158，CDP 加载真实页面，读取两盒 `getBoundingClientRect()`）：

| 视口 | 默认页脚 Δ | 显示已配对+公共房徽标 Δ | 横向溢出 |
| --- | --- | --- | --- |
| 1280×900 | **0.00 px** | **0.00 px** | 0 |
| 900×900 | **0.00 px** | **0.00 px** | 0 |
| 600×900 | **0.00 px** | **0.00 px** | 0 |
| 390×844 | **0.00 px** | **0.00 px** | 0 |

390 px 下徽标 `803–823`、方框 `797–829`，中心同为 813；`row.marginTop = 15px`、`flex-wrap = nowrap`，与实现描述一致。**8 组组合全部对齐，且无横向滚动。**

**第二处可见问题**（报告 §影响 所称）：修复前 390 px 且显示额外徽标时整行换行、徽标被推到方框上方一行（Δ −61 px）。修复后该行保持单行、方框内部换行，Δ 归零。这与 R-015「覆盖显示额外徽标状态」的验收要求一致，属同一缺陷的组成部分，**不另立项**。

## 3. R-016 复验（P3：断言不足）

**修复方式**（[browser-loopback.mjs](../../../dev/checks/browser-loopback.mjs#L328-L375)）：

- 由「区间重叠」改为**中线容差**：`Math.abs(badgeCenter - panelCenter) <= 1`，失败信息输出实际 Δ；
- 新增横向溢出断言 `overflowX === 0`；
- 提取为 `assertNatBadgeGeometry()`，在「默认页脚」与「显示已配对+公共房徽标」两种状态各跑一次。

**独立变异实验**（我自己做的，非采信报告）：

| 场景 | Δ | 新断言 |
| --- | --- | --- |
| 把 `.discovery-wrapper` 恢复为 `margin: 15px auto auto`（还原缺陷） | **−7.50 px** | **失败**（`assertionPasses=false`） |
| 当前提交 `bf65936` | **0.00 px** | **通过** |

即：该断言确实能捕获 R-015 原缺陷，不再是「区间相交即通过」的弱断言。**R-016 关闭。**

## 4. 实际验证

环境：Windows；Node 24.18.0；npm 11.16.0；Chrome 158.0.8127.108；仅回环与本机静态资源；STUN 为 `.invalid` 或被夹具清空。

| 命令 | 结果 |
| --- | --- |
| `npm run check` | **退出 0**：30 JS、56 JSON、172 资源引用，0 问题。 |
| `npm run test:check` | **退出 0，84/84**。 |
| `npm run test:security` | **退出 0，10/10**。 |
| `node --test 'dev/checks/*.test.mjs'` | **退出 1，176 项：173 过 / 3 失败**；失败仅为未改动的 CLI 三项（Windows CRLF），与历次一致。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | **退出 0，69.9 s**：含两种页脚状态的中线断言、连接变化阶段、ICE/NAT 诊断、SW 隐私全部 PASS。 |
| 真实页面几何测量 | 8 组组合 Δ 全为 `0.00 px`；`overflowX = 0`。 |
| 变异实验 | 还原旧 CSS → Δ `−7.50 px`、断言失败；当前 → `0.00 px`、通过。 |
| 缓存世代 | SW `.23`，三处测试断言一致，旧世代列表含 `.21`/`.22`。 |
| `git diff --check` | **退出 0**。 |
| 发布状态 | 未推送（ahead 1）、未打新标签、`v1.11.5` 未改动、未构建镜像。 |

## 5. 发现清单

**本轮未发现新的 P0/P1/P2/P3。** R-015（P2）与 R-016（P3）均判定为 **`VERIFIED`**。

无需重开的既有项：R-001～R-014 维持各自结论（本轮未触及相关代码；R-004 为有权用户接受的 `DEFERRED`）。

**一处记录性提示（非缺陷，不计入 R 编号）**：`FIXES.md` R-015 行与 `TASK.md` 第 18 行仍写「当前候选为 `master` 上**未提交**的 5 个产品路径」，而实际已提交为 `bf65936`、工作区干净（ahead 1）。属记录滞后，建议维护方一并更正；不影响代码与断言结论。

## 6. 未验证事项与剩余风险

- **已发布版本仍带缺陷**：`v1.11.5`（`d9cc33b`）含 R-015；已安装的 PWA 会缓存 `.22`，在修复版发布并递增到 `.23` 之前不会自动获得修复。是否发布 `v1.11.6` 需负责人决定。
- **深色主题对比度**：`--nat-type-color: #6b7280` 在深色背景下的可读性仍未做截图级核验（历次报告已披露）。
- **跨浏览器/移动端**：仅 Chrome 158 桌面（含 390 px 移动视口模拟）；Safari/Firefox、真实手机、旧 PWA 升级未验证。
- **真实跨网**：两台实际 Wi-Fi 的 NAT4/CGNAT 行为仍未回传；`NAT4-like` 仍为启发式（D-002/D-003 已接受）。
- **`flex-wrap: nowrap` 的副作用未穷举**：极窄视口（< 320 px）或超长本地化文案下，方框是否需要更多内部换行未测；已由 `min-width: 0` 与横向溢出断言部分覆盖。

## 7. 结论与下一步

**结论：通过（限 `bf65936` 本地候选）。**

- R-015 与 R-016 均已真实修复并独立复验，8 组几何组合 Δ 全部 `0.00 px`，变异实验证明断言有效。
- 门禁（`check` 0 问题、`test:check` 84/84、`test:security` 10/10）、完整套件（173/176，3 项为环境既有）、浏览器回环（69.9 s）全部通过。
- 未发现新的阻断项；本轮无需再开审查循环。

**必须由负责人决定的事项**：

1. 是否以 **`v1.11.6`**（或视为 `v1.11.5` 的热修补丁）发布本修复；`v1.11.5` 标签是否保留原样（建议保留，不重写已发布标签）。
2. 若发布，仍按既有标签工作流执行，并回传 CI/GHCR/Release 结果。

**这不是发布授权。** 本报告只确认 `bf65936` 的代码与记录质量达到验收标准。

**复验范围**（若后续再改）：

- 若仅更正 `FIXES.md`/`TASK.md` 的「未提交」措辞：核对提交状态即可，无需重跑门禁。
- 若再改 CSS、`service-worker.js`、`index.html` 或语言包：重跑 `npm run check`、`npm run test:check`、`npm run test:security`、完整浏览器回环，并确认中线 Δ ≤ 1 px 与缓存世代。
- 若发布：推送后核对 `v1.11.6` 的 CI、GHCR 与 Release。

**记录同步**（由维护方执行，审查者不代改）：`FIXES.md` 将 R-015/R-016 标为 `VERIFIED` 并引用本报告；`TASK.md`/`INDEX.md` 更新候选提交与验收状态，并更正「未提交」措辞。