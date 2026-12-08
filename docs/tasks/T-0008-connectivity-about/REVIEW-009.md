# T-0008 / REVIEW-009：合并后复审（impl-009 布局改动 + R-007～R-011 收口）

- 任务：`T-0008-connectivity-about`｜审查轮次：第 9 轮｜日期：2026-12-08（Asia/Shanghai）｜审查者：独立审查 Agent。只读复审：未修改产品代码、实施报告或历史审查；仅新增本报告，变异/指纹实验都在临时目录完成并已清理。
- 复审对象：[IMPLEMENTATION-009.md](IMPLEMENTATION-009.md)（NAT 徽标移出方框左侧）与 [TASK.md](TASK.md)；并逐项复验 [FIXES.md](FIXES.md) 中全部 `FIXED_PENDING_REVIEW`：R-007、R-008、R-009、R-010、R-011。
- 依据：[SPEC-004.md](SPEC-004.md)（APPROVED）REQ-305 / D-003 / D-004、[PLAN-004.md](PLAN-004.md)、[DECISIONS.md](DECISIONS.md)、[IMPLEMENTATION-006](IMPLEMENTATION-006.md)/[007](IMPLEMENTATION-007.md)/[008](IMPLEMENTATION-008.md)、[REVIEW-007](REVIEW-007.md)/[008](REVIEW-008.md)。
- 候选状态（**已变化，请注意**）：`D:\project\WispDrop` / `master`，HEAD **`3db6dca`**，工作区干净。beta worktree `D:\project\WispDrop-beta.2` 与 `beta/v1.11.5-beta.1/2/3` 分支已删除；标签 `v1.11.5-beta.1/2/3` 仍在本地与远端。beta.3 已经 `d998262` 合并进 `master`，正式版 `2265d85`（`release: WispDrop 1.11.5`）已提交，009 布局改动为 `2189860`。**`master` 领先 `origin/master` 9 个提交，尚未推送。**
- 结论摘要：**有条件通过。** R-007～R-011 五项均真实修复并独立复验；009 的布局目标达成且有结构+几何+变异三重证据。新增 2 项非阻断发现：R-012（009 指纹无法复现，P3 记录问题）、R-013（`.nat-type-row` 死 CSS，P3 清理项）。**另有一项必须由负责人确认的发布状态事实**：正式版 `1.11.5` 已有提交但**没有 `v1.11.5` 标签、未推送、镜像与 Release 未验证**，与 TASK 声称的发布状态需对齐。

## 1. 现场与记录核实

| 项目 | 实测 |
| --- | --- |
| 仓库状态 | `master` = `3db6dca`，`origin/master` 落后 9 个提交；无未提交差异；只有 1 个 worktree。 |
| 合并与发布链 | `9540077` → `fc372f3`(beta.1) → `6ff10bb`(beta.2) → `fe537b1`(beta.3) → `3e88125`(beta.3 发布记录) → `2265d85`(正式版 1.11.5) → `2189860`(徽标布局) → `631b0b6` → `d998262`(合并) → `3db6dca`(记录更正)。 |
| 标签 | 本地与远端只有 `v1.11.4`、`v1.11.5-beta.1/2/3`；**无 `v1.11.5`**。`ls-remote` 确认 beta 标签均指向各自提交。 |
| 生效版本指针 | SPEC-004 / PLAN-004 为批准版；SPEC-003 / PLAN-003 标为被取代历史。TASK 第 4 行声明「正式版代码未推送、无 `v1.11.5` 标签、未发布镜像」，与实测一致。 |
| 实施报告链 | 006（beta.3 首版，已按 R-011 恢复为旧快照数字）→ 007（REVIEW-007 四项修复）→ 008（正式版 1.11.5 与文档改版）→ 009（徽标布局）。四份并存、各自绑定，未互相覆盖。 |
| 未改范围 | `server/` 无差异；信令协议、发现/配对/房间语义、STUN 列表内容（四地址、无 TURN）未改；`rtc_config.beta.json` 已更名为 `rtc_config.default.json` 且成为 Docker 默认。 |

## 2. FIXES 逐项复验

