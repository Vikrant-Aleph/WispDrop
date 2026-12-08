# T-0008 / REVIEW-007：beta.3 第 1 轮复审（REQ-301～306 本地候选）

- 任务：`T-0008-connectivity-about`｜审查轮次：第 7 轮（beta.3 第 1 轮）｜日期：2026-12-08（Asia/Shanghai）｜审查者：独立审查 Agent。只读审查业务源码：未修改产品代码、未改动实施报告或历史审查；仅新增本报告，安全验证产物都在临时目录并已清理。
- 审查对象：[IMPLEMENTATION-006.md](IMPLEMENTATION-006.md)；依据 [SPEC-004.md](SPEC-004.md)（APPROVED）、[PLAN-004.md](PLAN-004.md)（APPROVED）、[DECISIONS.md](DECISIONS.md)（D-001～D-007）、[TASK.md](TASK.md)、[PROGRESS.md](PROGRESS.md)、[SPEC-002.md](SPEC-002.md)。
- 基准 / 候选：工作区 `D:\project\WispDrop-beta.2` / 分支 `beta/v1.11.5-beta.3`，从 beta.2 提交 `6ff10bbe9ec75f9192645f594c5f4e4c120fc1da` 起。候选为**未提交改动**：29 个非任务目录路径（27 已跟踪修改 + 2 未跟踪：`public/scripts/nat-type.js`、`dev/checks/nat-type.test.mjs`）；独立复算 SHA-256 `3d8fa16d498c3da501607670e459eec7ccbe40ba2dbcc39522eeeda4f84d29fe`，与实施报告一致。未暂存、未推送、无 `v1.11.5-beta.3` 标签、无镜像。
- 记录边界：主工作区 `D:\project\WispDrop` 仍停在 `master` `9540077`，没有 SPEC-003/004、PLAN-003/004、DECISIONS 与 IMPLEMENTATION-006；本轮所有生效指针只存在于 beta.2 worktree，跨 worktree 未提交记录不会自动可见。
- 结论摘要：**通过（限本地 beta.3 候选、静态门禁与 Chrome 回环验证范围）。** REQ-301～306 的实现与 SPEC-004 一致，未发现 P0/P1/P2；4 项 P3（记录精度、两处测试覆盖/证据缺口、README 标签不一致）。真实 NAT4、跨浏览器与发布链仍不在本轮范围。本结论不是最终验收、合并、推送或发布授权。

## 1. 范围与记录链核实

