# T-0008 PLAN-003｜NAT 启发式与 WSS 重连修复（DRAFT）

> **状态更新（2026-12-08）：`SUPERSEDED`。** 负责人已批准 D-001～D-007，实施依据改为 [SPEC-004](SPEC-004.md) / [PLAN-004](PLAN-004.md)；本文件保留为影响分析与方案历史，不再作为实施依据。


2026-12-08（Asia/Shanghai）｜主开发 Agent｜**DRAFT / PENDING_APPROVAL**｜绑定 [SPEC-003](SPEC-003.md)（待修订）。

> 本计划不是生效实施依据。SPEC-003 当前为 `DRAFT`，主开发未获批准，未改产品代码、未改生效指针、未提交。以下影响分析与方案供负责人审批；批准前受影响部分停在现有 beta.2 指针。

## 基准与现有指针

- 任务 [T-0008](TASK.md)；生效需求为 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md) 与 [SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)。
- 本轮工作区 `D:\project\WispDrop-beta.2` / `beta/v1.11.5-beta.2`，HEAD `6ff10bbe9ec75f9192645f594c5f4e4c120fc1da`（`v1.11.5-beta.2` 标签），工作区除新增 `SPEC-003.md` 外干净。该提交记录称已推送 `origin` 分支/标签；远端实际结果未联网复核。
- 生产 `master` 仍为 `9540077ad15db0ec79df5ba733545ca68f78edf1`；beta.2 已是对外可拉取的测试分发，**不得移动该标签**。新工作应从 `6ff10bb` 再起独立 beta（建议 `beta/v1.11.5-beta.3`）。

## 1. 变更分类

| 新需求 | 分类 | 受影响既有条目 | 用户可见性 | 规模 |
| --- | --- | --- | --- | --- |
| REQ-301 WSS 自重置 | 修改（客户端信令重连行为） | SPEC-001 `REQ-002` / `AC-002` 与信令恢复测试 | 是：重连稳定性、房间保持 | 核心生命周期，中 |
| REQ-302 NAT 启发式与失败提示 | 新增（诊断 + 提示） | SPEC-002 `AC-006` / `AC-008`（诊断页、日志脱敏） | 是：新提示文案 | 大，且**与 SPEC-003 §4.1 判定方式冲突**（见 §2.2） |
| REQ-303 诊断页 NAT 区 | 修改（扩展现有探针页） | SPEC-002 `AC-006` | 是 | 中 |
| REQ-304 回归/缓存/文档 | 修改（测试、缓存世代、文档） | SPEC-001/002 `AC-009` / `AC-010` | 间接 | 中 |
| REQ-305 页脚 NAT 徽标 | 新增（页脚 UI） | SPEC-002 `AC-006` / `AC-008` | 是 | 中，`cone-like` 不可实现（见 §2.2） |
| REQ-306 README 同步 | 修改（文档） | `AC-010`、`readme-locales` | 是（文档） | 轻 |

无取消或替代条目；SPEC-001 `REQ-002` 与 SPEC-002 `AC-006`/`AC-008` 继续有效，只是需要扩展验收和重新验证。未发现与已批准需求直接矛盾之处；WSS 修复只改客户端行为，不改发现、配对、IP 房、信令协议或存储契约。

## 2. 核实结论

以下均为本轮实际读取代码或运行本机实验得到；证据链接指向真实文件。

### 2.1 SPEC-003 §3.1 的根因描述有两处不准确