| ID | 台账状态 | 本轮结论 | 独立证据 |
| --- | --- | --- | --- |
| R-007 | `FIXED_PENDING_REVIEW` | **`VERIFIED`** | 候选拆分（27 修改 + 2 未跟踪）、完整套件计数、4 项红灯与实测一致；TASK 已删除自相矛盾的「无未提交差异」，改用 007 指针。 |
| R-008 | `FIXED_PENDING_REVIEW` | **`VERIFIED`** | 徽标用例仍存在并通过；我在 REVIEW-008 已独立做过变异实验（删 `Events.on('nat-type', …)` 后单独失败）。本轮 `test:check` 84/84 含该用例。 |
| R-009 | `FIXED_PENDING_REVIEW` | **`VERIFIED`** | 浏览器回环实测输出 `PASS: a navigator.connection change on a live socket keeps the socket, peer id and rooms (no hard disconnect)`；旧逻辑回退时该阶段失败（历史证据 + 报告一致）。 |
| R-010 | `FIXED_PENDING_REVIEW` | **`VERIFIED`（已被 008 取代）** | README 已按用户新稿重写，「beta.2 / beta.3 镜像」标签随 beta 措辞一并移除；当前 README 不含 beta 字样，锚点改为 `#built-in-stun-list-ice-diagnostics-and-nat-heuristic`（host-your-own 第 299 行存在）。 |
| R-011 | `FIXED_PENDING_REVIEW` | **`VERIFIED`** | IMPLEMENTATION-006 已恢复为 `3d8fa16…29fe` 快照的真实数字（`test:check` 82/82、完整套件 171/174、浏览器 75.3 s），并删除只属于返修后的两行证据；顶部新增快照边界与 007 指针。返修数据保留在 007。 |
| R-001～R-006、R-002/R-005 残余、R-004 | `VERIFIED` / `DEFERRED`（历史） | **维持原结论** | 本轮无相关代码改动；历史证据仍适用其各自快照。R-011 是本轮唯一遗留的 `FIXED_PENDING_REVIEW`，已关闭。 |

**所有 `FIXED_PENDING_REVIEW` 已清空。** 台账中已无 `REJECTED` 或新增 `DEFERRED` 需要评估。

## 3. IMPLEMENTATION-009 复验