| 项目 | 实测 |
| --- | --- |
| 生效版本 | SPEC-004 / PLAN-004 为 `APPROVED`，由负责人对 D-001～D-007 的答复批准；SPEC-003 / PLAN-003 已标为被取代的历史草案，未当作生效依据。 |
| 实施报告 | IMPLEMENTATION-006 绑定当前分支、基准提交与指纹；IMPLEMENTATION-001～005 保留为历史，未覆盖。 |
| 候选身份 | 基准 `6ff10bb`；工作区 43 条状态 = 29 非任务路径 + 14 任务目录路径（任务目录不参与指纹）。`package.json`/`package-lock.json` 为 `1.11.5-beta.3`。 |
| 镜像配置 | [Dockerfile](../../../Dockerfile#L22-L24) 仍为 beta 专用 `RTC_CONFIG=rtc_config.beta.json` 与 `WS_FALLBACK=false`；`rtc_config.beta.json` 未改，仍为四个 STUN、无 TURN。 |
| 缓存世代 | [service-worker.js](../../../public/service-worker.js#L3) `.19` → `.20`，预缓存新增 `scripts/nat-type.js`；图标/OPFS/浏览器断言同步为 `.20`，旧世代清除列表含 `.13`～`.19`。 |
| 授权 | [TASK](TASK.md#L12) 明确授权本地实施与送审、**不授权**推送分支、打标签、发镜像或部署；本轮未执行任何发布动作。 |
| 未改范围 | 服务端信令、房间/配对语义、发现策略、STUN 列表、存储契约、TURN/WS 中继均未改；`server/` 无差异。 |

## 2. 实际验证

环境：Windows；Node 24.18.0；npm 11.16.0；Chrome 158.0.8127.108；沿用现有依赖副本；HTTP/WS/CDP 仅回环；测试 STUN 为 `.invalid` 或被夹具清空，未访问公网 STUN/TURN。

| 命令 / 入口 | 实际结果 |
| --- | --- |
| 候选指纹复算 | **通过**：29 路径，`3d8fa16d498c3da501607670e459eec7ccbe40ba2dbcc39522eeeda4f84d29fe`。 |
| `npm run check` | **退出 0**：30 JS、56 JSON、172 资源引用，0 问题（新增 `nat-type.js` 已计入）。 |
| `npm run test:check` | **退出 0，82/82**：NAT 纯函数/事件 6、探针 8（含 NAT 区）、信令重连与提示 15、隐私 17、身份 2、beta 工作流 3 等。 |
| `npm run test:security` | **退出 0，10/10**。 |
| 完整 `node --test 'dev/checks/*.test.mjs'` | **退出 1，174 项：171 过 / 3 失败**；失败仅为未改动的 CLI 三项（Windows CRLF）。隔离导出 HEAD 的 LF `pairdrop` 并用 Git Bash 复测 **3/3、退出 0**。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | **退出 0，57.5 s**：正常发现/传输、断线恢复、语言、UA 守护、OPFS/ZIP、完整性、500 MiB 续传、四端点诊断、SW 隐私与敏感缓存全部通过；页脚徽标存在且 title 含 heuristic，探针 NAT 区可运行（夹具无 STUN → `STUN blocked`），DOM 无地址泄漏。 |
| `dev/checks/readme-locales.test.mjs` | **2/2 退出 0**，双语 README 链接与锚点一致。 |
| WSS 红灯 | 隔离目录用 `6ff10bb` 的旧 `network.js` + 旧 `browser-tabs-connector.js` 跑当前 `connectivity-about`：**4 项新用例失败**（握手期不关 socket、OPEN 等心跳、静默软重连、缺失 peerId 不抛异常）；`pagehide` 硬清理用例在旧代码上也通过（属保护性回归，不构成红灯）。当前候选全通过。 |
| NAT4-like 判定复算 | 按 `nat-type.js` 逐条验证：≥2 URL 且 ≥2 映射 → `nat4-like`；同一映射（Chrome 去重后 1 条）、单 URL 多映射、字段缺失 → `unknown`；仅 host → `stun-blocked`；`cone-like` 被 `publish` 归一为 `unknown`，界面永不显示。与 [证据](evidence/nat-stats-001/README.md) 中 Chromium 默认隐藏本地基、相同映射被去重的结论一致。 |
| 徽标 setter | 独立 VM 驱动 `FooterUI._setNatBadge`：`nat4-like` → 本地化文案 + title；非法值归一 `unknown`；`stun-blocked` 正常；未出现 NAT1～NAT4 精确值。 |
| 本地化回退 | 用真实 `de.json` + `en.json` 驱动 `Localization`：德语缺新键时返回英文文案（`NAT: unknown`、title、失败提示），符合 SPEC-004「其他语言回退英文」。 |
| 旧实现提示拒绝 | 同房、`relay=true`、信令不稳定、页面隐藏、重复 peerId 均不提示；`unknown` 走泛化文案；与 SPEC-004 §3.2 一致。 |
| `git diff --check` | **退出 0**（仅 Git 行尾提示）。 |
| 发布状态 | 未提交、未推送、无标签、未运行托管 CI、未构建镜像。 |

## 3. 需求与验收矩阵

| 需求 / 验收 | 结论 | 依据 |
| --- | --- | --- |
| AC-301 WSS 自重置 | **通过（本地）** | `_reconnect()` 在 `CONNECTING` 直接返回、`OPEN` 走 2.5 s 活性门控、静默才 `_softReconnect()`；不发送 `disconnect`、不动 `sessionStorage.peer_id` 与多标签列表、不发布 `ws-disconnected`；`pagehide` 仍硬清理；`browser-tabs-connector.js` 增加空值/非数组/未命中防护。定向用例在旧代码 4 项失败、当前全通过。浏览器回环的「断线恢复」只覆盖服务端关闭 socket + 离线事件路径，未覆盖 `navigator.connection.change`（见 R-009）。 |
| AC-302 NAT 启发式 | **通过** | [nat-type.js](../../../public/scripts/nat-type.js) 纯函数 `fromStats`/`evaluate`/`publish`；≥2 URL 且 ≥2 映射才 `nat4-like`，无 `srflx` 有 `host` → `stun-blocked`，其余 `unknown`，永不 `cone-like`；只发布类型变化，不记录地址/端口/候选；`peer-connection-failed` 在清理前发布一条脱敏事件。 |
| AC-303 探针 NAT 区 | **通过** | [ice-probe.html](../../../public/ice-probe.html#L29-L40) 独立区块与按钮；[ice-probe.js](../../../public/scripts/ice-probe.js#L195-L300) 用**一个** PC 装全部已校验 STUN URL、10 s 上限、只显示结论与计数；与逐端点诊断互斥运行、完成/超时/取消/pagehide 释放 PC 与计时器，过期回调被 run 身份挡住。 |
| AC-304 门禁与缓存 | **通过** | `check`、`test:check`、`test:security` 退出 0；完整浏览器回环通过；`.20` 与全部断言一致；自动测试不访问公网 STUN。 |
| AC-305 页脚徽标 | **通过（实现）/ 覆盖不足（R-008）** | [index.html](../../../public/index.html#L167-L168) 新增 `#nat-type`，初始 `NAT: unknown`；[ui-main.js](../../../public/scripts/ui-main.js#L212-L227) 监听 `nat-type` 与 `translation-loaded`；非法值归一 `unknown`；title 写明启发式。动态更新与语言切换重放无自动化断言。 |
| AC-306 README | **通过（有 P3）** | 双语对比表新增网络变化重连、直连失败提示/NAT 启发式、隐私与缓存三行，未宣称 TURN 或精确 NAT；`readme-locales` 2/2。既有「多 STUN 服务器（仅 beta.2 镜像）」行现在指向 beta.3 锚点且 beta.3 镜像同样内置四个 STUN，标签过期（R-010）。 |

## 4. 架构与维护性

- 新增 `nat-type.js` 为无副作用纯模块，网络层（`network.js`）与诊断页（`ice-probe.js`）共用同一判定，避免两处规则漂移；延迟脚本顺序把 `nat-type.js` 放在 `network.js` 之前，SW 预缓存同步，符合既有加载约定。
- WSS 活性逻辑集中在 `ServerConnection`，新增 `_clearLivenessTimer()` 在 `pagehide`/`_disconnect`/`_onDisconnect`/任意入站消息处统一清理，未增加全局状态或新协议字段；`_softReconnect()` 复用同一 `peer_id`，与服务端 `_joinRoom` 的既有同 id 处理配合，未改服务端。
- 失败提示走既有 `notify-user`/`Toast`，按 peerId 去重并受 `signalingStable`/`relay`/可见性约束，没有引入新的通知通道或持久化。
- 项目符号行号引用、`data-i18n-key`、缓存世代、版本号均同步；未发现循环依赖、隐式副作用或重复业务规则。

## 5. 发现清单

| ID | 级别 | 状态 | 标题 |
| --- | --- | --- | --- |
| R-007 | P3 | OPEN | IMPLEMENTATION-006 的候选组成与部分验证计数与实测不符；TASK.md 有过期/自相矛盾描述 |
| R-008 | P3 | OPEN | AC-305 徽标动态更新与语言切换重放缺少自动化断言 |
| R-009 | P3 | OPEN | 浏览器回环未触发 `navigator.connection.change`，「无 closed before established 自重置」缺少浏览器证据 |
| R-010 | P3 | OPEN | README 多 STUN 行仍标「仅 beta.2 镜像」，却链接 beta.3 锚点 |

### R-007（P3）：实施报告与任务记录的计数/状态不准确

- **位置**：[IMPLEMENTATION-006](IMPLEMENTATION-006.md#L8)、[IMPLEMENTATION-006](IMPLEMENTATION-006.md#L30)、[IMPLEMENTATION-006](IMPLEMENTATION-006.md#L36)、[TASK](TASK.md#L5)、[TASK](TASK.md#L10)。
- **实际**：候选是 27 个已跟踪修改 + 2 个未跟踪文件 = 29 个非任务路径；报告写「21 已跟踪修改、2 个新增产品文件、6 个新增测试/记录」，三项拆分与实测不符（6 个新增记录都在任务目录内，不参与指纹）。完整套件实测 174 项、171 过、3 失败，报告写 170/173。旧代码红灯实测 4 项新用例失败（握手、OPEN 心跳、静默软重连、缺失 peerId），报告写「5 条」。TASK.md 第 5 行仍称该 worktree 分支为 `beta/v1.11.5-beta.2`；第 10 行称「当前工作区无产品代码未提交差异」，与第 11 行「工作区含本轮未提交代码改动」矛盾。
- **预期**：报告与任务指针的数字、分支和未提交状态与真实候选一致；指纹和总路径数正确但派生拆分错误会误导后续复审与归档。
- **影响**：不影响代码行为；影响可追溯性与后续审查效率，属记录精度问题。
- **最小修复**：把候选拆分改为「27 已跟踪修改 + 2 未跟踪」，全量计数改为 174/171/3，红灯改为 4 项；TASK.md 分支改为 `beta/v1.11.5-beta.3` 并删除/改写「无未提交差异」一句。
- **复验**：重新计算 `git status` 分类与 `node --test 'dev/checks/*.test.mjs'` 计数，核对报告数字；无需重跑产品门禁。

### R-008（P3）：徽标动态更新缺少自动化断言

- **位置**：[ui-main.js](../../../public/scripts/ui-main.js#L212-L227)、[browser-loopback.mjs](../../../dev/checks/browser-loopback.mjs#L328-L333)。
- **实际**：`_setNatBadge` 只被浏览器回环间接覆盖，且断言接受 `NAT: unknown` / `NAT4-like` / `STUN blocked` 三者中的任意一个；初始 HTML 就是 `NAT: unknown`，因此即使 `nat-type` 事件到徽标的接线断开，该断言仍会通过。`translation-loaded` 重放路径完全无断言。我另用 VM 直接调用 setter 验证了逻辑正确，但仓库测试无法在回归时发现该接线被破坏。
- **预期**：至少一条测试在「无该接线」时失败：例如夹具触发 `nat-type`（`nat4-like`/`stun-blocked`）后断言徽标文本与 title 变化；再触发 `translation-loaded` 断言保持当前类型。
- **影响**：AC-305 的「收到后正确更新」缺乏回归保护；不影响已实现行为。
- **最小修复**：在 `connectivity-about.test.mjs` 或新用例中构造 `FooterUI` 原型，`$` 返回假徽标，触发 `nat-type` 与 `translation-loaded` 断言文案；浏览器回环把断言收紧为「夹具无 STUN 时徽标为 STUN blocked」。
- **复验**：删除 `Events.on('nat-type', ...)` 一行后该测试应失败；恢复后通过。

### R-009（P3）：WSS 自重置的浏览器证据缺口

- **位置**：[browser-loopback.mjs](../../../dev/checks/browser-loopback.mjs#L379-L388)、[IMPLEMENTATION-006](IMPLEMENTATION-006.md#L31)。
- **实际**：`--network-recovery` 先关服务端 socket 并注入离线事件，验证的是 `_onDisconnect` 重连路径；全程未派发 `navigator.connection` 的 `change`，因此没有覆盖 REQ-301 新增的活性门控分支。报告却写「浏览器 `--network-recovery` 无 `closed before established` 自重置」，该浏览器结论缺少对应断言。
- **预期**：报告只声称已由测试覆盖的部分；或在回环中新增「连接变化」阶段（派发 `navigator.connection` 的 change、断言 socket 未被关闭且 peerId/房间保持）。
- **影响**：AC-301 的浏览器侧证据弱于报告表述；单元测试已覆盖分支，风险有限。
- **最小修复**：二选一——补浏览器阶段，或把 IMPLEMENTATION-006 §验证中的该句限定为「单元定向覆盖，浏览器仅覆盖断线恢复」。
- **复验**：新增阶段通过，或报告措辞与实际一致。

### R-010（P3）：README 标签与锚点不一致

- **位置**：[README.md](../../../README.md#L29)、[README.en.md](../../../README.en.md#L27)。
- **实际**：行标签仍是「多 STUN 服务器（仅 beta.2 镜像）」/「Multiple STUN servers (beta.2 image only)」，但链接已改为 `#wispdrop-beta3-...` 锚点，且 beta.3 镜像同样通过 `RTC_CONFIG=rtc_config.beta.json` 内置四个 STUN。读者会误以为该能力只属于 beta.2。
- **预期**：标签与链接指向同一适用版本，例如改为「多 STUN 服务器（beta.2/beta.3 镜像）」。
- **影响**：文档准确性问题，不涉及行为。
- **最小修复**：更新中英两行标签；`readme-locales` 复验。
- **复验**：`node --test dev/checks/readme-locales.test.mjs` 2/2。

## 6. 未验证事项与剩余风险

- **真实 NAT4**：本轮所有 STUN 被夹具清空或为 `.invalid`，`NAT4-like` 与直连失败提示的真实触发只能在两台 NAT4 设备上确认。按 SPEC-004 与证据，`nat4-like` 依赖 ≥2 个 STUN 返回不同映射端点；若 Chrome 对相同映射去重（证据已确认），cone NAT 只会得到 `unknown`，这是已批准的口径，不是缺陷。
- **多网卡假阳性**：同一物理 NAT 若因多本地端口产生不同映射，可能被判 `NAT4-like`；SPEC-004 §5 与 D-002 已接受并用「可能/启发式」标注。
- **静默重连的对端闪断**：SPEC-004 §3.1 已声明服务端无同 peerId 会话接管，对端仍可能经历一次 `peer-left`/`peer-joined`，进行中的传输可能中断；本轮未新增协议改动。
- **失败提示的可见性窗口**：实现要求失败时页面可见；真实流程中用户可能正在另一台设备上输入房间码，提示可能被跳过。这是 SPEC-004 §3.2 的既定约束，但实际体验需用户确认。
- **跨浏览器与移动端**：仅 Chrome 158 桌面回环；Safari/Firefox、iOS/Android、旧 PWA 升级未验证。
- **i18n 回退**：新键只加入 en/zh-CN/zh-HK/zh-TW；其余约 40 种受支持语言每次加载会对缺失键产生 console 警告，文案回退英文。功能正确、噪音可接受，若需清理应另立需求。
- **发布链**：AC-007（分支/标签/托管 CI/GHCR/Release）与 beta.3 无关且未执行；本候选未提交、无镜像。
- **记录可见性**：主工作区没有 SPEC-003/004、PLAN-003/004、DECISIONS、IMPLEMENTATION-006；交接或归档前必须从 beta.2 worktree 复制，不能把主工作区旧 `FIXES.md` 当作本候选依据。

## 7. 结论与复审范围

**结论：通过（限当前 `D:\project\WispDrop-beta.2` 的 beta.3 未提交候选、静态门禁与 Chrome 158 回环验证）。** REQ-301～306 与 SPEC-004/PLAN-004/D-001～D-007 一致；未发现 P0/P1/P2。4 项 P3 中，R-007 属记录精度，建议在归档前更正；R-008/R-009 属测试覆盖与报告表述；R-010 属文档标签。R-008/R-009/R-010 不阻断本地候选，但会影响后续回归与文档准确性。

**这不是最终验收、合并、推送、发布或部署授权。** 真实两张 Wi-Fi 的 NAT4 行为、跨浏览器/移动端、AC-007 发布链仍是最终验收条件，且需另行授权。

**复审范围：**

- 若只修正 IMPLEMENTATION-006/TASK.md 的数字与状态（R-007）：核对 `git status` 分类、174/171/3 与 4 项红灯即可，无需重跑产品门禁。
- 若补 R-008/R-009 的测试或改 README 标签（R-010）：跑 `npm run check`、`npm run test:check`、`npm run test:security`，涉及浏览器断言时跑完整回环（含 `--ice-probe --sw-log-privacy`）；改 README 时加跑 `readme-locales`。
- 若再改 `network.js`、`nat-type.js`、`ice-probe.js`、`ui.js`、`ui-main.js`、`index.html`、`service-worker.js`、语言包或 Dockerfile：按 AC-301～306 全量重跑，并重新计算候选指纹。
- 发布/标签/镜像：由有权限者在单独授权后执行；不得以本轮审查通过替代。

**下一步：** 请负责人决定是否把 R-007 的记录更正与 R-008/R-009/R-010 的补强并入本候选；需要最终验收时，再用真实两台设备回传 NAT4 与直连结果。审查者不代为修改实施报告、任务记录或发布。