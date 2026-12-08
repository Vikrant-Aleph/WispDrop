# T-0008 / SPEC-004｜NAT 启发式、失败提示与 WSS 重连（批准版）

2026-12-08（Asia/Shanghai）｜主开发 Agent 按负责人批准整理｜状态 **APPROVED**。

- 批准人：项目负责人。批准依据：2026-12-08 对 [PLAN-003](PLAN-003.md) D-001～D-007 的逐项答复（原文见 [DECISIONS](DECISIONS.md)）。
- 关系：本版**取代** [SPEC-003](SPEC-003.md) 的受影响条款，作为自包含实施依据；SPEC-003 原文保留为历史草案，不再生效。SPEC-001、SPEC-002 继续有效，本版只扩展其信令恢复与诊断/隐私边界。
- 基准：`D:\project\WispDrop-beta.2` / 分支 `beta/v1.11.5-beta.3`（从 beta.2 提交 `6ff10bbe9ec75f9192645f594c5f4e4c120fc1da` 起）/ `v1.11.5-beta.2` 是已发布测试标签，**不移动**。生产 `master` 保持 `9540077`。
- 本轮授权：本地实现、本地验证、生成实施报告并送独立审查。**明确不授权推送 `beta/v1.11.5-beta.3`、打 `v1.11.5-beta.3` 标签、发布镜像或部署**；这些操作须另行批准。

## 1. 目标与已批准口径

| ID | 已批准行为 |
| --- | --- |
| REQ-301 | 网络信息变化不得删除 peerId、不得发送 `disconnect`、不得关闭仍在握手的 WebSocket。`CONNECTING` 时不做动作；`OPEN` 时等待服务端下一次消息（现有 1 s 心跳）最多约 2.5 s，只有静默才静默重连；`pagehide` 仍硬清理。顺带修复多标签 peerId 列表移除的空值异常。 |
| REQ-302 | NAT 判定使用**务实启发式**：同一 `RTCPeerConnection` 内，来自 ≥2 个不同 STUN URL 的 `srflx` 候选映射到 ≥2 个不同公网端点 → `NAT4-like`；无 `srflx` 且存在 `host` 候选 → `STUN blocked`；其余 → `unknown`。**不宣称精确 NAT1～NAT4，不显示 `cone-like`**（默认 Chromium 会把相同映射去重为一条，无法与单服务器成功区分）。 |
| REQ-303 | `/ice-probe.html` 增加独立的 NAT 行为提示区：单独按钮、同一 PC 使用全部已配置 STUN、只显示启发式结论与脱敏摘要，不显示 IP/端口/候选原文；不影响逐端点诊断。 |
| REQ-304 | WSS、NAT、提示均有本地回归；主应用改动递增静态缓存世代 `.19` → `.20`；文档说明 STUN-only 与提示边界。 |
| REQ-305 | 页脚在既有「您可以被发现: 在此网络上」旁增加独立徽标，只显示 `NAT4-like` / `STUN blocked` / `unknown`；首次真实 peer 连接前显示 `unknown`；title 必须写明「客户端启发式，不能精确判定 NAT1～NAT4」。 |
| REQ-306 | `README.md`「相比 PairDrop 有哪些改进？」与 `README.en.md` “What changed from PairDrop?” 同步增加：NAT 启发式与失败提示（无 TURN 仍可能不出卡片）、网络变化重连保留 peerId/房间、敏感链接不进入运行期缓存与日志脱敏（如尚未列出）。不写未实现能力，不暗示包含 TURN。 |

## 2. 非目标

- 不引入 TURN、WS 文件中继、VPN、代理自动切换或任何中继。
- 不承诺 NAT4/CGNAT、host-only、IPv4/IPv6 不匹配、UDP 封锁等条件下直连成功。
- 不做 RFC 5780 `OTHER-ADDRESS`/`CHANGE-REQUEST` 或服务器侧行为发现；不显示精确 NAT1～NAT4，不显示 `cone-like`。
- 不改变发现、配对、公共房语义、信令协议、STUN 列表、默认部署或数据契约。
- 不在页面加载时额外运行 NAT 探测（避免无对端也联系第三方 STUN）；NAT 状态来自真实 peer 连接统计或用户主动打开诊断页。
- 不记录原始候选、IP、端口、配对码、完整 SDP；不改变现有缓存/日志脱敏范围。

## 3. 详细行为

### 3.1 REQ-301 客户端重连