- **事实**：[`_disconnect()`](../../../public/scripts/network.js#L285-L302) **没有**删除 `sessionStorage` 的 `peer_id`；它只调用 [`BrowserTabsConnector.removePeerIdFromLocalStorage`](../../../public/scripts/browser-tabs-connector.js#L44-L50) 把本标签页从 `localStorage.peer_ids_browser`（多标签列表）移除。SPEC-003 写「删除 sessionStorage peer_id」不成立。
- **事实**：[`_endpoint()`](../../../public/scripts/network.js#L264-L282) 在重连时仍读取 `sessionStorage.peer_id` 并拼进 WS URL，所以新连接**沿用同一 peerId**。SPEC-003 写「新连接拿到新 peerId、旧房间/peer 被重置」不成立。
- **真实影响**（按代码路径）：
  - socket 仍在 `CONNECTING`：`_disconnect()` 的 `send()` 因未连接而空转，但会 `socket.onclose = null; socket.close()`，Chromium 打印 `closed before the connection is established`；同时把本标签页从多标签列表移除，随后 `_connect()` 立即再建 socket。浪费一次握手，且多标签识别短暂失真。
  - socket 已 `OPEN`：`send({type:'disconnect'})` 到达服务端，服务端 `_disconnect` 离开 IP/秘密/公共房；同房其他端收到 `peer-left`，其 RTCPeer 连接被关闭、进行中的文件传输被中止（[`_onPeerDisconnected`](../../../public/scripts/network.js#L1449-L1463) → `_failFileTransfer`）。随后两端重新 `peer-joined`，卡片闪动并重新建链。房间身份会恢复：IP 房和秘密房由 [`_onDisplayName`](../../../public/scripts/network.js#L241-L262) 重进，公共房由 [`_onWsConnected`](../../../public/scripts/ui.js#L2036-L2045) 用 `sessionStorage.public_room_id` 重进。所以是「瞬时 churn + 传输中断」，不是身份丢失。
- **服务端无会话接管**：服务端 `_joinRoom` 遇到同 peerId 的既有 peer 时先 `_leaveRoom(existingPeer)` 再 `_notifyPeers`（[ws-server.js](../../../server/ws-server.js#L526-L541)），因此即使客户端「静默关掉再连同 peerId」，同房其他端仍会看到 `peer-left` → `peer-joined`。要完全无闪断需要服务端按 peerId 原地换 socket 的协议变更，超出 SPEC-003 非目标（不改信令协议），本轮不应追求。
- **关联缺陷（建议纳入 REQ-301 的小修）**：`removePeerIdFromLocalStorage` 未判空；首次 `display-name` 之前 `sessionStorage.peer_id` 可能为 null，`JSON.parse(localStorage.getItem(...))` 得到 null 后 `.indexOf()` 抛 `TypeError`，在 `async` 函数里变成未处理的 promise rejection。`pagehide` 或首次连接期间的 `connection.change` 会踩到。修复只需在移除前判空（真实空值，不是无意义判空）。

### 2.2 NAT 判定：字段可用性已实测，`cone-like` 不可实现

实验见 [evidence/nat-stats-001](evidence/nat-stats-001/README.md)，本机 Chromium 158、回环 UDP STUN responder、无公网访问：

- 默认 Chromium（mDNS 本地地址隐藏开启）下，`getStats()` 的 `srflx` 项**没有** `relatedAddress`/`relatedPort`；host 候选地址也被清空。关闭该 feature 后才出现 `relatedAddress=172.18.0.1`、`relatedPort`。
- **映射不同**的两个 STUN（同一 PC）→ 2 条 `srflx`、2 个不同映射端点。
- **映射相同**的两个 STUN → 只剩 **1 条** `srflx`（Chrome 去重），与「只有一个服务器回应」不可区分。
- 三服务器（两同、一不同）→ 2 条；单服务器 → 1 条。
- `onicecandidate` 事件有触发但没有可用的 `candidate.candidate` 字符串，`raddr/rport` 回退路径在本机不可用。

结论与冲突：

1. SPEC-003 §4.1「按同一本地基分组」在**默认用户浏览器**中拿不到本地基，结果只能恒为 `inconclusive`。
2. 「同一映射 → `cone-like`」在原理上不可观测（被去重），REQ-305 的 `cone-like` 徽标值与验收标准无法诚实实现。这是批准前必须修订的规格冲突，不是实现细节。
3. 若保留 NAT4-like，必须改成「≥2 个不同映射端点且来自 ≥2 个不同 STUN URL → `NAT4-like`；否则 `inconclusive`」，并接受多网卡/多本地端口可能造成假阳性；这与 SPEC-003 现有条文不符，需负责人确认。
4. 本实验是无头本机回环，不能替代目标公网 origin 的字段复核；批准前应在前置 HTTPS/WSS 的真实源上复跑一次（仍不接触公网 STUN 不可行，因为真实源需要真实 STUN；或由负责人接受本机证据）。

### 2.3 探测时机与隐私

- 当前应用只在**产生 peer 连接**时才使用 STUN；仅打开页面不会联系四个第三方 STUN。
- 若为页脚徽标在页面加载时运行独立 NAT 探测，会在无对端时向 4 个第三方暴露客户端 IP/端口，并占用 5–10 秒与 UDP 套接字；这是隐私与性能的实质变化，SPEC-003 未给出取舍。
- 复用实际 `RTCPeer` 连接在 `failed` 前一刻的 `getStats()` 可得到同一 PC 的 `srflx`，无需额外探测；代价是页脚徽标在首次有 peer 尝试前只能显示 `unknown`。
- 「公共房/配对房尝试前主动提示」同样需要额外探测；若改为失败后提示，则不需要预探测。

## 3. 影响范围与处理

| 模块/文件 | 影响 | 处理 |
| --- | --- | --- |
| [public/scripts/network.js](../../../public/scripts/network.js) | 重连分支、失败路径状态收集 | 修改 `_reconnect()`；新增受控的 NAT 统计读取（在 `failed` 清理前）；不打印原始候选 |
| [public/scripts/ui.js](../../../public/scripts/ui.js) | 失败提示、页脚徽标渲染 | 新增一次性提示与徽标 setter；复用 `notify-user` / 现有 badge 结构 |
| [public/index.html](../../../public/index.html#L162-L171) | 页脚新增 badge | 新增一个 `span.badge`，不改原「您可以被发现」 |
| [public/styles/styles-main.css](../../../public/styles/styles-main.css) | 徽标样式（如需要） | 仅样式类 |
| [public/scripts/localization.js](../../../public/scripts/localization.js) | 新文案键 | 仅新增键；不改日志 |
| [public/lang/*.json](../../../public/lang) | 英文 + 简中 + 港繁 + 台繁键 | 未翻译语言回退英文 |
| [public/scripts/ice-probe.js](../../../public/scripts/ice-probe.js) / [ice-probe.html](../../../public/ice-probe.html) | 增加 NAT 提示区（不改变逐端点计数区） | 复用现有脱敏摘要与清理 |
| [public/service-worker.js](../../../public/service-worker.js#L3) | 主应用 JS 改动 | `.19` → `.20`，同步图标/OPFS 测试与浏览器断言 |
| [dev/checks/*](../../../dev/checks) | 新回归 | 新增/扩展定向与浏览器阶段 |
| [README.md](../../../README.md#相比-pairdrop-有哪些改进) / [README.en.md](../../../README.en.md#what-changed-from-pairdrop) | 对比表 | 按 REQ-306 增行，不写未实现能力 |
| [docs/host-your-own.md](../../host-your-own.md#wispdrop-beta2-built-in-stun-list-and-ice-diagnostics) | STUN-only 边界 | 增 NAT 启发式与无 TURN 说明 |

可复用：四个 STUN 原样配置与 `ws-config` 下发、现有 `/ice-probe.html` 的点击式隔离与脱敏摘要、`notify-user` 通知、既有 badge/本地化门禁、既有 VM/回环测试骨架。
需重做/重验：SPEC-001 `AC-002` 的重连相关用例（行为改变）、SPEC-002 `AC-006` 探针页、`AC-008` 日志脱敏、`AC-009` 门禁、`AC-010` 文档与 `readme-locales`；`REVIEW-006` 的 34 路径结论只对 `6ff10bb` 有效，新候选必须重新独立复审。
需撤销：无。无数据迁移；回滚为撤回本轮提交并保持旧标签，PWA 缓存由 `.20`/旧世代清理，不清理用户站点数据。

## 4. 方案选项

**REQ-301（WSS 重连）**

- A. 最小：`connection.change` 时若 socket `OPEN` 或 `CONNECTING` 一律不动作，只在真实 close 后重连。风险最低，消除错误关闭与自重置；缺点：半开 socket（网络切换但未收到 close）仍依赖服务端 5 秒判定，客户端不主动恢复。
- B. SPEC-003 原案：`CONNECTING` 不动作；`OPEN` 静默关闭（不发 `disconnect`、不动多标签列表）后同 peerId 重连。消除 `disconnect` 引发的房间离开，但服务端仍会有 `peer-left/joined` 闪动，传输仍会中断（见 §2.1）。
- C. 有界活性门控（**建议**）：`CONNECTING` 不动作；`OPEN` 时等服务端下一次 `ping`（现有 1 s 心跳）最多约 2.5 s；收到即认为连接存活、不动作；静默才走 B 的静默重连。可避免 Wi-Fi/网卡切换但连接仍健康时的无谓断传，同时覆盖半开。新增一个短计时器，页面隐藏取消，无无限重连。比 B 多约 15 行与两条定时测试。

**REQ-302/305（NAT）**

- S. 严格按 SPEC-003：同本地基分组；默认 Chromium 恒 `inconclusive`，页脚基本只显示 `unknown`。诚实但价值低。
- P. 务实启发式（**建议，若要做 NAT**）：≥2 个不同映射端点且来自 ≥2 个不同 STUN URL → `NAT4-like`；其余 `inconclusive`；仅 host 无 srflx → `STUN blocked`；**永不显示 `cone-like`**。接受多网卡假阳性，文案标「启发式/可能」。
- D. 暂不做 NAT：只做 REQ-301 与必要的失败提示（通用「直连失败，可能 NAT/防火墙/需 TURN」），不做 NAT 类型徽标。范围最小。

**探测时机/提示**

- T1 页面加载即探测（隐私/性能成本高，不建议）；T2 复用真实 peer 连接统计，页脚先 `unknown`（**建议**）；T3 仅诊断页按需。
- 提示：P1 预探测 + 主动提示 + 失败提示（成本高）；P2 仅失败提示（**建议**）；P3 仅诊断页。

## 5. 工作项（获批后）

| 项 | 内容 | 验收 |
| --- | --- | --- |
| W-015 | REQ-301 重连修复 + 空值防护，扩 `connectivity-about.test.mjs`（CONNECTING 不关闭/不 disconnect/不删标签列表；OPEN 按选定方案；pagehide 仍清理；无空值 rejection） | AC-301：先失败后通过；浏览器 `--network-recovery` 无 `closed before established` 日志、房间恢复 |
| W-016 | NAT 统计读取与启发式（默认按 D-002/D-003 选定范围），纯函数单测用合成 stats 覆盖 NAT4-like/unknown/host-only/字段缺失 | AC-302：只输出类型/计数；无 IP/端口/候选原文 |
| W-017 | 失败提示与页脚徽标（i18n 键、样式、一次性去重、与 WSS 稳定性/relay 状态联合判定） | AC-303/305：提示不重复、不矛盾；页脚只允许 agreed 值集合 |
| W-018 | 探针页 NAT 提示区、缓存 `.20`、README/文档、门禁与完整浏览器回归 | AC-304/306：`check`、`test:check`、`test:security`、`--ice-probe --sw-log-privacy` 通过；`readme-locales` 2/2 |
| W-019 | 在独立 beta.3 候选上生成 `IMPLEMENTATION-006` 并送独立审查（预计 `REVIEW-007`） | 不移动 beta.2 标签；审查通过前不推送/发标签 |

## 6. 验证计划（获批后）

- 新增/扩展：`dev/checks/connectivity-about.test.mjs`、`dev/checks/ice-probe.test.mjs`（NAT 区）、`dev/checks/privacy-logs.test.mjs`（NAT 日志不含原始值）、`dev/checks/browser-loopback.mjs`（新增 NAT/失败提示阶段）。
- 每步运行：`npm run check`、`npm run test:check`、`npm run test:security`；改动主应用后运行 `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy`；`node --test 'dev/checks/*.test.mjs'` 与 `git diff --check`。
- 自动测试不访问公网 STUN；真实 NAT4 提示与无 TURN 失败留给用户两台 Wi-Fi 实测。

## 7. 失效评估

- [IMPLEMENTATION-005](IMPLEMENTATION-005.md) 与 [REVIEW-006](REVIEW-006.md) 只对 `6ff10bb`（34 路径候选）有效；若本轮获批并改动 `network.js`/`ui.js`/`index.html`/`localization.js`/SW，这些报告与审查**不能**作为新候选依据，需要 `IMPLEMENTATION-006` 与新的独立复审。
- 受影响需重验：SPEC-001 `AC-002`（重连行为）、SPEC-002 `AC-006`（探针）、`AC-008`（日志）、`AC-009`（门禁）、`AC-010`（文档）。不受影响可沿用：四 STUN 下发（`AC-004/005`）、隐私缓存键与日志修复的既有证据在新候选重跑通过后可沿用结论但需重跑。
- beta.2 标签与提交保持原样，不回滚、不移动。

## 8. 待负责人确认（阻塞实施）

1. **D-001 WSS 方案**：A / B / **C（建议）**，以及是否纳入空值防护（建议纳入）。
2. **D-002 NAT 判定口径**：S / **P（建议，若做 NAT）** / D（不做 NAT）。P 与 SPEC-003 §4.1 冲突，需要明确批准偏离。
3. **D-003 徽标取值**：确认删除 `cone-like`，只保留 `NAT4-like` / `unknown` / `STUN blocked`（建议）。
4. **D-004 探测时机**：T1 / **T2（建议）** / T3；页脚在首次 peer 前显示 `unknown` 是否可接受。
5. **D-005 提示范围**：P1 / **P2（建议）** / P3；失败提示是否可持久暂停（建议一次、可关闭、不重复）。
6. **D-006 交付目标**：是否从 `6ff10bb` 起 `beta/v1.11.5-beta.3` 并出 `v1.11.5-beta.3` 测试镜像；是否只先做 REQ-301（SPEC-003 §7 允许单独批复）。
7. **D-007 NAT 证据边界**：接受本机 Chromium 158 字段证据，或要求在目标 HTTPS origin 再复跑一次后才批准 P 口径。

## 9. 边界

本计划与 SPEC-003 均不授权提交、推送、打标签、发镜像、部署或改 `master`。批准后先落到修订版 SPEC（拟 `SPEC-004`，自包含、注明替代 SPEC-003 的受影响条款）与本 PLAN 的批准版，再按 W-015 起实施；实施完成后走独立审查。