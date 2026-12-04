# REVIEW-002｜T-0002 C02 复审

任务：T-0002｜轮次：002（C02 复审）｜日期：2026-12-04 Asia/Shanghai｜审查者：`security-review`，独立只读审查 Agent，未参与实施或修复。关联 [SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)、[IMPLEMENTATION-002](IMPLEMENTATION-002.md)、[FIXES](FIXES.md)；前卷 [REVIEW-001](REVIEW-001.md)。基准 `372814cf19d13dcc77300b23f4ff9f638458bb42`；当前候选 `C02`，工作区 `D:\project\WispDrop` / `dev-custom`，未提交。

**结论：`PASS`（仅限本任务已批准的 SEC-01–SEC-04 候选范围）。** R-001（P1）已独立复验：`sdpMid`/`usernameFragment`/`sdpMLineIndex` 和整条信令上限均生效，正常的 SDP/ICE/`connected` 仍通过。R-002、R-003、R-005–R-008、R-010、R-011 已复验或按记录关闭；R-004 的代码缓解和记录已复验，但 D-005 的“负责人接受”仍未完成；R-009 仍开放（P2，需负责人授权 CI 依赖策略，不是候选阻断项）。本轮新发现 R-012（恢复 SEC-06 后重复 `room-secrets` 造成的数组增长）、R-013（`::ffff:` 文本归一化边缘）、R-014（IPv6 `/ip` 完整地址与 `/64` 限流键的表述差异）均为 P2，不阻断 SEC-01–04 候选范围，但应在正式验收/公开上线前处置或接受。没有 P0/P1 剩余；没有发现跨房串扰、伪造 `sender` 被转发或默认业务回退。本结论不等于正式验收、合并或发布；真实代理/浏览器/DataChannel/Docker/公网 ICE 仍未验证。

## 1. 候选身份与现场