[network.js](../../../public/scripts/network.js) 的 `ServerConnection`：

- `pagehide`：设置 `_pageHidden`、清除重连与活性计时器、执行现有硬 `_disconnect()`（发送 `disconnect`、从多标签列表移除、关闭 socket、发布 `ws-disconnected`）。
- `navigator.connection.change` → `_reconnect()`：
  - 无 config 或 `_pageHidden`：返回。
  - socket `CONNECTING`：返回，不关闭、不发消息、不动 peer 身份。
  - 无连接：走现有 `_connect()`（含既有重试）。
  - socket `OPEN`：若已有待定活性检查则返回；否则设置约 2.5 s 计时器。期间收到该 socket 的任意服务端消息即取消检查（服务端每 1 s 发 `ping`）；计时器到期仍无消息则执行 `_softReconnect()`。
- `_softReconnect()`：仅当 socket 仍为当前连接且 `OPEN` 时，摘除其事件回调、`close()`、置空 `_socket`，以同一 `sessionStorage.peer_id`/`peer_id_hash` 重新 `_connect()`；**不**发送 `disconnect`、**不**调用 `_disconnect()`、**不**移除多标签列表、**不**发布 `ws-disconnected`。沿用现有 1.1 s 重连/提示机制，无无限重连。
- `BrowserTabsConnector.removePeerIdFromLocalStorage`：对缺失 peerId、非数组存储、未命中的 id 直接返回，不抛异常。

