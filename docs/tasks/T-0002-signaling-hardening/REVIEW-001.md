# REVIEW-001｜T-0002 信令层加固独立审查

任务：T-0002｜轮次：001（首次独立审查）｜日期：2026-12-04 Asia/Shanghai｜审查者：`security-review`，独立只读审查 Agent，未参与实施或修复。关联 [SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)；基准 `372814cf19d13dcc77300b23f4ff9f638458bb42`；候选为 `D:\project\WispDrop` / `dev-custom` 的未提交 `C01`。

**结论：`CHANGES_REQUESTED`。** SEC-01、SEC-02 的核心限额/生命周期、SEC-03 的统一来源解析与默认忽略伪造头、SEC-04 的成员关系、白名单、频率和删除/轮换授权均通过静态和本地集成核验，未发现 P0，未发现可借 identifier 跨房串扰、伪造 `sender` 被转发、或 `WS_FALLBACK=false` 时默认转发业务帧的路径。R-001（P1）仍然阻断：`signal` 只限制了 SDP 与 ICE `candidate`，没有限制 `sdpMid`/`usernameFragment` 等被原样转发的 ICE 子字段；实际探针已把 1,048,576 字符的 `usernameFragment` 转发给同房收件人，绕过 AC-004 的 ICE 长度限制要求（候选自身对 `candidate` 设 4 KiB），构成同房成员可利用的内存/带宽 DoS。其余 P2 是限额副作用、IPv6 前缀、部署文档/候选记录和范围治理问题。SEC-02 的发起端确认仍未实现且记录已标明，属批准范围外，需负责人明确接受或另行决定。未收到该接受，因此本记录不签发通过、验收、合并或发布结论。

## 1. 候选、现场与授权

