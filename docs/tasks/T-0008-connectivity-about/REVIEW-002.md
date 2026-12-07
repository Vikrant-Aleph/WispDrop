# T-0008 / REVIEW-002：R-001 修复独立复审（第 2 轮）

- 任务：`T-0008-connectivity-about`｜审查轮次：第 2 轮｜日期：2026-12-07（Asia/Shanghai）｜审查者：独立审查 Agent。只读复审：未修改业务源码、未改写历史报告或实施报告、未更新共享索引；仅新增本报告。
- 复审对象：[FIXES.md](FIXES.md)（R-001 修复与自检）、[REVIEW-001.md](REVIEW-001.md)（原始审查）、[IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)（基础实施，绑定旧候选）、[SPEC-001.md](SPEC-001.md)、[PLAN-001.md](PLAN-001.md)、[TASK.md](TASK.md)、[PROGRESS.md](PROGRESS.md)、[INDEX.md](../INDEX.md) 及当前未提交候选差异。
- 基准 / 候选：`D:\project\WispDrop` / `master` / HEAD `9540077ad15db0ec79df5ba733545ca68f78edf1`（v1.11.4），与 `origin/master` 同步、单一 worktree、无暂存。当前候选为 19 个非任务目录路径（18 个已跟踪修改 + 1 个未跟踪定向测试），按 [IMPLEMENTATION-001](IMPLEMENTATION-001.md#L35) 的算法独立复算为 SHA-256 `fe90d3ded6a56937db6de0a30823d745b74437e4b4308bbefe033b6744377761`，与 [FIXES.md](FIXES.md#L35) 一致。任务目录内 7 个既有记录与本报告（共 8 个）按算法排除；加入本报告后复算仍为 19 路径、同一指纹。
- 结论摘要：**通过（第 2 轮复审层面，限当前候选与本机静态/Chromium 回环验证）。** R-001 已真正修复并独立复验，可标记 `VERIFIED`；未发现新的 P0/P1/P2/P3 实际缺陷；本次针对 R-001 的审查循环可以结束。正式验收仍受 [REVIEW-001](REVIEW-001.md#L77-L87) 的 U-001 等验证边界约束，本结论不是最终验收、合并、推送或发布授权。

## 1. 记录与候选核对

| 项目 | 实测 |
| --- | --- |
| 待复审台账 | [FIXES.md](FIXES.md#L7) 仅 R-001 为 `FIXED_PENDING_REVIEW`；无 `REJECTED`、`DEFERRED` 问题，也无新增未登记审查项。 |
| 历史问题 | [REVIEW-001.md](REVIEW-001.md#L65-L75) 只提出 R-001（P3）；其余为 U-001～U-008 验证边界，不是待修缺陷。本轮未发现被遗漏或提前关闭的历史问题。 |
| 当前候选 | 19 路径、指纹 `fe90…7761`，与 FIXES 绑定一致；相对上轮候选 `e772…67d8` 的变化集中在 8 个路径：`public/scripts/network.js`、`public/scripts/ui.js`、`public/service-worker.js`、`dev/checks/connectivity-about.test.mjs`、`dev/checks/browser-loopback.mjs`、`dev/checks/icon-assets.test.mjs`、`dev/checks/opfs-download-worker.test.mjs`、`docs/tasks/INDEX.md`。其余 11 个候选路径的差异内容与上轮审查所见一致，未发现暗中夹带的服务端、协议、默认 STUN、锁文件或依赖改动。 |
| 历史报告边界 | [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 与 [REVIEW-001](REVIEW-001.md) 未被改写，仍只绑定旧候选 `e772…67d8`；[TASK.md](TASK.md#L5) 明确说明当前候选只做 R-001 局部返修、以 FIXES 为准，不沿用旧审查作为当前结论。该记录方式与“局部修复在 FIXES 保存完整证据、不机械重发实施报告”的约定一致。 |
| 状态一致性 | [TASK.md](TASK.md#L3)、[INDEX.md](../INDEX.md#L12)、[PROGRESS.md](PROGRESS.md#L8) 均写“R-001 待复审”，没有提前声称已 `VERIFIED` 或已验收；基础实施/审查仍为历史候选事实。 |

## 2. 实际验证

环境：Windows；Node `24.18.0`；npm `11.16.0`；本机 Chrome `158.0.8127.108`；现有 `express@4.22.3`、`ws@8.23.0`；未安装依赖、未访问外部服务、未切换系统代理。以下命令均对当前候选独立重跑。

| 命令 / 入口 | 实际结果 |
| --- | --- |
| 候选指纹复算 | **通过**：19 路径，`fe90d3ded6a56937db6de0a30823d745b74437e4b4308bbefe033b6744377761`，与 FIXES 一致。 |
| `npm run check` | **退出 0**：28 JS、56 JSON、170 资源引用，0 问题。 |
| `npm run test:check` | **退出 0，37/37**：检查器 14、安全单测 10、图标资产 4、定向 9。 |
| `node dev/checks/connectivity-about.test.mjs` | **退出 0，9/9**。新增的重复提示用例断言精确序列 `['offline','connecting','connected']`；首连静默、初始离线替换、4008 后抑制与后续普通重连均有断言。 |
| 修复前敏感性（隔离目录：当前测试 + 仅把 `_onOpen`/`NetworkStatusUI` 恢复为上轮代码） | **退出 1，8 过 / 1 失败**，失败项恰为“signaling recovery after a browser offline event emits one connected notice…”；复现原序列含两个 `connected`。证明新用例能捕获 R-001，不是恒真。 |
| `npm run test:security` | **退出 0，10/10**（本机回环合成客户端；服务端配对限制等不变）。 |
| 完整 `node --test dev/checks/*.test.mjs`（含安全集成等全部 127 项） | **退出 1，127 项：124 过 / 3 失败**；失败仍仅为未改动的 `cli-instance.test.mjs` 三项，原因是工作区 CRLF 与默认 Bash；把 HEAD 的 LF blob 导出并显式使用 Git Bash 后 **3/3、退出 0**。属既有环境差异，不是本候选回归。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume` | **退出 0，63.0 s**：新增断言要求真实回环中通知序列恰为 `['offline','connected']`（无重复）；断线后自动重连、重新发现、缓存页刷新、语言切换、微信/QQ 守护、50/51 MiB OPFS、ZIP、完整性、500 MiB 续传全部 PASS。 |
| `git diff --check` / `node --check dev/checks/connectivity-about.test.mjs` | 均 **退出 0**；仅 Git 对图标测试提示将来可能转换行尾。 |
| 现场状态 | HEAD 未变、无暂存、单一 worktree；FIXES 记录的工作区路径与当前工作区一致。 |

说明：FIXES 声称修复前浏览器回环同样因重复提示失败（记录 `offline, connected, connected`）。本轮未在修改前的服务端/浏览器组合上重放该失败，只以“当前浏览器测试 + 修复前源码”的单元变异证明断言敏感性；该浏览器失败的历史证据与现有代码路径一致，未发现矛盾。

## 3. R-001 逐项复验

| 复验项 | 结论 | 证据 |
| --- | --- | --- |
| 原触发条件 | **已重现** | 断线期间派发 `offline`、无 `online` 事件，随后自动重试并打开套接字；修复前代码序列为 `offline, connecting, connected, connected`（隔离变异运行）。 |
| 根因是否消除 | **是** | [network.js](../../../public/scripts/network.js#L107-L111) 的 `_onOpen` 不再直接派发成功 Toast，只在实际打开时发布一次 `ws-connected` 并携带 `showReconnectNotice`；[ui.js](../../../public/scripts/ui.js#L2871-L2876) 统一在该事件中按“需替换离线提示或普通重连”派发一次。两个独立派发点已收敛为一个。 |
| 初次打开仍静默 | **是** | 定向用例断言首次连接 `notices` 为空；`_isReconnect` 未置位时 `showReconnectNotice` 为 `false`。 |
| 初始误报离线可被替换 | **是** | `navigator.onLine=false` 首连用例断言精确序列 `['notifications.offline','notifications.connected']`。 |
| 4008 限制提示不被普通重连覆盖 | **是** | 4008 后自动重连打开仅保留 `pairing-too-many-misses`；随后一次普通断线重连恢复为 `connecting, connected`，既有限制语义与后续提示均正确。 |
| 其他监听者未受破坏 | **是** | `ws-connected` 的其他消费者（`main.js` 的一次性 URL 参数处理、`ui.js` 的连接 UI）均忽略新增 detail 字段；仓库内唯一生产者是 `ServerConnection._onOpen`，无裸 `Event('ws-connected')` 派发。 |
| 缓存交付 | **是** | [service-worker.js](../../../public/service-worker.js#L3) 为 `.15`；[icon-assets.test.mjs](../../../dev/checks/icon-assets.test.mjs#L151-L200) 验证 `.13`、`.14` 被清除且保留 `.15`；[opfs-download-worker.test.mjs](../../../dev/checks/opfs-download-worker.test.mjs#L207) 核对实际缓存名。 |
| 测试强度 | **通过** | 原先较宽松的 `/notifications\.(online\|connected)$/` 断言已改为精确序列；新增独立重复提示用例和浏览器次数断言；未删除或放宽既有断言。 |

**R-001 结论：`VERIFIED`（P3，已修复）。** 修复局限在通知派发路径和缓存世代，未改变信令协议、发现策略、配对限制、默认 STUN、服务端或存储契约。

## 4. 新增回归审查

- **变更边界**：本轮相对上轮候选仅 8 个路径变化，其中 7 个为修复相关源码/测试，1 个为任务索引状态；其余候选内容（语言、关于页、配置重试、可见性、文档、样式、CLI 回环测试）与上轮审查所见一致。未发现服务端、协议、默认 RTC、锁文件或依赖变化。
- **事件契约**：`ws-connected` 新增的是内部布尔字段，唯一生产者是 `ServerConnection`，现有监听者均忽略 detail；`NetworkStatusUI` 仍是唯一 Toast 派发者。没有发现其他路径会再次产生同一文案。设计上以事件 detail 传递“是否需重连提示”是可接受的局部契约，未引入新抽象或重复状态。
- **资源与状态**：`_reportedOffline` 在成功打开时复位，断线时只更新连接标志；计时器与套接字生命周期未被本次修复改动。未发现新的定时器、监听器或缓存泄漏。
- **兼容与异常**：`showReconnectNotice` 仅由当前连接状态计算；首次打开、普通断线、4008、离线恢复四类路径的提示均有单元断言；页面恢复（pagehide/pageshow）的拨号有单测，其提示与普通重连共用同一逻辑；浏览器回环在真实 Service Worker/页面刷新下断言实际次数。未发现异常输入、并发或清理路径的新缺陷。
- **安全**：无新增网络端点、凭据、权限、外部依赖或输入解析；未放宽校验。安全集成 10/10 通过。
- **结论**：未发现新的 P0/P1/P2/P3 实际缺陷；未发现需要重开的旧问题。R-001 以外的 U-001～U-008 仍为验证边界，不是本轮修复引入的回归。

## 5. 发现清单

| ID | 级别 | 本轮结论 | 证据 |
| --- | --- | --- | --- |
| R-001 | P3 | **`VERIFIED`** | 修复前 8/9（重复 `connected`）；当前定向 9/9 精确序列；浏览器回环 `['offline','connected']`；4008 与后续重连断言通过；缓存 `.15` 与测试一致。 |

无新增问题 ID；无 `REJECTED`/`DEFERRED` 待处理项。

## 6. 未验证事项与剩余风险

- **U-001（用户报告的问题 1：大陆网络无代理设备不可见）**：本轮仍未复现，也未取得受影响实例的脱敏实网链路；机制与配置通路只在本地成立。仍是最终验收的主要缺口，不能据此认定用户问题已修复。
- **U-002（真实代理切换/半开 WebSocket）**：本轮未切换系统代理，也未验证“服务端已断开但浏览器未收到 close”的半开连接；客户端仍无心跳超时，可能停留在 `OPEN` 而不重连/不提示离线。该取舍与 SPEC/PLAN 一致，但需实网或专项证据。
- **U-003～U-008**：非 Chrome/移动端、已安装旧 PWA 现场升级、托管 CI/Docker/发布产物、浏览器端多 ICE 实际收集、繁中母语审校、关于页窄屏视觉均未复验；继承 [REVIEW-001](REVIEW-001.md#L77-L87) 的边界，不因本轮 R-001 关闭而消失。
- **修复前浏览器失败**：仅以单元变异证明测试敏感性；FIXES 所述修复前 Chrome 记录未在修改前组合上重放（见第 2 节说明）。
- **记录同步**：R-001 的 `VERIFIED` 与 TASK/INDEX 的最新审查指针应由维护方按本报告同步；本轮审查者未改写台账或索引。

## 7. 结论与复审范围

**结论：通过（第 2 轮复审层面，限当前未提交候选 `fe90…7761`、本机静态门禁与 Chrome 158 回环验证）。** R-001 已按原始触发条件修复并独立复验，精确通知序列、4008 语义、缓存世代和完整门禁均通过；未发现新的实际缺陷。**本次针对 R-001 的审查循环可以结束。**

本结论不等于最终验收、合并、推送、发布或部署授权：[REVIEW-001](REVIEW-001.md#L77-L87) 的 U-001～U-008 仍在，尤其是 U-001 实网证据未补齐；任务状态应继续 `IN_PROGRESS`，直至负责人补齐或明确接受相应验证边界后再办理最终验收。

**复审范围（后续若有改动）：**

- 仅同步 FIXES/TASK/INDEX 记录：核对 R-001 → `VERIFIED`、本报告编号、当前候选 `fe90…7761` 与状态一致即可，无需重跑产品门禁。
- 若再改 `network.js`、`ui.js` 或通知/缓存/语言文件：重跑 `npm run check`、`npm run test:check`、`npm run test:security`、完整浏览器组合，并重新计算候选指纹。
- 若改服务端、信令协议或默认 RTC 配置：超出本轮 SPEC 范围，需重新批准并重审 AC-001。

**下一步建议：** 请主开发按本报告把 R-001 标为 `VERIFIED` 并把最新审查指针更新为 `REVIEW-002`/候选 `fe90…7761`；请项目负责人在办理最终验收前，补齐或明确接受 [PROGRESS.md](PROGRESS.md#L10) 所列 U-001 实网证据边界。审查者不代为更新台账、验收、合并或发布。