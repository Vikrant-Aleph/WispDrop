# T-0008 / SPEC-003｜NAT 行为探测、NAT4 直连失败提示与 WSS 重连自重置修复（DRAFT）

> **后续（2026-12-08）：本草案未经批准即被 [SPEC-004](SPEC-004.md) 取代（负责人批准 D-001～D-007）。原文保留为历史，不再生效。**


- 状态：**DRAFT — 待项目负责人批准**。本文件只是需求草案，不是已批准实施依据；主开发收到后如需实现，应先完成批准、PLAN、实施报告与独立审查。
- 日期：2026-12-08（Asia/Shanghai）｜起草：当前协调/审查 Agent｜关联：[TASK](TASK.md)、[SPEC-002](SPEC-002.md)、[REVIEW-006](REVIEW-006.md)、[IMPLEMENTATION-005](IMPLEMENTATION-005.md)。
- 负责人决策：**暂时接受 STUN-only 的 NAT4/CGNAT 直连失败**，不引入 TURN、WS 中继或其他中继；同时修复 WSS 自重置，并在直连失败时给出明确提示。
- 证据：实际两台设备均报 **NAT4**；公共房对话框自动关闭、信令 `stable`、两端都有 `srflx`，但 ICE 候选对最终失败，`relay=0`，卡片不出现。手机端关闭 VPN 后才出现本地 `srflx`，说明先前 one-sided host-only 是 VPN/WebRTC 策略问题，不是 NAT 类型本身。
- 另一个独立缺陷：WSS 日志出现 `successfully removed peerId` 后紧接 `WebSocket is closed before the connection is established`；页面未刷新、未导航。日志与代码显示 `navigator.connection.change → _reconnect() → _disconnect()` 会删除 peerId、清空 `onclose`、关闭仍在 `CONNECTING` 的 socket，然后重连；这会把房间/peer 重置，属于必须修复的信令自重置。

## 1. 目标

- **REQ-301 WSS 自重置修复**：网络信息变化时不得删除 peerId、发送 `disconnect` 或关闭仍在握手的 WebSocket；重连应尽量保留同一 peerId/房间。
- **REQ-302 NAT 行为探测与直连失败提示**：利用现有四个 STUN URL，在**同一个 `RTCPeerConnection`** 内收集 `srflx` candidate 并比较同一本地基端口的映射地址/端口，给出 `NAT4-like / cone-like / inconclusive` 的客户端启发式；探测为 NAT4-like 时主动提示，直连失败时再以失败状态提示。结果不得宣称为 RFC 5780 精确 NAT1～4。
- **REQ-303 诊断页**：`/ice-probe.html` 增加一个独立的 NAT 行为提示区，说明现有 per-endpoint `host/srflx/relay` 计数不能代替 NAT 类型；NAT 提示来自同一 PC 的多 STUN 映射比较，且标注“启发式/可能”。
- **REQ-304 回归与文档**：WSS 修复、NAT 探测和提示均有自动化/回环测试；主应用改动递增静态缓存世代（当前 `.19` → `.20`）；文档说明 STUN-only 的限制、NAT4-like 探测的边界和提示含义。
- **REQ-305 页脚显示**：在现有“您可以被发现: 在此网络上”（`footer.discovery` / `footer.on-this-network` 的 `.badge-room-ip`）旁增加一个 NAT 行为徽标，只显示 `NAT4-like`、`cone-like` 或 `unknown/inconclusive`，并带“启发式，非精确 NAT1～4”的 title/说明；不得在客户端启发式下显示未经服务器验证的精确 NAT1～4。
- **REQ-306 README 同步**：实现完成后，`README.md` 的「相比 PairDrop 有哪些改进？」和 `README.en.md` 的 “What changed from PairDrop?” 必须同步增加/更新以下内容，并运行 `dev/checks/readme-locales.test.mjs`：
  - NAT4-like / cone-like / unknown 页脚提示与直连失败提示；明确是启发式，不是精确 NAT1～4；
  - 无 TURN 时 NAT4/CGNAT 或其他网络条件仍可能不出卡片；提示不等于直连保证；
  - WSS 网络变化重连保留 peerId/房间（若该修复对用户可感知）；
  - 已实现的敏感链接不进入运行期缓存、日志脱敏（如 README 尚未列出）。
  - 不写尚未实现的功能，不把“NAT 提示”写成“修复了 NAT 穿透”，不暗示包含 TURN。

## 2. 非目标