- `git status --short --branch --untracked-files=all`：仅 `dev-custom`，无暂存差异；9 个已跟踪修改路径与 C01 相同（`dev/nginx/default.conf`、`docker-compose-dev.yml`、`docs/host-your-own.md`、`package.json`、`server/helper.js`、`server/index.js`、`server/peer.js`、`server/server.js`、`server/ws-server.js`）。C02 新增的候选文件仍是未跟踪；`public/`、`package-lock.json`、`LICENSE`、`.npmrc`、`Dockerfile` 和常规 Compose 无差异。`package.json` 只保留本地检查脚本；依赖未改。
- 按 [IMPLEMENTATION-002 的候选表](IMPLEMENTATION-002.md#L18-L46) 重新计算 23 个逐文件 SHA-256：**23/23 与表一致**；按 JavaScript 默认排序（这些路径全为 ASCII，与 UTF-16 码点序一致）拼接 `path + TAB + lowercaseSha256 + LF` 的 UTF-8 清单聚合为 **`7f9bbd1e6e96feb233ae72bc4a16097673c0a7e5234616f94eb517a8e9b60dde`**，与记录一致。表序即严格路径序，无 C01 的顺序问题。
- 候选表纳入的 T-0001 验证依赖与记录一致：[engineering-checks.yml](../../../.github/workflows/engineering-checks.yml) `1bd9b41c…`、[check-project.mjs](../../../dev/checks/check-project.mjs) `b66efb0e…`、[check-project.test.mjs](../../../dev/checks/check-project.test.mjs) `6f29d81a…`，与 T-0001 [IMPLEMENTATION-004](../T-0001-engineering-foundation/IMPLEMENTATION-004.md#L19-L22) 的哈希相同。`TASK.md`、`INDEX.md`、`PROGRESS.md`、`FIXES.md`、`IMPLEMENTATION-002.md`、`REVIEW-001/002` 按记录不纳入聚合，指针已另核。
- 本审查只读取、复跑命令和创建本文件；未修改业务源码、客户端、依赖、锁、许可证或既有记录，未安装依赖，未提交、推送、切换分支、stash、reset 或 clean。

## 2. 独立运行与证据

环境：Windows NT `10.0.26300.0`，PowerShell `5.1.26100.9818`，Node `v24.18.0`，npm `11.16.0`，Git `2.51.1.windows.1`。依赖为工作区既有安装，`npm ls --depth=0` 与锁一致；本审查未重新安装。

| 命令 / 方法 | 独立结果 |
| --- | --- |
| `npm run test:check` | **23 通过 / 0 失败**：14 个既有检查器测试 + 9 个安全单测（含 IPv6 /64、高估 N、PairKeyStore 每来源计数）。 |
| `npm run test:security` | **9 通过 / 0 失败**：SEC-01 ×2（非法标识/101 秘密）、SEC-02 ×4（每来源未决、单次消费/TTL、重连预算、创建速率/未决）、SEC-03 ×1、SEC-04 ×2。输出中的 malformed/fallback 日志为预期。 |
| `npm run check` | 退出 1；**23 JS、56 JSON、165 资源引用，4 个问题**：`lang/pt.json` 未预缓存；OG/Twitter 512 图缺失（各一条）；通知 128 图缺失。四项均在未改动的 `public/` 文件，与 AUDIT-001 ENG-04 一致；未另建 HEAD 工作树做逐字节对照。 |
| `node --check` / `git diff --check` | 9 个修改服务端 JS + 2 个新增测试，11/11 退出 0；`git diff --check` 退出 0，仅 Git 的 LF→CRLF 提示。 |
| 真实入口冒烟（本审查） | 在 `127.0.0.1:32123`、`--localhost-only`、`RATE_LIMIT=true`、`DEBUG_MODE=true`、`TRUST_PROXY=1`、`WS_FALLBACK=false`、`RTC_CONFIG=false`、`SIGNALING_SERVER=false` 启动：`/` 200 且含 HTML，`/config` 200（`signalingServer,buttons`），`/ip` 带 XFF `198.51.100.20` 返回 `198.51.100.20`，带 XFF `2001:db8:1:2::1` 返回完整 IPv6；WS 收到 `ws-config`/`display-name`（UUID 36），`join-ip-room` 后 IP 房 `198.51.100.20`、`peers=0`；启动日志打印“TRUST_PROXY must equal… prefer overwrite-style”。进程已终止，端口无监听。使用默认 Google STUN（非记录所称临时 RTC 配置），只验证 SEC-03/启动路径，不代表 EXT-01/ICE。 |
| 非法 `TRUST_PROXY` | `TRUST_PROXY=11`、`1.5` 均退出 1 并输出 `TRUST_PROXY must be an integer between 0 and 10`。 |
| 自行只读探针（端口 0，无文件写入） | ① 合法边界 `sdpMid=256`、`usernameFragment=1024`、`sdpMLineIndex=65535` 被接收；1025、257、65536、-1、1 MiB `usernameFragment` 和超 96 KiB 整条信令均被拒收；② 同一连接重复发送同一 `room-secrets` 秘密 5 次，`peer.roomSecrets.length` 从 1 增至 5；③ 一次发送 1001 个不同合法秘密，服务端 secret 房恰为 1000，第 1001 个被截断；④ `getRateLimitKey` 对同一 /64 返回相同键、跨 /64 不同；`/ip` 对 IPv6 返回完整地址，而键为 /64；⑤ `::ffff:c000:201` 被归一化为无效 `c000:201`，`0:0:0:0:0:ffff:c000:201` 归入全零 /64，而 `::ffff:192.0.2.1` 变成完整 IPv4。 |
| 未独立复跑 | `npm ci` 的 72 包精确计数、`npm view ws` 外部可达性、真实 Nginx/Cloudflare、浏览器/PWA/Android、DataChannel、Docker/Compose、公网 STUN/ICE、生产配置；CI 未执行。 |

## 3. R-001–R-011 复验结论

| 编号 | 结论 | 独立证据与说明 |
| --- | --- | --- |
| R-001 / P1 | **`VERIFIED`** | [ws-server.js](../../../server/ws-server.js#L204-L259) 对 `sdpMid`（≤256）、`usernameFragment`（≤1024）、`sdpMLineIndex`（0–65535）做显式检查；[ws-server.js](../../../server/ws-server.js#L183-L188) 在加入 `sender` 后检查整条 `signal` ≤96 KiB。集成的三个拒绝用例通过；本审查自己的探针确认 1 MiB、1025、257、65536、-1、整体超限均被拒，合法边界字段仍送达。 |
| R-002 / P2 | **`VERIFIED`** | [DECISIONS](DECISIONS.md#L11-L16) D-002 改为有界固定窗口并明确边界最多约两倍突发；实现 [rate-limiter.js](../../../server/rate-limiter.js#L1-L31) 仍是固定窗口；记录与实现一致。 |
| R-003 / P2 | **`VERIFIED`（残余已记录）** | [ws-server.js](../../../server/ws-server.js#L17)、[ws-server.js](../../../server/ws-server.js#L279-L288) 上限 1000；集成 101 秘密用例通过（101 个 `peers`）；本审查另发 1001 个秘密，服务端 secret 房为 1000。>1000 仍截断，已写入 [IMPLEMENTATION-002](IMPLEMENTATION-002.md#L9)、[FIXES](FIXES.md#L9)、[PROGRESS](PROGRESS.md#L17)。 |
| R-004 / P2 | **`VERIFIED`（记录）；接受仍开放** | 每来源未决 50（[ws-server.js](../../../server/ws-server.js#L334-L339)）与来源分离集成用例通过；全局未决 1000、同 NAT 共享、全局填充 DoS 和发起端确认写入 [DECISIONS D-005](DECISIONS.md#L32-L37)、[FIXES R-004](FIXES.md#L10)、[IMPLEMENTATION-002](IMPLEMENTATION-002.md#L10) 与 [PROGRESS](PROGRESS.md#L17)。记录清楚，但 D-005 标题/正文明确“待负责人接受”，尚无负责人接受记录；审查不能代替负责人签字。因 R-004 为 P2、发起端确认为 SPEC 非目标，本轮不因此单独判 `CHANGES_REQUESTED`；正式验收/公开上线前必须由负责人接受或另立产品任务。 |
| R-005 / P2 | **`VERIFIED`（含边缘 R-013）** | [client-ip.js](../../../server/client-ip.js#L69-L78) 的 `getRateLimitKey` 将 IPv6 归一到 /64，IPv4 保持完整；[peer.js](../../../server/peer.js#L33-L37) 供 WS 限额，[server.js](../../../server/server.js#L23) 供 HTTP；`Peer.ip`/IP 房仍用完整地址。单测与同 /64 共享、跨 /64 分离的集成用例通过；本审查直接探针一致。`/ip` 仍显示完整 IPv6，与 /64 键的表述差异见 R-014；`::ffff:` 文本边缘见 R-013。 |
| R-006 / P2 | **`VERIFIED`** | [host-your-own.md](../../host-your-own.md#L312-L352) 已移除“increase RATE_LIMIT/on Render RATE_LIMIT=5”的旧跳数说明，改为只启用限流 + `TRUST_PROXY` 精确跳数、覆盖型优先、高估风险、非法值退出；[development.md](../../development.md#L12-L24) 更新 `test:check`/`test:security` 描述、非法 `TRUST_PROXY` 退出 1、IPv6 /64 与本地依赖理由；[architecture.md](../../architecture.md#L15) 同步。 |
| R-007 / P2 | **`VERIFIED`** | 23/23 逐文件哈希一致，表序为严格路径序，聚合 `7f9bbd…` 精确命中；纳入 T-0001 的三个验证依赖（哈希与 T-0001 IMPLEMENTATION-004 一致）；排除了会变化的记录。 |
| R-008 / P2 | **`VERIFIED`（范围回退）** | `git diff`/文件核对确认 [peer.js](../../../server/peer.js#L179-L189) 的 `roomSecrets` 已恢复 HEAD 的 `in`/`delete` 行为，本候选不声称修复 SEC-06；`_leaveAllSecretRooms` 的副本迭代保留。范围回退成立；由此产生的已知 SEC-06 残余见 R-012。 |
| R-009 / P2 | **仍开放（DEFERRED，需授权）** | CI 仍只运行无依赖的 `test:check`/`check`（[engineering-checks.yml](../../../.github/workflows/engineering-checks.yml#L26-L27)），未接入 `test:security`；[development.md](../../development.md#L13-L18) 和 [IMPLEMENTATION-002](IMPLEMENTATION-002.md#L15) 记录本地依赖理由；[FIXES](FIXES.md#L15) 标 `DEFERRED（待授权）`。若要求 CI 覆盖集成测试，属 **要求负责人授权** 改变 CI 依赖策略（TASK 禁止未经授权变更），不是本候选的代码阻断项。 |
| R-010 / P2 | **`VERIFIED`** | [development.md](../../development.md#L24)、[host-your-own.md](../../host-your-own.md#L324-L352)、[architecture.md](../../architecture.md#L15) 明确 N 必须精确、覆盖型优先、高估 + 追加型会让客户端左值成为来源；[index.js](../../../server/index.js#L137-L142) 启动提示；单测记录高估边界。 |
| R-011 / P2 | **`VERIFIED`** | [IMPLEMENTATION-002](IMPLEMENTATION-002.md#L16) 将“静默丢弃”限定为非法房型、非成员删除/轮换和畸形 `signal`，并说明非法公共房号/配对码仍返回既有错误；SEC-02 测试名改为“bounds pair creation rate and pending count”，不再声称并发竞态。 |

## 4. SEC-01–SEC-04 与兼容性

### SEC-01

- 公共房号、秘密、配对码和房型仍有严格格式校验；`RoomRegistry` 的 `Map<roomType, Map<roomId, Map<peerId, peer>>>` 与对象身份成员判定未变。非法 `__proto__`/`constructor`、跨房型同名键、原型污染测试和合法五字母房创建/重入/隔离通过；C02 的 101 秘密用例还确认单消息不再受 C01 的 100 上限。未发现跨房 identifier 串扰。
- 残余：`room-secrets` 仍无按连接频率/总量上限（SEC-05 范围），配合 R-012 的数组增长可作为内存/CPU 压力来源；不影响本任务批准的 SEC-01 验收结论。

### SEC-02

- 5 分钟 TTL、成功先 `consume` 再通知、重复加入无效、前导零字符串、来源/全局加入限额、每来源未决 50、全局未决 1000 均在 [ws-server.js](../../../server/ws-server.js#L319-L404) 和 [pair-key-store.js](../../../server/pair-key-store.js#L38-L78) 中；集成验证单次消费、TTL、重连共享预算、伪造 `X-Forwarded-For` 在 `TRUST_PROXY=0` 时不改变预算、每来源上限和创建速率。固定窗口边界突发已在 DECISIONS 说明。
- 残余：全局/NAT 拒绝服务与 6 位码在线猜测仍在 D-005 记录，发起端确认未实现（[IMPLEMENTATION-002](IMPLEMENTATION-002.md#L76-L78)）；这是已批准 SPEC 非目标，未消除，需负责人接受/另立产品任务。`>1000` 秘密截断（R-003）和 R-009 的 CI 覆盖也仍开放。
- 说明：D-005 是**记录**，不是**接受**；本审查判 C02 达到代码/记录层面的 SEC-01–04 范围，但不把 D-005 标为已接受。

### SEC-03

- 默认 `TRUST_PROXY=0` 完全忽略 XFF/CF；1–10 时取 XFF 右侧第 N 个且必须 `isIP`，不足/非法回退 socket；HTTP `keyGenerator`、`/ip`、WS Peer 共用解析；非法 `TRUST_PROXY` 退出 1（本审查实测）。IPv6 限流键 /64、IPv4 完整、IP 房完整；同 /64 共享、跨 /64 分离的集成用例通过。开发 Nginx 覆盖 XFF、Compose 设 `TRUST_PROXY=1` 未变。
- 残余/边缘：R-013 的 `::ffff:` 文本归一化会返回无效来源；R-014 的 `/ip` 完整地址与 /64 键的表述差异；R-010 的部署高估风险仍依赖运维精确配置。均非正常客户端流程的阻断；真实代理链未验证。

### SEC-04

- `signal` 要求发送者是该房成员、收件人在同一房、`to` 为合法 UUID；`roomType` 白名单，IP 房取 `sender.ip`；`sender` 由服务端重写；只转发白名单 `sdp`/`ice`/`connected`。删除/轮换要求成员身份；`WS_FALLBACK=false` 不转发业务帧。集成覆盖非成员、跨房、超长 SDP、辅助字段超长、信号频率、删除/轮换授权和 IP 房路径；本审查自己的合法/超限探针通过。
- 结论：R-001 已修复，AC-004 的“合法 SDP/ICE/connected 正常传递且只带白名单字段和长度上限”成立（96 KiB 为 JS 字符串长度上限；正常 ASCII 信令等价，多字节内容未单独验收）。未发现跨房/伪造 sender/默认回退路径。

### 兼容性与记录

- **当前客户端：** 服务端到客户端的 `ws-config`、`display-name`、`peers`/`peer-joined`/`peer-left`、配对、公共房、`signal`（`sdp`/`ice`/`connected`、`roomType`/`roomId`/`sender`）字段未改；客户端到服务端的 `roomSecrets`、`pairKey`、`publicRoomId`、`createIfInvalid`、`roomType`/`roomId` 仍被接受。R-001 的上限对当前客户端正常值（小 SDP/ICE）无影响。C02 新增边界的唯一正常客户端影响是 IPv6 限额从完整地址变为 /64 共享；这属于已批准的 R-005 设计，且仅影响限额，不改变发现房。
- **旧 PWA/Android：** 仅源码字段级对照，未运行；旧版本若发送非当前形状的 `signal`、非布尔 `createIfInvalid` 或旧字母表秘密，可能被拒/静默丢弃。未验证，不记为兼容通过。
- **工程/记录：** `test:check` 23、`test:security` 9、`check` 4 个既有问题、`node --check`、`git diff --check`、冒烟和 `TRUST_PROXY` 非法退出均可复现；23 文件哈希/聚合精确。C02 记录比 C01 更准确，但仍不应把 D-005 接受、R-009 CI 或真实环境写成已完成。

## 5. 本轮新发现（R-012 起）

### R-012 / P2 / OPEN（SEC-06 残余，非本候选代码新增）— 重复 `room-secrets` 会增长 `peer.roomSecrets`

- 位置：[peer.js](../../../server/peer.js#L179-L189)、[ws-server.js](../../../server/ws-server.js#L279-L288)、[ws-server.js](../../../server/ws-server.js#L608-L612)；关联 [AUDIT-001 §3 SEC-06](../../../AUDIT-001.md#L69)。
- 证据：本审查探针在同一连接重复发送同一合法秘密 5 次，服务端 `peer.roomSecrets` 长度依次为 `1,2,3,4,5`。`addRoomSecret` 的 `roomSecret in this.roomSecrets` 对数组中的字符串值恒为 false，因而每次 `_joinRoom` 后都会 push；`removeRoomSecret` 的 `delete this.roomSecrets[roomSecret]` 对字符串键也不生效。C01 曾改为 `includes`/`splice`，C02 按 R-008 撤回以恢复 SEC-06 边界，于是基线行为回归。
- 影响：正常客户端只在连接时发送一次 `room-secrets`，不会触发；恶意或异常客户端可在单连接内重复发送（单消息最多 1000 条）使数组无界增长，并触发 1000 次房间 leave/rejoin/通知的 CPU/带宽开销。属已知 SEC-06 缺陷，HEAD 基线同样存在，不是 C02 相对基线的新回归，但 C02 的撤回让它重新进入候选；本任务批准范围不含 SEC-06，故为 P2 残余，不阻断 SEC-01–04 结论。
- 建议：由 SEC-06/容量任务处理（数组按值管理、限制每连接 `room-secrets` 消息频率/总量）；当前记录应保留该已知残余，不把 R-008 标为“SEC-06 已修复”。

### R-013 / P2 / OPEN（既有边缘，C02 未覆盖）— `::ffff:` 文本归一化可产生无效来源/限流键

- 位置：[client-ip.js](../../../server/client-ip.js#L3-L14)、[client-ip.js](../../../server/client-ip.js#L69-L78)。
- 证据：`normalizeAddress` 无条件剥掉任何以 `::ffff:` 开头的字符串。`isIP('::ffff:c000:201')` 为 6，但 `getClientIp` 返回 `c000:201`、`getRateLimitKey` 返回 `c000:201`（均非合法 IP）；`0:0:0:0:0:ffff:c000:201` 保持有效 IPv6 并被归入全零 /64；`::ffff:2001:db8:1:2` 也被剥成无效 `2001:db8:1:2`，而 `::ffff:192.0.2.1` 变成完整 IPv4。同一 IPv4-mapped 地址因文本形式不同会得到不同/无效的来源与限额键。
- 影响：正常 Node `remoteAddress`/常见代理使用点分 IPv4 映射形式，不触发；若可信代理或上游以十六进制或非点分形式写 XFF，来源会变成无效字符串，IP 房和 /64 限流键随之失真，可能分割来源预算或影响私有地址合并。需要控制可信来源头/代理配置才能利用，不是跨房读取；P2。该问题在 C01 已存在，C02 新增 /64 键使其更可见；不阻断本候选的正常部署路径，但应在 SEC-03/代理兼容后续修复。
- 建议：仅在剩余部分为合法点分 IPv4 时剥离 `::ffff:`；对 IPv4-mapped 的十六进制形式解析最后 32 位为点分 IPv4；非 IPv4-mapped 的 `::ffff:` 地址保持完整 IPv6。补 `::ffff:c000:201`、`0:0:0:0:0:ffff:c000:201`、`::ffff:2001:db8:1:2`、带 zone 的 IPv6 用例。

### R-014 / P2 / OPEN（文档/验收表述）— IPv6 `/ip` 显示完整地址，HTTP/WS 限流键为 /64

- 位置：[server.js](../../../server/server.js#L23-L47)、[client-ip.js](../../../server/client-ip.js#L69-L78)；关联 [SPEC-001](SPEC-001.md#L13) AC-003。
- 证据：冒烟中 `/ip` 对 XFF `2001:db8:1:2::1` 返回完整地址；同一地址的 `getRateLimitKey` 为 `2001:0db8:0001:0002::/64`。HTTP `keyGenerator` 和 WS 各限额器使用 /64，发现房和 `/ip` 使用完整地址。源代码的“来源解析”一致，但 AC-003 的“HTTP `/ip`、HTTP 限流键和 WS Upgrade 路径结果一致”在 IPv6 上不是字符串相等；文档虽说明 /64 和发现房完整，未明确 `/ip` 返回完整地址供人工核验。
- 影响：运维按 `/ip` 核对时看不到实际 /64 键，可能误判；不是权限绕过。P2，建议文档明确 `/ip` 是完整来源、限额键是 /64，或 `/ip` 同时显示两者；若 AC-003 要求字符串一致，则需调整 AC/实现并复验。
- 建议：在 [development.md](../../development.md#L24) 和 [host-your-own.md](../../host-your-own.md#L331-L352) 说明 `/ip` 与限额键的差异；补 HTTP IPv6 429 的键观测用例。

## 6. 未验证与范围外风险

- **D-005 接受：** 全局/NAT DoS 与 SEC-02 发起端确认仍未实现；D-005/FIXES/IMPLEMENTATION/PROGRESS 已记录，但负责人接受未完成。公开上线前需明确接受或另立产品任务；本卷不代替正式验收。
- **R-009 CI：** 仍只跑无依赖检查；`test:security` 只在本地。若要求 CI 覆盖，需负责人授权依赖安装策略；当前 PASS 不把 CI 当已通过。
- **R-003 残余：** >1000 单消息秘密仍截断；R-012 的 SEC-06 数组增长；R-005 的 /64 不能阻止拥有 /56 或更大 IPv6 分配的攻击者在多个 /64 间轮换；这些属 SEC-05/06 或后续容量任务。
- **测试覆盖：** 未动态强制前导零码实际生成；HTTP 429 的实际键未通过响应观测；整体 96 KiB 上限由本审查探针而非集成测试覆盖；`npm ci` 72 包计数、`npm view ws` 未复跑；CI 未运行。
- **真实环境：** 真实 Nginx/Cloudflare/代理链、浏览器 Chromium/Firefox/Safari/iOS、旧 PWA/Android、DataChannel 文件/文本、Docker/Compose、公网 STUN/ICE、生产配置均未验证；本审查的 `/`、`/config`、`/ip`、WS 只代表 Node 24 回环和合成客户端。默认 Google STUN 是 EXT-01 基线，不因冒烟而验收。
- **兼容性：** 旧客户端的 `signal`/秘密格式/`createIfInvalid` 未运行；当前客户端的字段形状为源码对照。R-001 的 96 KiB 上限按 JS 字符串长度（UTF-16 码元）计，非字节；正常 ASCII 信令等价，多字节内容未单独验收。
- **记录指针：** `TASK`/`INDEX` 仍以 `REVIEW-002` 待生成/待复验描述；本文件生成后由主开发更新 `TASK`/`INDEX`/`FIXES`，不修改历史卷。

## 7. 结论与下一步

- **结论：`PASS`（已批准的 SEC-01–SEC-04 候选范围）。** R-001 阻断项已独立复验；没有剩余 P0/P1。R-002、R-003、R-005–R-008、R-010、R-011 为 `VERIFIED`/按记录关闭；R-004 的记录和代码缓解 `VERIFIED`，但负责人接受仍开放；R-009 仍开放（P2/DEFERRED，需授权）；R-012–R-014 为 P2 残余/边缘。C02 达到本任务已批准的 SEC-01–04 范围；**不等于正式验收、合并、发布或部署**。
- **必须保留的条件：** D-005 的负责人接受、R-009 的 CI 授权（若要求覆盖）、R-012 SEC-06 残余、R-013/R-014 边缘与文档、SEC-05–07/EXT，以及真实代理/浏览器/DataChannel/Docker/公网验证，均不能因本 PASS 被视为完成。正式验收前应更新 `FIXES` 状态并由负责人确认这些条件。
- **下一步：** 主开发按本卷更新 `FIXES`（R-001…R-011 复核状态）并决定 R-012–R-014 的修复/接受；负责人在正式验收中明确接受 D-005 与 SEC-02 发起端确认风险，或另立 SEC-02/SEC-06/容量任务；若要求 CI 集成门禁，另行授权 CI 依赖策略。修复/接受后再做独立验收，不覆盖本卷。