**已知边界**：服务端没有「同一 peerId 原地换 socket」的会话接管，静默重连仍会让同房对端经历一次 `peer-left`/`peer-joined` 闪动（见 [PLAN-003 §2.1](PLAN-003.md#21-spec-003-31-的根因描述有两处不准确)）；REQ-301 只消除非必要断连、`closed before established` 与身份/多标签列表副作用，不改变信令协议，也不承诺进行中的传输不中断。

### 3.2 REQ-302 NAT 启发式

统计来源（任一）：

- 真实 `RTCPeer` 在 ICE gathering 完成时读取一次 `getStats()`，结果缓存并发布到 UI；
- 诊断页由用户主动触发的独立探测（见 REQ-303）。

判定（`NatType.evaluate(entries)`，纯函数）：

1. 无 `srflx`：存在 `host` → `stun-blocked`；否则 `unknown`。
2. 有 `srflx`：统计不同 `url` 数量与不同 `address:port` 映射数量；两者都 ≥2 → `nat4-like`；否则 `unknown`。
3. 任何字段缺失（`url`/`address`/`port`）只降低结论，不猜 NAT；**永不返回 `cone-like`**。

发布：仅在类型变化时发布 `nat-type` 事件（`{type}`），值只允许 `nat4-like` / `stun-blocked` / `unknown`。日志不输出地址、端口、候选或原始错误。

**失败提示**（REQ-302 与 REQ-305 共用的脱敏状态）：`RTCPeer` 在 connection state 变为 `failed` 时，在清理连接前发布一次 `peer-connection-failed`（`{peerId, natType, relay, signalingStable}`）。UI 仅在以下全部成立时提示一次（按 peerId 去重）：
- 页面可见；信令 socket 当前为 `OPEN`（`signalingStable`）；
- 本次尝试未观察到 relay 候选（`relay === false`）；
- 该 peer 尚未提示过。
文案按 `natType` 选择：`nat4-like` → NAT4/CGNAT 推测；`stun-blocked` → STUN/UDP 可能受限（VPN/防火墙/浏览器策略）；`unknown` → 泛化直连失败，不断言 NAT4。提示可关闭、非阻塞、持久显示直到用户关闭；不做尝试前主动提示。`disconnected` 瞬态、peer 主动离开、页面隐藏、`pagehide`、信令不稳定均不提示。

### 3.3 REQ-303 诊断页

在 [ice-probe.html](../../../public/ice-probe.html) 增加独立区块：

- 说明逐端点 `host/srflx/relay` 计数**不能**代替 NAT 类型；
- 「检查 NAT 行为」按钮：读取本站 `ws-config` 的 STUN 列表（仅既有脱敏校验通过的 URL），用**一个** `RTCPeerConnection({iceServers:[{urls:[...]}]})` 采集，最多 10 s，读取 `getStats()` 按 §3.2 判定；
- 只显示 `NAT4-like（可能：对称 NAT/CGNAT）` / `unknown（证据不足）` / `STUN blocked（未观察到 srflx）` 与「启发式，非精确 NAT1～NAT4」提示；不显示 IP、端口、候选原文或 STUN 错误详情；
- 与现有逐端点诊断独立，可分别运行；完成、失败、超时、取消、页面离开都释放 socket/PC 与计时器；过期回调不得改写新一次结果。

### 3.4 REQ-305 页脚徽标

- [index.html](../../../public/index.html#L162-L171) 的 `span.badge-room-ip` 后新增 `#nat-type`，沿用 `.badge` 样式；
- 首次真实 peer 前显示 `NAT: unknown`；收到 `nat-type` 后更新；`translation-loaded` 后重新应用当前类型的本地化文案；
- title 使用 `footer.nat-type_title`，写明启发式边界；不显示 IP/端口/NAT1～4 精确值；
- 新增键加入 `en`、`zh-CN`、`zh-HK`、`zh-TW`，其他语言回退英文。

### 3.5 REQ-304/306 交付

- 缓存世代 `.19` → `.20`（[service-worker.js](../../../public/service-worker.js)），同步图标/OPFS/浏览器缓存断言；无强制刷新、无数据迁移。
- 新增共享纯模块 `public/scripts/nat-type.js`，加入 `main.js` 延迟脚本（在 `network.js` 前）、`ice-probe.html`（在 `ice-probe.js` 前）与 SW 预缓存。
- 新增/扩展测试：`dev/checks/nat-type.test.mjs`、`connectivity-about`、`ice-probe`、`peer-log-privacy`、`browser-loopback`；`package.json` 接入 `test:check`。
- 文档：`architecture.md`、`development.md`、`host-your-own.md`、双 README。
- 版本号 `1.11.5-beta.3`（`package.json`/`package-lock.json`）；**不打标签、不推送**。

## 4. 验收

| ID | 验收标准 |
| --- | --- |
| AC-301 | 定向测试先在旧代码失败、修复后通过：`CONNECTING` 时 connection change 不关闭 socket、不发 `disconnect`、不动多标签列表；`OPEN` 且 2.5 s 内有消息不重连；静默 2.5 s 静默重连且 peerId 不变；`pagehide` 仍硬清理；缺失 peerId 不抛异常。浏览器 `--network-recovery` 无 `closed before established` 自重置，房间恢复。 |
| AC-302 | 纯函数测试：≥2 URL 且 ≥2 映射 → `nat4-like`；同一映射（1 条）→ `unknown`；单 URL 多映射 → `unknown`；仅 host → `stun-blocked`；空 → `unknown`；无 `cone-like`。`peer-connection-failed` 在 relay/信令不稳定/隐藏/重复 peer 时不提示，符合条件时恰好一次。 |
| AC-303 | 探针页单 PC 使用全部 URL；显示脱敏结论与启发式提示；无 IP/端口/候选；超时/取消/重跑清理；现有逐端点结果不受影响。 |
| AC-304 | `npm run check`、`npm run test:check`、`npm run test:security` 退出 0；完整浏览器回环（含 `--ice-probe --sw-log-privacy`）通过；缓存 `.20` 与测试一致；自动测试不访问公网 STUN。 |
| AC-305 | 页脚初始 `unknown`；收到 `nat4-like`/`stun-blocked` 后正确更新；title 标明启发式；无精确 NAT1～4。 |
| AC-306 | 双语 README 行同步、本地链接一致、`readme-locales.test.mjs` 2/2；文档不承诺中继或精确 NAT。 |

## 5. 风险与边界

- `NAT4-like` 是启发式，多网卡/多本地端口可造成假阳性，默认 Chromium 不提供 `relatedPort`（本机证据见 [evidence/nat-stats-001](evidence/nat-stats-001/README.md)）；只显示「可能」。
- 无 TURN 时 NAT4/CGNAT、host-only、IPv6 不匹配等仍可能无卡片；提示不等于修复。
- WSS 静默重连仍可能让同房对端闪断；进行中的传输可能中断。
- 真实两张 Wi-Fi 实测、跨浏览器/移动端、AC-007 发布链仍不在本轮自检范围。
- 未获批的标签/推送/镜像/部署一律不做。

## 6. 回滚

撤回本轮提交即可回到 beta.2 行为；缓存 `.20` 与旧世代按既有激活逻辑清理，不迁移或删除用户站点数据。beta.2 标签保持不动。