| 复验项 | 结论 | 证据 |
| --- | --- | --- |
| 用户目标：徽标在方框**左侧外部** | **达成** | [index.html](../../../public/index.html#L162-L176) 新增 `div.row.center.wrap.discovery-row`，`#nat-type` 在 `.discovery-wrapper` **之前**且为同级；方框内部结构未变（仍是「您可以被发现／在此网络上／已配对设备／公共房间」）。 |
| DOM 结构回归 | **有效** | `connectivity-about.test.mjs` 新增用例断言：徽标不在 wrapper 内、`natIndex < panelIndex`、二者同处 `discovery-row`、`--nat-type-color` 变量存在。**我独立做了变异实验**：把徽标移回面板内部后该用例失败（1 failed），恢复后通过。 |
| 真实 Chromium 几何 | **有效** | `browser-loopback.mjs` 第 328–350 行：`insidePanel === false`、`badgeRight <= panelLeft`（左侧）、`badgeTop < panelBottom && badgeBottom > panelTop`（同一行）。本轮浏览器回环 **90.6 s 退出 0**，含该阶段。 |
| JS 无需改动 | **属实** | `FooterUI` 用 `$('nat-type')` 按 id 取节点；`_setNatBadge`/`translation-loaded` 重放逻辑未变（[ui-main.js](../../../public/scripts/ui-main.js#L202-L226)）。 |
| 方框布局判定不受影响 | **属实** | `_evaluateFooterBadges()` 只统计 `.discovery-wrapper` 内 `hidden` 的 span；徽标移出后不再参与 row/column 判定。 |
| 缓存交付 | **一致** | `cacheVersion` = `v1.11.5-wispdrop.22`；`icon-assets` 与 `opfs-download-worker` 断言同步 `.22`，旧世代清除列表加入 `.21`。 |
| 视觉副作用 | **未验证（已由报告披露）** | 深色主题下 `--nat-type-color: #6b7280` 的对比度、窄屏 `wrap` 换行后的间距、真实手机排布均未见截图级确认；报告第 50–51 行已如实列为待确认。 |

## 4. 实际验证

环境：Windows；Node 24.18.0；npm 11.16.0；Chrome 158.0.8127.108；HTTP/WS/CDP 仅回环；STUN 为 `.invalid` 或被夹具清空。

| 命令 | 实际结果 |
| --- | --- |
| `npm run check` | **退出 0**：30 JS、56 JSON、172 资源引用，0 问题。 |
| `npm run test:check` | **退出 0，84/84**（含徽标布局用例）。 |
| `npm run test:security` | **退出 0，10/10**。 |
| `node --test 'dev/checks/*.test.mjs'` | **退出 1，176 项：173 过 / 3 失败**；失败仅为未改动的 CLI 三项（Windows CRLF），与 009 报告的 173/176 一致。 |
| CLI 隔离复跑（LF `pairdrop` + Git Bash） | **3/3、退出 0**。（首次用 PowerShell 重定向写坏编码导致 126 错误，改用原始字节重定向后通过；这是我的复跑方式问题，不是代码缺陷。） |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | **退出 0，90.6 s**：含徽标几何断言、连接变化阶段、NAT 区、四端点诊断、SW 隐私与敏感缓存。 |
| `dev/checks/release-tags.test.mjs` | **3/3 退出 0**（`is_prerelease` 分类器与两条工作流静态断言）。 |
| 变异实验（布局） | 徽标移回面板内 → 布局用例**失败**；恢复 → 通过。 |
| 变异实验（徽标接线） | REVIEW-008 已做过；删 `Events.on('nat-type', …)` → 用例失败。 |
| `git diff --check` | **退出 0**。 |
| 发布状态 | 未推送、无 `v1.11.5` 标签、未运行托管 CI、未构建镜像。 |

## 5. 发现清单

| ID | 级别 | 状态 | 标题 |
| --- | --- | --- | --- |
| R-012 | P3 | OPEN | IMPLEMENTATION-009 的 7 路径指纹 `e65be5f…3eb9` 无法复现 |
| R-013 | P3 | OPEN | `styles-main.css` 新增 `.nat-type-row` 规则但无任何 DOM/JS 使用（死 CSS） |
| R-014 | P3 | OPEN | 正式版 `1.11.5` 已提交但无 `v1.11.5` 标签、未推送，TASK 的「未发布」与「正式版 1.11.5」表述需要统一口径 |

### R-012（P3）：IMPLEMENTATION-009 指纹无法复现

- **位置**：[IMPLEMENTATION-009](IMPLEMENTATION-009.md#L45)。
- **实际**：报告声明「相对 `2265d85` 的 7 个非任务路径，内容指纹 SHA-256 `e65be5fadaf4d93465cf6e8cd2050e3d159137257b1eaabe7794cedf787f3eb9`」。我用任务既有的指纹算法（原始 `git status` 条目 + TAB + 文件字节 SHA-256，排序后 LF 连接）以及多个合理变体（状态前缀 `' M '`/`'M  '`、blob 与工作区字节、父/子提交内容、自然序与字典序）复算 2189860 相对 2265d85 的 7 个路径，得到 `e2d0ef6…`、`1b03d25…` 等值，**均不等于** `e65be5f…`。
- **差异可能来源**：该候选在提交前是未提交工作区（可能含临时改动，如后来的 `nat-type-row`、PROGRESS/IMPLEMENTATION 记录在同批 diff 中被过滤）；报告未说明指纹计算时的具体状态前缀与字节来源，事后无法唯一重建。
- **影响**：不影响代码与布局正确性；影响可追溯性。当前候选已提交为 `2189860`，用 `git diff 2265d85 2189860` 可完整复核全部 7 个路径，故**不阻断**。
- **最小修复**：在 009 中注明指纹的计算口径（提交后 diff 还是提交前工作区、状态前缀、是否含任务目录），或直接改为引用提交区间 `git diff 2265d85 2189860` 作为权威范围。
- **复验**：按注明口径能复现，或已改为提交区间引用。

### R-013（P3）：`.nat-type-row` 死 CSS

- **位置**：[styles-main.css](../../../public/styles/styles-main.css#L553-L555)。
- **实际**：`2189860` 在 CSS 中新增 `.nat-type-row { margin-top: 6px; }`，但 `index.html` 全部 HTML、`public/scripts/*.js`、`dev/checks/*.mjs` 与本轮任务记录中**没有任何** `nat-type-row` 引用（`git log -S` 显示它只在该提交的 CSS 里出现）。实际使用的是 `.discovery-row`。
- **预期**：不保留没有消费者的样式规则；或确有 DOM 使用。
- **影响**：纯冗余，约 3 行；不影响渲染或行为，增加后续维护噪声。
- **最小修复**：删除该 3 行规则；无需递增缓存世代（CSS 内容变更但无视觉差异，可与下次发布合并；若要求严格一致则随下一次缓存递增）。
- **复验**：CSS 中不再出现 `nat-type-row`；`npm run check` 与浏览器回环仍通过。

### R-014（P3）：正式版发布口径不统一

- **位置**：[TASK.md](TASK.md#L3)、[TASK.md](TASK.md#L14)、[IMPLEMENTATION-008](IMPLEMENTATION-008.md#L6)。
- **实际**：TASK 第 3 行说「正式版代码未推送、无 `v1.11.5` 标签、未发布镜像」，第 14 行又说「已按用户要求转为正式版」并记录版本号与默认配置改名；IMPLEMENTATION-008 第 6 行写「用户明确要求转为正式版并发布」，但同段又写「未授权合并上游」。实测仓库确无 `v1.11.5` 标签、`master` 领先远端 9 个提交、无 GHCR/Release 记录。
- **预期**：区分「已把版本元数据与文档转为正式版」与「已发布正式版」；后者需要标签、推送、镜像与 Release，属另一授权节点。
- **影响**：对外沟通与后续发布判断；不影响已合入代码。属记录口径问题，但涉及「发布」这一高风险表述，需负责人确认实际意图。
- **最小修复**：在 TASK/008 明确写出「正式版元数据已就绪，尚未打标签/推送/发布镜像」，或由负责人补齐发布步骤后更新为已发布。
- **复验**：文字与 `git tag`/`ls-remote`/镜像记录一致。

## 6. 未验证事项与剩余风险

- **发布链（AC-007 及其后继）**：无 `v1.11.5` 标签、未推送 `master`、未运行托管 CI、未构建/拉取 GHCR 镜像、无 Release。正式版的可分发状态**完全未验证**。
- **真实网络**：两台实际 Wi-Fi 的 NAT4/CGNAT 行为、`srclx↔srflx` 候选对、失败提示的真实触发仍未验证；`NAT4-like` 仍是启发式（D-002/D-003 已接受）。
- **视觉**：徽标在深色主题的对比度、窄屏换行、真实手机排布无截图级确认（009 已披露）。横幅 `wrap` 下徽标会落到面板上方一行，仍不进入面板，符合报告描述。
- **跨浏览器/移动端**：仅 Chrome 158 桌面回环；Safari/Firefox、iOS/Android、旧 PWA 升级未验证。
- **i18n 噪音**：新键仅 en/zh-CN/zh-HK/zh-TW，其余受支持语言回退英文并产生 console 警告。
- **无 TURN 的既有边界**：NAT4/CGNAT 双方仍可能无卡片，属已批准范围。
- **记录可见性**：本轮所有记录已在 `master` 工作区内（beta worktree 已删除），不再有跨 worktree 记录缺失问题；但远端仓库没有这些记录，直到推送。

## 7. 结论与下一步

**结论：有条件通过。**

- **审查循环可在本轮结束**：全部 `FIXED_PENDING_REVIEW`（R-007、R-008、R-009、R-010、R-011）已独立复验为 `VERIFIED`；009 的布局目标以结构回归、真实 Chromium 几何断言和变异实验三重证据达成；无 P0/P1/P2 未决项。R-012/R-013 是 P3 记录/清理项，R-014 是需要负责人确认口径的发布状态事实，三者都不阻断本地代码质量结论。
- **条件**：R-014 必须由负责人确认「正式版是否已发布、是否要打 `v1.11.5` 标签并推送」；这属于新的授权节点，不由审查者代办。R-012/R-013 建议随下一次任务记录/清理一并处理。

**这不是发布授权。** 审查通过只表示当前 `master` 候选的代码与记录质量达到验收标准；推送、打标签、镜像与部署需另行授权。

**复审范围：**

- 若只处理 R-012/R-013（记录与死 CSS 清理）：核对指纹口径或提交区间、确认 CSS 无 `nat-type-row` 即可，`npm run check` 复跑。
- 若处理 R-014 并补发布：由负责人授权后打 `v1.11.5` 标签、推送、观察托管 CI/GHCR/Release，再按 AC-007 类门禁复验。
- 若再改 `index.html`、CSS、`ui-main.js`、`network.js`、`nat-type.js`、`service-worker.js` 或语言包：重跑 `npm run check`、`npm run test:check`、`npm run test:security`、完整浏览器回环（含 `--ice-probe --sw-log-privacy`），并确认缓存世代。

**下一步建议：** 请负责人确认正式版 `1.11.5` 的发布意图（是否打标签并推送 `master`），并决定 R-013 的死 CSS 是否随本次发布前清理；确认后即可进入最终验收与任务归档，不需要再开一轮独立审查。