- 按 [AGENTS.md](../../../AGENTS.md)、[PROTOCOL](../PROTOCOL.md)、[TASK](TASK.md)、[SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)、[DECISIONS](DECISIONS.md)、[PROGRESS](PROGRESS.md) 与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 恢复。审计 [AUDIT-001 §3](../../../AUDIT-001.md#L58-L70) 只作范围与证据，不当作实施授权。
- `git status --short --branch --untracked-files=all`：仅 `dev-custom`，无暂存差异；9 个已跟踪修改路径为 `dev/nginx/default.conf`、`docker-compose-dev.yml`、`docs/host-your-own.md`、`package.json`、`server/helper.js`、`server/index.js`、`server/peer.js`、`server/server.js`、`server/ws-server.js`。候选新增的 `server/client-ip.js`、`server/rate-limiter.js`、`server/pair-key-store.js`、`server/room-registry.js`、`dev/checks/security-unit.test.mjs`、`dev/checks/security.integration.test.mjs` 和 T-0002 记录为未跟踪。`public/`、`package-lock.json`、`LICENSE`、`.npmrc`、`Dockerfile` 及常规 Compose 无差异；依赖声明只有 `package.json` 新增本地检查脚本。
- 候选哈希按 [IMPLEMENTATION-001 的候选表](IMPLEMENTATION-001.md#L23-L46) 重新计算：20/20 个逐文件 SHA-256 与表一致；用表内顺序拼接 `path + TAB + lowercaseSha256 + LF` 的 UTF-8 清单聚合为 `35c250567e51a86799e744240c7894c2ee702b9c1fefb762b801c3742e6e39c7`，与记录一致。按记录文字“按路径排序”的严格顺序计算（`DECISIONS.md` 应位于 `PLAN-001.md`、`SPEC-001.md` 之前）则为 `1b2c3df896d3a5e440ff99df9abba3e9608835bb7b99590c8720dca29d1a462e`，与记录不一致；见 R-007。该表还漏列验证脚本依赖的未跟踪文件；见 R-007。
- 本审查只读取、复跑本地命令并创建本文件；未修改业务源码、客户端、依赖、许可证、配置或既有任务记录，未安装依赖，未提交、推送、切换分支、stash、reset 或 clean。

## 2. 独立运行与证据

环境：Windows NT `10.0.26300.0`，PowerShell `5.1.26100.9818`，Node `v24.18.0`，npm `11.16.0`，Git `2.51.1.windows.1`。依赖为工作区既有安装；`npm ls --depth=0` 与锁一致：express `4.22.3`、express-rate-limit `7.5.1`、ua-parser-js `1.0.41`、unique-names-generator `4.7.1`、ws `8.23.0`。

| 命令 / 方法 | 独立结果 |
| --- | --- |
| `git status --short --branch --untracked-files=all`、`git rev-parse HEAD`、`git diff --name-only` | HEAD 与基准一致，仅上述 9 个已跟踪修改；无暂存内容。`public/`、锁、许可证、依赖树无差异。 |
| `node --check`（9 个修改服务端 JS + 2 个新增测试） | 11/11 退出 0。 |
| `git diff --check` | 退出 0；仅 Git 的 LF→CRLF 提示，不是空白错误。 |
| `npm run test:check` | 21 通过 / 0 失败；14 个既有检查器测试 + 7 个新增无依赖安全单测。 |
| `npm run test:security` | 7 通过 / 0 失败；SEC-01 ×1、SEC-02 ×3、SEC-03 ×1、SEC-04 ×2。输出中的 `Websocket fallback is not activated on this instance.` 与 `WS: Received message with invalid shape` 是测试预期日志。 |
| `npm run check` | 退出 1；23 JS、56 JSON、165 资源引用，4 个问题：`public/service-worker.js` 未预缓存启用语言 `lang/pt.json`；`public/index.html` 的 Twitter/OG `twitter:image`/`og:image` 指向缺失的 `images/logo_transparent_512x512.png`；`public/scripts/ui.js` 通知图标指向缺失的 `/images/logo_transparent_128x128.png`。四项均在候选未改动的 `public/` 文件，与 AUDIT-001 ENG-04 记录一致；未另建 HEAD 工作树做逐字节对照。 |
| 真实入口冒烟（本审查） | 在 `127.0.0.1:32123` 以 `--localhost-only`、`RATE_LIMIT=true`、`DEBUG_MODE=true`、`TRUST_PROXY=1`、`WS_FALLBACK=false`、`RTC_CONFIG=false`、`SIGNALING_SERVER=false` 启动；`/` 200 且含 HTML，`/config` 200 且键为 `signalingServer,buttons`，`/ip`（带 `X-Forwarded-For: 198.51.100.20`）返回 `198.51.100.20`；WS 收到 `ws-config` 与 `display-name`（UUID 长度 36），`join-ip-room` 后收到 `roomId=198.51.100.20`、`peers=0`。进程已终止，端口无监听。该次使用默认 Google STUN（非记录所称临时 RTC 配置），仅验证 SEC-03/启动路径，不代表 EXT-01 或 ICE 验收。 |
| 非法 `TRUST_PROXY` 启动 | `TRUST_PROXY=11`、`abc`、`1.5` 均退出 1 并输出 `TRUST_PROXY must be an integer between 0 and 10`。 |
| 额外只读探针（Node 标准输入，端口 0，无文件写入） | ① 同房两客户端，合法 `ice.candidate` 下发送 1,048,576 字符 `usernameFragment`，收件人实际收到该字段，长度 `1048576`；② 一次发送 101 个合法秘密，服务端只回送 100 个 `peers`（`roomType=secret`），第 101 个被静默丢弃；③ 单跳追加型 XFF `1.2.3.4, 198.51.100.7` 在 `TRUST_PROXY=1/2/3` 下分别解析为 `198.51.100.7`、`1.2.3.4`、`127.0.0.1`。 |
| 未独立复跑 | `npm ci` 的具体 72 包计数、`npm view ws` 外部可达性、真实 Nginx/Cloudflare/代理链、浏览器/PWA/Android、DataChannel、Docker/Compose、公网 STUN/ICE、生产配置。上述均不记为通过。 |

逐文件哈希与表一致并不等于整棵工作区可复现：`package.json` 的 `check`/`test:check` 调用的 [check-project.mjs](../../../dev/checks/check-project.mjs) 与 [check-project.test.mjs](../../../dev/checks/check-project.test.mjs) 是 T-0001 的未跟踪文件，未列入候选表；本审查在现有工作区运行，未声称 HEAD 加候选路径即可重建该树。详见 R-007。

## 3. 逐项核验

### SEC-01（REQ-001 / AC-001）：房间、秘密与配对码

- 标识校验在进入状态前完成：公共房号 `^[a-z]{5}$`、秘密 `randomizer` 字母表 64–256 位、配对码 6 位 ASCII 数字、房型白名单，见 [helper.js](../../../server/helper.js#L67-L84)。`RoomRegistry` 以 `Map<roomType, Map<roomId, Map<peerId, peer>>>` 分开房型，成员判定用对象身份，见 [room-registry.js](../../../server/room-registry.js#L6-L63)。
- 集成与单测覆盖了非法公共房号/`__proto__`、跨房型同名键、`Object.prototype` 未被污染、合法五字母房创建/重入、公共房隔离、`signal` 跨房拒绝；未发现仍可借 identifier 或继承键串扰的路径。`__proto__`/`constructor` 只是 Map 的普通键或在校验阶段被拒绝，不会写入对象原型。
- 创建/重入语义清楚：公共房只在 `createIfInvalid === true` 时隐式创建，否则返回 `public-room-id-invalid`；`join-room` 先离开同 ID 旧成员再通知，避免重连出现 `peer-left` 晚于 `peer-joined`。新建空房会发送空 `peers`，属于必要的行为修正。
- 未通过点：`room-secrets` 每消息 100 条上限会静默截断合法客户端（R-003）；不构成 SEC-01 串扰，但属于兼容/隐私边界。未发现 P0/P1 的跨房越权。

### SEC-02（REQ-002 / AC-002）：配对码生命周期与限额

- 短码 5 分钟 TTL、成功加入先 `consume` 再通知、重复加入返回 `pair-device-join-key-invalid`；前导零由 `crypto.randomInt(1000000, 1999999).toString().substring(1)` 保留，格式校验为 `^\d{6}$`，见 [ws-server.js](../../../server/ws-server.js#L322-L340)、[pair-key-store.js](../../../server/pair-key-store.js#L38-L53)。不按具体失败码封锁来源。
- 来源加入 10 次/10 秒、全局加入 1000 次/10 秒、来源发起 5 次/10 秒、全局未决 1000；限流器按 `sender.sourceIp` 键，跨重连共享，见 [ws-server.js](../../../server/ws-server.js#L22-L49)、[rate-limiter.js](../../../server/rate-limiter.js#L3-L31)。集成测试验证了重连共享预算、伪造 `X-Forwarded-For` 在 `TRUST_PROXY=0` 时不改变预算、TTL 后不可用、单次消费和未决上限。
- 过期清理为惰性：`_expirePairKeys` 只在配对发起/加入时执行；在没有后续配对操作时，过期条目和创建者所在的空秘密房会保留到下一次配对动作或断连。由于最多 1000 条且 `get` 已拒绝过期码，不构成可用性/保密性缺陷，但记录中的“过期清理”应明确其为惰性。
- 残余风险：6 位码在线猜测仍在 TTL 内可行。单来源 10 次/10 秒在 5 分钟内约 300 次，命中率约 0.03%；若攻击者能轮换来源达到全局 100 次/秒，则约 30,000 次/5 分钟、单码约 3%，1000 个未决码时可能产生约 30 次误配对。发起端确认仍未实现，但 [IMPLEMENTATION-001](IMPLEMENTATION-001.md#L70-L76)、[DECISIONS](DECISIONS.md#L10-L15)、[PROGRESS](PROGRESS.md#L20) 均已标明，属 SPEC 非目标；公开上线前需负责人明确接受或产品层另行实现。本审查不把它当作隐藏缺陷，但也不能当作已消除。
- 可用性副作用：全局未决上限 1000 可被约 7 个来源（各 5 次/10 秒）持续填满，合法用户随后收到 `join-key-rate-limit`；同 NAT 用户共享来源预算；IPv6 按完整地址计数可被 /64 轮换绕过。见 R-004、R-005。

### SEC-03（REQ-003 / AC-003）：可信来源解析

- `getClientIp` 在 `TRUST_PROXY=0`（默认）时完全不读 `X-Forwarded-For`/`CF-Connecting-IP`；配置 1–10 时取 XFF 从右往左第 N 个 token，必须通过 `net.isIP`，不足/非法回退 socket 地址，见 [client-ip.js](../../../server/client-ip.js#L20-L39)。IPv4-mapped `::ffff:`、方括号 IPv6、数组头、带端口 token 均有单测覆盖。
- `Peer.sourceIp` 在本地私网/环回合并前解析，用于限额；`Peer.ip` 继续用于 IP 房，见 [peer.js](../../../server/peer.js#L33-L65)。HTTP 限流 `keyGenerator`、`/ip` 与 WS `Peer` 共用同一函数，见 [server.js](../../../server/server.js#L14-L49)。本审查的真实入口冒烟确认 `/ip` 与 WS 的 IP 房对同一 XFF 解析一致；集成测试还确认私网地址合并 IP 房但保留独立限额来源。
- `TRUST_PROXY` 解析/范围在 [index.js](../../../server/index.js#L60-L70)；非法值退出 1（本审查复跑 11/abc/1.5）。开发 Nginx 两个 server 均以 `$remote_addr` 覆盖 XFF，开发 Compose 设 `TRUST_PROXY=1`，见 [default.conf](../../../dev/nginx/default.conf#L6-L12)、[docker-compose-dev.yml](../../../docker-compose-dev.yml#L7-L13)。
- 未发现端口/数组/私有地址的既知绕过；`CF-Connecting-IP` 已不再参与身份。高 N 误配是条件性风险：单跳追加型代理下 `TRUST_PROXY=2` 会把客户端可伪造的左值当作来源（本审查探针已验证），见 R-010；开发配置为覆盖型 `TRUST_PROXY=1`，不受该例影响。部署文档仍残留旧 `RATE_LIMIT` 调跳数说明，见 R-006。

### SEC-04（REQ-004 / AC-004）：转发、白名单与秘密房授权

- `signal` 发送者必须是该房真实成员，收件人必须在同一房且不是发送者；`roomType` 白名单，IP 房 `roomId` 由服务端取 `sender.ip`，见 [ws-server.js](../../../server/ws-server.js#L155-L195)。`sender` 由服务端重写，客户端自带的 `to`/`sender`/多余字段不会进入信号。删除/轮换秘密房要求请求者是成员，见 [ws-server.js](../../../server/ws-server.js#L288-L304)、[ws-server.js](../../../server/ws-server.js#L439-L459)。
- 集成测试覆盖：非成员信号、跨房收件人、白名单对象键、超长 SDP 被丢弃、只发 `connected`、每秒频率限制、非成员删除/轮换被忽略、`WS_FALLBACK=false` 时 `text` 不转发、IP 房信号使用服务端房号。未发现跨房转发、伪造 `sender` 被接受或默认回退转发的路径。
- **不通过点：** ICE 白名单只限制了 `candidate`（4 KiB），`sdpMid` 与 `usernameFragment` 只做“字符串或 null”检查，无长度上限，见 [ws-server.js](../../../server/ws-server.js#L219-L235)。本审查实际把 1 MiB `usernameFragment` 转发成功。这是 AC-004 “长度上限”未覆盖全部转发字段，属 P1，见 R-001。
- 记录已声明的 SEC-04 范围外项（设备标识/能力与路由职责分离、秘密生命周期协议重设计）仍未做；不把它当作本候选的缺陷，但公开上线前不能声称 SEC-04 全部关闭。

### 兼容性与工程记录

- **服务端到客户端字段：** `ws-config`、`display-name`、`peers`/`peer-joined`/`peer-left`、`pair-device-initiated`/`pair-device-joined`/`pair-device-canceled`、`join-key-rate-limit`、`secret-room-deleted`/`room-secret-regenerated`、`public-room-created`/`public-room-id-invalid`/`public-room-left`、`ping`/`pong` 的形状未变；`signal` 仍回填 `roomType`/`roomId`/`sender`（`sender` 只有 `id`/`rtcSupported`），并保留当前客户端的 `sdp`/`ice`/`connected`。当前客户端 `_sendSignal` 的 SDP 为 `RTCSessionDescription` 的 `type`/`sdp`，ICE 为 `RTCIceCandidate.toJSON()` 的 `candidate`/`sdpMid`/`sdpMLineIndex`/`usernameFragment`，均在白名单内；正常消息流未发现字段删除。
- **客户端到服务端：** 当前 `network.js` 发送的 `roomSecrets` 数组、`pairKey` 字符串、`publicRoomId` 小写五字母、`createIfInvalid` 布尔、`roomType`/`roomId` 均在服务端接受范围。`signal` 频率上限 1000/10 秒远高于正常协商。`_onJoinPublicRoom` 现在严格要求 `createIfInvalid === true`；当前客户端两处触发均为布尔，未发现破坏当前流程。
- **老 PWA/Android：** 仅做源码字段级对照，未运行任何旧客户端。旧版本若发送非布尔 `createIfInvalid`、非当前形状的 `signal` 或旧秘密字母表，可能被静默丢弃；尤其旧秘密若含新正则不接受的字符，会被拒绝。未验证，不记为兼容通过。
- **客户端/存储/依赖/品牌：** 未修改 `public/`、IndexedDB/localStorage、PWA 缓存、依赖版本、锁、许可证或品牌；`package.json` 只增加本地脚本。`npm ls` 与锁一致。
- **记录：** `test:check`/`test:security`/`check` 的数字与退出状态、`node --check`、`git diff --check`、`TRUST_PROXY=11` 与冒烟结果均可复现；候选 20 文件哈希一致。记录仍有 R-002（“滑动窗口”实为固定窗口）、R-006（部署/开发文档与实现不一致）、R-007（哈希排序与候选范围不自洽）、R-011（“静默丢弃”“并发生效”表述过宽）等治理/准确性问题。

## 4. 发现清单

以下 R-001 起为本轮新发现；未沿用 T-0001 的问题号。P0 未发现；P1 必须解决或由负责人明确接受后才能放行；P2 需修复、记录或接受。

### R-001 / P1 / CONFIRMED — ICE 辅助字段绕过 4 KiB 长度上限

- 位置：[ws-server.js](../../../server/ws-server.js#L219-L235)。
- 证据：`MAX_ICE_CANDIDATE_LENGTH = 4096` 只检查 `ice.candidate`；`ice.sdpMid`（226–228）与 `ice.usernameFragment`（232–234）只检查类型，不检查长度；`sdpMLineIndex` 只检查整数。本审查以同房两客户端发送 `ice: {candidate: 'candidate:1', usernameFragment: 'u'.repeat(1048576)}`，收件人收到完整 1,048,576 字符并按普通 `signal` 接收。`ws` 默认 `maxPayload` 为 104,857,600 字节，SEC-05 未在本任务修复。
- 影响：任一同房成员（公共房只需知道房号；秘密房成员本身可信度由秘密决定）可把远超 4 KiB 的 ICE 数据转发给收件人，绕过 AC-004 的“ICE 长度上限”，造成浏览器/服务端内存、带宽和重传压力；`sdpMid` 同样可被滥用。没有跨房或伪造 sender 问题，但确实是同一房内的可用性攻击面，且该项属于 REQ-004 可直接修复的实现缺口。
- 建议：为 `sdpMid`、`usernameFragment` 设置小的显式上限（如 256/1024 字符），为 `sdpMLineIndex` 限定合理整数范围，或对转发后的 `signal` 施加整体字节上限；增加超长辅助字段的集成测试。若决定依赖全局 `maxPayload`，那属于 SEC-05，需另获授权，不能作为本候选已满足 AC-004 的证据。

### R-002 / P2 / CONFIRMED — “滑动窗口”记录与固定窗口实现不符

- 位置：[rate-limiter.js](../../../server/rate-limiter.js#L1-L31)、[DECISIONS](DECISIONS.md#L10-L15)。
- 证据：实现注释和 `take` 逻辑是固定窗口（`resetAt = now + windowMs`，窗口内计数），DECISIONS D-002 却称“来源加入 10 次/10 秒、全局加入 1000 次/10 秒、来源发起 5 次/10 秒、全局未决上限 1000”均为“有界滑动窗口”。全局未决上限也不是窗口。
- 影响：记录/决策夸大速率语义；固定窗口在重置边界允许最多约两倍短期突发，影响对猜测攻击的定量描述，但不改变核心 TTL/单次消费。
- 建议：把 DECISIONS 改为“有界固定窗口”并说明边界突发；或改为滑动窗口/令牌桶后再声称。数值与 AC 不变。

### R-003 / P2 / CONFIRMED — 每消息 100 个秘密的静默截断影响多设备客户端

- 位置：[ws-server.js](../../../server/ws-server.js#L17)、[ws-server.js](../../../server/ws-server.js#L266-L286)；客户端 [network.js](../../../public/scripts/network.js#L235-L241)、[ui.js](../../../public/scripts/ui.js#L1646-L1658)。
- 证据：服务端只处理 `roomSecrets.slice(0, 100)`；客户端在连接时和“清空所有配对”时把全部秘密放在一个消息中。本审查探针一次发送 101 个合法秘密，只收到 100 个 `peers`（第 101 个未加入）；代码上第 101 个 `room-secrets-deleted` 也不会被处理。
- 影响：拥有 100 个以上配对秘密的用户重连后部分设备不可见；执行“清空配对”时第 101 个起的秘密未从服务端房间移除，而浏览器已清空本地数据，形成“界面已清空但服务端仍保留房间”的隐私/一致性问题。当前正常用户远低于 100，故 P2。
- 建议：客户端分批发送，或服务端提供有总量边界的批量处理并在记录中写明上限；清空操作应分页/确认完成；增加 >100 的集成测试。

### R-004 / P2 / CONFIRMED — 全局未决上限与按来源预算可被用来拒绝合法配对（NAT 连带）

- 位置：[ws-server.js](../../../server/ws-server.js#L24-L31)、[ws-server.js](../../../server/ws-server.js#L306-L320)、[ws-server.js](../../../server/ws-server.js#L350-L357)、[ws-server.js](../../../server/ws-server.js#L420-L423)。
- 证据：全局未决上限 1000；发起限额 5 次/10 秒；加入限额 10 次/10 秒/来源、全局 1000 次/10 秒；全部按 `sender.sourceIp`。约 7 个来源、每 10 秒各发起 5 次，即可在约 5 分钟 TTL 内持续维持约 3.5 个/秒的填充，足以占满 1000 个未决码；耗尽后合法发起也收到 `join-key-rate-limit`。同 NAT 用户共享加入/发起/公共房/信号预算，单个滥用者可影响同出口的合法用户。
- 影响：可用性/误锁风险，尤其公共配对开启且 NAT 用户多时；不是绕过认证或跨房数据暴露，也不会误删现有配对。IMPLEMENTATION/PROGRESS 未记录这一 DoS 取舍。建议：至少记录为残余风险并要求负责人接受；考虑“每 peer + 每来源”组合限额、全局发起速率、过期优先回收或监控告警；补饱和状态下合法用户仍可配对的测试。

### R-005 / P2 / CONFIRMED — IPv6 按完整地址而非前缀限额，可借 /64 轮换绕过按来源预算

- 位置：[client-ip.js](../../../server/client-ip.js#L35-L38)、[rate-limiter.js](../../../server/rate-limiter.js#L12-L31)、[server.js](../../../server/server.js#L23)。
- 证据：解析结果原样作为 key；未做 /56 或 /64 聚合；HTTP 限流与 WS 各限流器都如此。拥有 IPv6 /64 的客户端可轮换地址绕过 10 次/10 秒配对加入、5 次/10 秒发起、10 次/10 秒公共房加入、1000 次/10 秒信号和 HTTP 1000 次/5 分钟。全局加入 1000 次/10 秒仍限制配对猜测总量，但公共房、信号和 HTTP 没有相应全局上限。
- 影响：按来源限额的目标被部分架空；IPv6 攻击者可更高强度猜测或占用公共房/HTTP 资源。该行为在基线也按连接/地址计，不是本候选引入的新回归，但作为 SEC-02/SEC-03 的剩余绕过应记录。建议：限流键对 IPv6 归一化到 /56 或 /64（`Peer.ip` 的 IP 房合并保持独立语义），或增加全局上限；补 IPv6 轮换测试。不要把该聚合错误用于 `Peer.ip` 发现分组。

### R-006 / P2 / CONFIRMED — 部署/开发文档仍与实现矛盾，可能让升级者跳过 `TRUST_PROXY`

- 位置：[host-your-own.md](../../host-your-own.md#L311-L323)、[host-your-own.md](../../host-your-own.md#L328-L342)、[host-your-own.md](../../host-your-own.md#L217-L223)、[development.md](../../development.md#L12-L23)。
- 证据：新加的说明说“numeric RATE_LIMIT values no longer set proxy hops”，但同一节旧的步骤仍写“increase RATE_LIMIT by one”和“on Render you must use RATE_LIMIT=5”，`start:prod` 仍被描述为 `RATE_LIMIT=5` 快捷方式；升级者若照旧只设 `RATE_LIMIT=5` 而不设 `TRUST_PROXY`，HTTP 限流键和 IP 房会退化为代理地址，所有客户端共享 1000 次/5 分钟预算并互相发现，属于可用性/隐私回归。`development.md` 称“未配置或数值不合法时回退 socket 地址”，但 [index.js](../../../server/index.js#L63-L69) 对非法 `TRUST_PROXY` 直接退出 1（本审查已实测）；`development.md` 的 `test:check` 仍只描述 `check-project.test.mjs`，实际还运行 `security-unit.test.mjs`。
- 影响：运维误配和错误预期；不是代码漏洞，但 W-004 的文档同步尚不完整，且与 AC-003 的迁移场景直接相关。建议：重写旧 `RATE_LIMIT` 调跳数段落为 `TRUST_PROXY`，明确“非法值退出”和“N 必须精确匹配”，更新 `test:check` 描述和 `start:prod` 说明，加入升级迁移提示。

### R-007 / P2 / CONFIRMED — 候选哈希记录规则不自洽且漏列验证依赖

- 位置：[IMPLEMENTATION-001](IMPLEMENTATION-001.md#L23-L46)、[package.json](../../../package.json#L7-L13)。
- 证据：20 个逐文件哈希、表序聚合均与记录一致；但记录声称“按路径排序”，表内 `SPEC-001.md`、`PLAN-001.md`、`DECISIONS.md` 的顺序并非严格路径序；按严格排序（`DECISIONS` 在前）计算聚合为 `1b2c3df896d3a5e440ff99df9abba3e9608835bb7b99590c8720dca29d1a462e`，与记录 `35c250...` 不同。另 `package.json` 的 `check`/`test:check` 依赖 `dev/checks/check-project.mjs`、`dev/checks/check-project.test.mjs`（T-0001 的未跟踪文件）以及 CI 依赖的 `.github/workflows/engineering-checks.yml`，这些均未列入候选表；HEAD 本身不含它们。
- 影响：按记录声称的算法重算会得到不同结果；仅按表序可复现，说明记录规则与实物不一致。即使核心 20 路径一致，HEAD + 候选表也不能重建通过 `npm run check`/`test:check` 的工作区，审查和集成证据的可复现边界不完整。建议：明确“按表序”还是“按路径排序”并重算；把验证依赖的未跟踪文件（或 T-0001 候选的哈希/引用）纳入候选身份，或明确声明这是跨任务前置条件；更新候选指针后再复审。

### R-008 / P2 / CONFIRMED — `server/peer.js` 的秘密数组修正属于 SEC-06，超出 TASK 禁区

- 位置：[TASK](TASK.md#L6)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md#L13)、[peer.js](../../../server/peer.js#L177-L188)、[AUDIT-001 §3](../../../AUDIT-001.md#L69)。
- 证据：把 `roomSecrets` 的 `in`/`delete` 改为 `includes`/`splice`，正是 AUDIT-001 SEC-06 所列数组缺陷；TASK 禁止 SEC-05–SEC-07 或要求另获授权。记录称之为“支撑性修正”，并声明不代表 SEC-06 连接替换/幂等关闭已修复。
- 影响：这是有用的、范围很小的必要修正（新秘密清理依赖真实数组语义），但确实触碰禁区；若不单独记录接受，会破坏范围审计的边界。建议：负责人在 DECISIONS/PROGRESS 明确接受该支撑性改动，或把它拆入 SEC-06 后续任务；不要把本候选记为 SEC-06 已修复。

### R-009 / P2 / CONFIRMED — 安全集成测试未接入 CI，且若干 AC 证据仍是局部/间接

- 位置：[.github/workflows/engineering-checks.yml](../../../.github/workflows/engineering-checks.yml#L26-L27)、[package.json](../../../package.json#L12)、[PLAN-001](PLAN-001.md#L11)、[security.integration.test.mjs](../../../dev/checks/security.integration.test.mjs#L120-L472)。
- 证据：CI 只运行 `npm run test:check` 与 `npm run check`，没有 `npm ci` 或 `npm run test:security`；`test:security` 需要 express/ws，记录也说明需锁定依赖。现有集成测试未覆盖：强制生成前导零配对码、HTTP 限流实际 429 键、过高 N/追加型 XFF、超长 ICE 辅助字段、>100 秘密、全局未决饱和与 NAT 连带、IPv6 轮换。
- 影响：未来 HTTP/WS 安全回归只会在本地手动跑；本候选的关键证据仍是“本地通过”。不是本次代码缺陷，但属于验证治理缺口，且与 R-001/R-004/R-005 的回归测试建议直接相关。建议：增加隔离 CI 作业执行 `npm ci --ignore-scripts` + `test:security`，或明确记录不接入的理由与替代门禁；优先补 R-001 的测试。

### R-010 / P2 / CONFIRMED — `TRUST_PROXY` 高估跳数 + 追加型代理会让客户端伪造左值成为来源

- 位置：[client-ip.js](../../../server/client-ip.js#L34-L38)、[host-your-own.md](../../host-your-own.md#L328-L342)。
- 证据：单跳追加型代理下，客户端发送 `X-Forwarded-For: 1.2.3.4`，代理追加真实地址后为 `1.2.3.4, 198.51.100.7`；`TRUST_PROXY=1` 取 `198.51.100.7`（安全），`TRUST_PROXY=2` 取 `1.2.3.4`（客户端伪造），`TRUST_PROXY=3` 回退 `127.0.0.1`。文档只说“可信代理数”，没有强调 N 必须精确等于实际追加跳数、高估不安全；旧 RATE_LIMIT 步骤还鼓励试数。
- 影响：若运维把 N 设高，攻击者可控制 IP 房归属和限额键，绕过 R-004/R-005 的预算；若设低则聚合，安全但可用性下降。开发配置用覆盖型 N=1，不受此例影响；生产必须明确。建议：文档写明“N 必须等于实际可信代理跳数；覆盖型代理为 1，追加链要求每跳都追加，高估可被伪造”，启动日志增加提示；增加高估场景测试；考虑只接受覆盖型头作为推荐部署。

### R-011 / P2 / CONFIRMED — 记录对“静默丢弃”和“并发”验证的表述过宽

- 位置：[IMPLEMENTATION-001](IMPLEMENTATION-001.md#L18)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md#L54)、[security.integration.test.mjs](../../../dev/checks/security.integration.test.mjs#L241-L261)。
- 证据：实现中非法公共房号和非法配对码会分别发送已有的 `public-room-id-invalid`/`pair-device-join-key-invalid`，并非都“静默丢弃”；只有非法房型、非成员删除/轮换和畸形 `signal` 是静默。SEC-02 测试“pending pair creation rate and concurrency”实际是顺序发送两次 `pair-device-initiate` 验证上限，没有并发加入/并发消费的竞态用例。
- 影响：记录比实现/证据更强，容易被误读为所有非法输入均无客户端反馈、并发路径已被测试；不影响代码结论，但降低记录可信度。建议：把“静默丢弃”限定为具体类型，或在测试中补错误响应断言；将“并发”改为“上限/重复发起”，若需声称并发安全则补真实并发测试。

## 5. 未验证与范围外风险

- **SEC-02 发起端确认：** 未实现，已在 [IMPLEMENTATION-001](IMPLEMENTATION-001.md#L70-L76)、[DECISIONS](DECISIONS.md#L10-L15)、[PROGRESS](PROGRESS.md#L20) 标明；属 SPEC-001 非目标。公开上线前需负责人明确接受剩余猜测风险或另行实现，不能用本候选替代。
- **SEC-04 设备标识/能力与路由职责分离、秘密生命周期协议重设计：** 未做，属非目标；不把当前成员校验描述为完整 SEC-04 关闭。
- **SEC-05–SEC-07/EXT：** 未处理；仍无全局 `maxPayload`、连接/房间上限、Origin/路径策略、`room-secrets` 按连接频率限制、`_send` 的有效 readyState 检查、重复 peer ID/关闭幂等和日志脱敏。IMPLEMENTATION 已记录其中多项；这些不是本候选应被追责的新回归，但意味着本轮不能宣称为完整信令安全加固。
- **真实环境：** 未运行真实 Nginx/Cloudflare/代理链、浏览器 Chromium/Firefox/Safari/iOS、PWA/Android 旧客户端、DataChannel 文件/文本、Docker/Compose、公网 STUN/ICE、生产配置。真实入口冒烟只证明本机回环的 HTTP/WS 静态字段；不代表部署、代理、ICE 或传输验收。
- **旧客户端：** 字段级对照未发现当前客户端会断的字段，但旧秘密字母表、非布尔 `createIfInvalid`、旧 `signal` 形状均未运行验证；若存在不合新格式的旧秘密，服务端会静默拒绝。属于未验证兼容风险。
- **测试/记录：** `npm ci` 的具体 72 包计数和 `npm view ws` 外部可达性未独立复跑；前导零实际生成未动态强制；HTTP 429 的键未直接通过响应观测；`node --check` 只覆盖语法；`npm run check` 的四项为未改动 public 文件的既有诊断，不等于候选全绿。
- **治理指针：** `TASK`/`INDEX` 仍写“独立审查待分配/待生成 REVIEW-001”；本文件生成后需由主开发更新指针、建立/更新 `FIXES.md` 并决定 R-001 的修复与复验。本审查不修改这些记录。

## 6. 结论与下一步

- **结论：`CHANGES_REQUESTED`。** R-001（P1）是阻断项：AC-004 的 ICE 长度上限不完整，且可通过同房成员的实际消息触发；修复并补集成测试后再交未参与修复的审查者复验。R-002–R-011 为 P2，需修复记录、由负责人明确接受，或在后续任务中单列；不能以“本地 7/7 通过”覆盖这些范围/记录问题。
- **已确认通过的部分：** SEC-01 的格式校验/Map 隔离/成员身份、SEC-02 的 TTL/单次消费/重连共享预算/未决上限、SEC-03 的默认忽略伪造头/右侧第 N 跳/非法启动/HTTP 与 WS 一致来源，以及 SEC-04 的成员校验/白名单主体/频率/删除轮换/默认回退关闭。未发现 P0。
- **候选身份：** 20/20 逐文件哈希一致；表序聚合 `35c250...` 一致；但 R-007 指出“按路径排序”不自洽且漏列验证依赖。结论只适用于本工作区当前未提交实物，不能转移到同 HEAD 的另一工作区或变更后的候选。
- **下一步：** 由任务维护者按本记录建/更新 `FIXES.md`，优先修 R-001 并添加超长 `sdpMid`/`usernameFragment` 的集成断言；同时处理 R-006/R-007 的文档与候选身份，决定 R-004/R-005/R-010 的接受或后续项，以及 SEC-02 发起端确认的产品决策。修复后递增审查版本，不覆盖本卷；本卷不签发验收、合并、发布或部署。