- 不引入 TURN、WS 文件中继、VPN、代理自动切换或任何新增中继。
- 不承诺在没有中继时让 NAT4/CGNAT 直连成功。
- 不做未经服务器验证的 **RFC 5780 完整 NAT 行为发现**（如 `CHANGE-REQUEST`/`OTHER-ADDRESS`）；但允许并预期实现基于**同一 `RTCPeerConnection` + 四个 STUN URL + ICE candidate/getStats** 的 **NAT4-like / cone-like 客户端启发式**。结果必须标为“NAT4-like/可能”，不得宣称精确 NAT1～4。
- 不改变发现、配对、公共房、信令协议、STUN 列表、默认部署或数据契约。
- 不记录原始候选、IP、端口、配对码或完整 SDP；提示只使用“NAT4/对称 NAT/CGNAT 可能”的脱敏表述。

## 3. REQ-301：WSS 重连自重置

### 3.1 复现与根因

- 位置：[network.js](../../../public/scripts/network.js#L13-L28)、[network.js](../../../public/scripts/network.js#L285-L329)、[network.js](../../../public/scripts/network.js#L304-L315)。
- `ServerConnection` 在 `navigator.connection.change` 上调用 `_reconnect()`；`_reconnect()` 当前直接 `_disconnect()` 后 `_connect()`。
- `_disconnect()` 会：
  - 发送 `{type:'disconnect'}`；
  - 删除 sessionStorage `peer_id`；
  - 将 socket `onclose` 置空并对可能仍在 `CONNECTING` 的 socket 调 `close()`；
  - 触发 `ws-disconnected`。
- 浏览器因此打印 `WebSocket is closed before the connection is established`；随后新连接拿到新 peerId，旧房间/peer 被重置。页面未刷新也会出现，属于真实的客户端自重置，不是服务端拒绝。
- `pagehide` 仍需要硬清理，不能简单删除 `_disconnect()`。

### 3.2 期望行为

- `_reconnect()`：
  - 未拿到 config 或 `_pageHidden` 时直接返回；
  - socket 仍在 `CONNECTING` 时**不关闭、不删除 peerId、不发送 `disconnect`**；让当前握手完成或由既有 `_onDisconnect`/重试计时器处理；
  - socket `OPEN` 时做**软重连**：只关闭当前 socket（抑制其 onclose），保留 peerId，使用同一 peerId 建立新连接；不得调用会删除 peerId 的硬 `_disconnect()`；
  - 避免重复 socket；新连接沿用现有 `_isReconnect`/重连提示；
  - 真正的 `pagehide` 继续走现有硬清理。
- 不引入无限重连；沿用现有 1.1 s 重试和只读回环测试约束。
- **验收**：模拟 `CONNECTING` 时触发 `navigator.connection.change`，旧 socket 不被主动关闭、peerId 未被删除、无 `closed before established`；OPEN 时软重连保留 peerId；`pagehide` 仍清理。

### 3.3 测试建议

- 在 `dev/checks/connectivity-about.test.mjs` 或新的定向测试中，用假 `WebSocket`/`navigator.connection` 驱动 `ServerConnection` 的重连分支，断言 socket 状态、peerId、`disconnect` 消息和事件顺序。
- 浏览器回环至少验证正常连接、`ws-disconnected` 重连与房间重进；不把 DevTools 作为测试前置。

## 4. REQ-302：NAT 行为探测与直连失败提示

### 4.1 客户端 NAT 行为探测

很多 NAT 检测站点使用多个 STUN 服务器并在**同一个 ICE 连接**内比较公网映射；本应用已经有四个不同服务器的 STUN URL，具备同样条件。当前 `/ice-probe.html` 每个端点独立建 `RTCPeerConnection`，只能得到各端点 `srflx` 计数，不能比较映射，因此不能判 NAT。

实现一个独立 NAT 行为探测（页面和/或主应用）：

- 使用当前部署配置的四个 STUN URL（不接收任意 URL），创建一个 `RTCPeerConnection({ iceServers: [{ urls: [四个 STUN] }] })`，创建本地 data channel 并 `createOffer`，触发 candidate gathering；最多 5–10 秒。
- 用 `getStats()` 收集 `type: local-candidate`、`candidateType: srflx` 的项；读取 `url`（STUN 服务器）、`address`/`port`（公网映射）、`relatedAddress`/`relatedPort`（本地基地址/端口）或便宜时解析 candidate 字符串的 `raddr/rport`。若 Chrome 不提供 `url/relatedPort`，标记 inconclusive，不乱猜。
- 按同一本地基（`relatedPort`，退化时 `relatedAddress`）分组：
  - 至少两个来自**不同 STUN URL/目标 IP** 的 `srflx`，且同一本地基映射到**不同公网端口/地址** → `NAT4-like`（对称/地址相关映射）。
  - 同一本地基对所有 STUN 映射到**同一公网端口/地址** → `cone-like`。
  - 只有一个 `srflx`、本地基不同或字段缺失 → `inconclusive`。
- 结果只保留 `NAT4-like / cone-like / inconclusive` 和计数；不得展示原始 IP、端口、candidate、STUN URL 的错误详情。四个 STUN 不应作为任意 URL 输入。
- 该结果是**客户端启发式**，不是 RFC 5780 精确 NAT1～4；Chrome 可能使用多个本地端口、CGNAT 可能表现混合，必须允许 inconclusive。

NAT4 不是当前架构下唯一会阻断卡片的原因。失败分类至少包括：

- **双方 NAT4/对称或双方 CGNAT**：常见直连失败；单侧 NAT4 对 cone 有时可通，不能保证。
- **STUN/UDP 被防火墙、VPN 或 Chrome WebRTC IP 策略阻断**：只有 host、没有 srflx；VPN 是典型（手机曾出现 host-only）。
- **IPv4/IPv6 不匹配**：两端没有共同地址族，直连失败。
- **信令/WSS 不稳定**：同房/offer/answer/候选交换被打断，失败与 NAT 无关（REQ-301）。
- **浏览器/ICE 能力或数据通道异常**：不是 NAT。
- **无 TURN 时 NAT 需要中继**：属于本 beta 选择 3 的已接受限制。

### 4.2 触发与提示条件

- **主动提示**：NAT 行为探测得到 `NAT4-like` 时，在公共房/配对房尝试前或等待期间显示一次提示；文案使用“可能是 NAT4/对称 NAT 或 CGNAT；本 beta 没有 TURN”。
- **失败提示**：同房已有 peer、信令 `stable`、ICE/connection 最终 `failed`（或超时后 DataChannel 未 open）、无 relay candidate 时，再提示一次；如果主动提示已显示，不重复。
- **只有 host、没有 srflx**：显示“STUN/UDP 可能被限制（VPN/防火墙）”，不要断言 NAT4。
- **信令/WSS 不稳定、peer 主动离开、页面隐藏、用户取消**：不显示 NAT 提示。
- **无 peer / DataChannel 已 open**：不显示。
- 一次房间/一次尝试最多一次；新 peer/新房间可重评；NAT 探测覆盖率不足时只做失败提示，不主动断言。
- 建议在失败状态后加 10–15 秒宽限/去抖，过滤瞬态 `disconnected`。

### 4.3 提示内容

- 本地化、可关闭、非阻塞；样式接近现有“WebRTC 不可用/WS fallback 未启用”的通知或对话框，不改变主流程。
- 文案必须使用**推测**，例如：
  - 中文：“直连未能建立。你的网络可能是对称 NAT（NAT4）或 CGNAT；本 beta 没有 TURN 中继。可尝试更换网络，或使用带 TURN 的构建。”
  - 英文：“Direct connection could not be established. Your network may use symmetric NAT (NAT4) or CGNAT; this beta has no TURN relay. Try another network or use a TURN-enabled build.”
- 不显示原始候选、IP、端口、STUN URL 的错误详情或完整 SDP。
- 主动探测与失败提示应共享同一脱敏判定状态，避免两个不同文案互相矛盾。

### 4.4 实现边界

- NAT 探测应作为独立诊断函数/页面模块，不改变默认公共房、配对或正常连接流程；主应用只在已加入房间、已有 peer 或用户打开诊断时使用。
- 允许在 `RTCPeer`/`PeersManager` 的 ICE/connection 失败路径上收集脱敏状态（候选类型计数、是否 relay、是否同房、是否 WSS 稳定）；由 UI 触发一次通知。
- 优先复用现有事件/通知系统（`notify-user` 或现有 WebRTC 不可用提示）；新文案加入启用语言的本地化键，未翻译语言回退英文；同步检查 `${...}`/通知门禁。
- NAT 探测不得把 `NAT4-like` 作为连接失败的唯一判定；必须同时考虑 host-only、信令、IPv6、relay 状态。

### 4.5 页脚显示（REQ-305）

- 位置：现有 [index.html](../../../public/index.html#L167) 的 `span.badge-room-ip`（`footer.discovery` / `footer.on-this-network`）旁新增一个独立 badge；不改变原“您可以被发现: 在此网络上”的含义。
- 值只允许：
  - `NAT4-like`（同一本地基对不同 STUN 目标映射到不同公网端口/地址）；
  - `cone-like`（同一映射）；
  - `unknown` / `inconclusive`（样本不足、字段缺失、本地基不同）。
- 徽标 title/说明必须写“启发式，不能精确判定 NAT1～NAT4”；不显示 IP、端口、candidate 或 STUN 错误详情。
- 如果只有 host、没有 srflx，徽标显示 `NAT: unknown` 或 `STUN blocked`，不要显示 NAT4-like；失败提示另行分类。
- 新文案加入启用语言的本地化键，未翻译回退英文；同步通知/本地化门禁。
- **精确 NAT1～4 显示不在本 REQ**：需要可控 STUN/NAT 行为发现服务器（RFC 5780 `OTHER-ADDRESS`/`CHANGE-REQUEST` 或多地址探测），属于新的服务器需求，不能把客户端启发式标成准确 NAT 类型。

## 5. 验收

- **WSS**：新增定向测试在当前代码上先失败、修复后通过；完整 `npm run check`、`npm run test:check`、`npm run test:security`、完整浏览器回环（含 `--ice-probe --sw-log-privacy`）通过；无 `closed before established`/peerId 自重置；缓存世代 `.20`。
- **NAT 探测**：
  - 同一 PC 多 STUN、至少两条不同目标映射到不同公网端口 → `NAT4-like`；
  - 同一本地基映射到同一公网端口 → `cone-like`；
  - 只有一条、字段缺失或本地基不同 → `inconclusive`；
  - 探测结果与文案只含类型/计数，不含原始 IP/端口/candidate；
  - 主动提示与失败提示不重复、不矛盾。
- **提示**：
  - NAT4-like 主动提示一次；同房失败 + 双方 `srflx` + 无 relay → 失败提示一次；
  - 无 peer / DataChannel 已 open / 主动离开 / WSS 不稳定 → 不提示；
  - 只有 host 无 srflx → STUN/UDP/VPN 文案，不显示 NAT4；
  - 页脚徽标只显示 `NAT4-like/cone-like/unknown`，title 明确标注启发式；
  - 提示文案本地化、无原始 IP/端口/候选；
  - 失败后仍保留重试/换网路径。
- **真实 NAT4**：两台 NAT4 设备同房，等待超时后看到提示；仍不出卡片是预期，无 TURN。
- **文档**：`host-your-own`、ICE 探针页和两份 README 的对比表说明 STUN-only、NAT 启发式、无 TURN 与提示边界；`readme-locales.test.mjs` 2/2；不承诺中继或精确 NAT1～4。

## 6. 风险与未决

- NAT4-like 是**客户端启发式**，受 Chrome 本地端口策略、CGNAT、STUN 覆盖和样本数量影响，存在假阳性/假阴性；必须允许 `inconclusive`，提示使用“可能”。它不替代 RFC 5780 服务器行为发现。
- **NAT4 不是唯一失败原因**：host-only（VPN/防火墙/Chrome 策略）、IPv4/IPv6 不匹配、WSS/信令不稳定、无 TURN 时的中继需求、浏览器 ICE 异常都可能失败；提示与诊断必须分类，不能把一切失败都归因于 NAT4。
- VPN/代理可能同时造成 host-only 与 NAT4-like 失败；提示应使用“可能”，不把 VPN 直接判定为 NAT4。
- WSS 软重连要验证房间/配对状态保留，避免修复后重复 peer 或旧 peer 残留。
- 现有公共房/配对 Toast 不可靠；提示不得依赖 Toast 顺序，应由失败状态事件驱动。
- 缓存 `.20` 与本地化门禁需与主开发现有实现对齐。

## 7. 交付与边界

- 本 SPEC 不授权提交、推送、打标签、发布镜像或部署；主开发实施前应先获负责人批准并建立 PLAN-003。
- 实现完成后需生成独立 IMPLEMENTATION-006、独立 REVIEW-007；测试、缓存世代、文档和回滚（撤回网络重连/提示改动，保留 `.19` 旧缓存清理）一并记录。
- 如果负责人只想先修 WSS 自重置、不做 NAT 提示，可将 REQ-301 单独批复；REQ-302 保持 DRAFT，不阻塞 WSS 修复。