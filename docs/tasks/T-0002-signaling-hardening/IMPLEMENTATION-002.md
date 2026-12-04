# IMPLEMENTATION-002｜SEC-01–SEC-04 复审修复候选

任务：T-0002｜主开发 Agent｜2026-12-04 Asia/Shanghai｜有效 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜基准 `372814cf19d13dcc77300b23f4ff9f638458bb42`。未提交、未合并、未发布。本版承接 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)，按 [REVIEW-001](REVIEW-001.md) 修复后作为当前候选 `C02`；C01 及原审查保留为历史。

## 修复内容

- **R-001（P1）**：`signal` 的 ICE 白名单新增 `sdpMid` ≤256、`usernameFragment` ≤1024、`sdpMLineIndex` 0–65535，并在加入 `sender` 后限制整条转发信令 ≤96 KiB；超长/类型不符仍丢弃。集成测试新增 1 MiB `usernameFragment`、257 字符 `sdpMid`、越界 `sdpMLineIndex` 三个拒绝用例；原有合法 SDP/ICE/`connected` 用例继续通过。
- **R-002**：[DECISIONS](DECISIONS.md) 将限额改写为“有界固定窗口（10 秒，边界允许最多约两倍瞬时突发）”，不再声称滑动窗口；D-002 同时记录每来源/全局未决上限。
- **R-003**：`MAX_ROOM_SECRETS_PER_MESSAGE` 从 100 提高到 1000，并新增一次发送 101 个合法秘密、收到 101 个 `peers` 的集成用例。超过 1000 的单消息仍会截断，属 SEC-05 总量边界，见风险。
- **R-004**：新增每来源未决上限 50（`maxPendingPairKeysPerSource`）并补来源分离用例；全局未决上限 1000、同 NAT 共享预算和全局填充 DoS 作为残余风险写入 DECISIONS D-005，待负责人接受。未实现发起端确认。
- **R-005**：新增 `getRateLimitKey`：IPv4 保留完整地址，IPv6 聚合到 /64；`Peer.rateLimitKey` 供 WS 限额，HTTP `keyGenerator` 使用同一函数，`Peer.ip` 的发现房仍用完整地址。新增单测及 IPv6 同 /64 共享、跨 /64 分离的集成用例。
- **R-006 / R-010**：[开发说明](../../development.md)、[部署文档](../../host-your-own.md)、[架构](../../architecture.md) 现在明确 `TRUST_PROXY` 只启用来源解析、N 必须精确匹配、未配置时忽略来源头、非法配置退出 1、IPv6 /64 聚合、`test:security` 只在本地且有依赖、`start:prod` 与数字 `RATE_LIMIT` 不再设置跳数；启动日志增加“N 需精确、优先覆盖型”的提示。新增单测记录“高估 N + 追加型代理会选到客户端左值”的部署错误边界。
- **R-007**：候选改为按路径严格排序（UTF-16 码点）的 23 文件清单，聚合 `7f9bbd...`；纳入 `dev/checks/check-project.mjs`、`dev/checks/check-project.test.mjs` 和 `.github/workflows/engineering-checks.yml` 三个验证依赖（未修改，哈希与 T-0001 记录一致），使 HEAD + 候选表可重建 `test:check`/`check` 的输入。
- **R-008**：撤回 C01 对 [Peer](../../../server/peer.js) `roomSecrets` 的 `in`/`delete` → `includes`/`splice` 修正，恢复原始 SEC-06 边界；本候选不声称 SEC-06 已修复。`_leaveAllSecretRooms` 的副本迭代保留，仅用于遍历安全。
- **R-009**：CI 未改用 `npm ci` 或接入 `test:security`；[开发说明](../../development.md) 明确该集成测试依赖锁定包、只在授权本地环境运行，CI 继续只跑无依赖检查。改变 CI 依赖策略需另获授权。
- **R-011**：本文件按实际行为限定“静默丢弃”的范围：仅非法房型、非成员删除/轮换和畸形 `signal` 静默；非法公共房号/非法配对码仍返回既有错误消息。SEC-02 测试名称改为“创建速率与未决数量”，不声称真实并发竞态已验证。

## 候选 C02

工作区 `D:\project\WispDrop` / `dev-custom`，未提交。以下为按路径严格排序（UTF-16 码点）的 `path + TAB + lowercaseSha256 + LF` 清单；聚合 SHA-256 为 `7f9bbd1e6e96feb233ae72bc4a16097673c0a7e5234616f94eb517a8e9b60dde`。未包含会随审查/进度变化的 `TASK.md`、`INDEX.md`、`PROGRESS.md`、`FIXES.md`、本文件及审查/验收记录；这些指针按路径另核。

| 路径 | SHA-256 |
| --- | --- |
| `.github/workflows/engineering-checks.yml` | `1bd9b41cf3755a23eb28d2044db15e9118a19071d914e219b8238b67e8215d81` |
| `dev/checks/check-project.mjs` | `b66efb0e3e1f2f2328923334a6e4baa304b5d56cc87badd77db7e3a8607214c2` |
| `dev/checks/check-project.test.mjs` | `6f29d81af2522e164038664c5e729a787ae356da0a6c0212ae6275d98cb1db71` |
| `dev/checks/security-unit.test.mjs` | `1b90f2670621d656e3a7fbbd9f000c65a3f2e6f641bafad3bceeb1364f5e5db2` |
| `dev/checks/security.integration.test.mjs` | `cd7453270fbd6cdfe6d0e43ce1d1030c0591194327dfc17cd3405828b2587540` |
| `dev/nginx/default.conf` | `567ed60e8e7eb5f6ce775e2dec2377b9650909d6209c722200dded725f6051e9` |
| `docker-compose-dev.yml` | `ee6d60483364805e78bee1eae5fc9ef14f4b960509d8475d0858cda833476978` |
| `docs/architecture.md` | `054598ab69ec89b330bffd81365a78f9cc657e4b0f7e0f77f2f4445dba5a4828` |
| `docs/development.md` | `ed15c14acda183b3346397a475926254fa42f74663f0e96d5d92c1e254f71914` |
| `docs/host-your-own.md` | `85a3c824ee8e440e253b79ec3f53e8328fc6dc859090e0121b3c606886df0a17` |
| `docs/tasks/T-0002-signaling-hardening/DECISIONS.md` | `e2baf94c6f9a883f959635e7290788c0a22ea45d75393188810348c2fa51a187` |
| `docs/tasks/T-0002-signaling-hardening/PLAN-001.md` | `8bf1f917147dd97ecfbb1b7e699343994bab3144c91ebe4d56e5aedc203c06fb` |
| `docs/tasks/T-0002-signaling-hardening/SPEC-001.md` | `e8c315bd78fc1049a07868c6c2780e5b698aaa76b9d45bf78edbc14c02f3fe66` |
| `package.json` | `2854f885fd3c64fad7b871b60686d10f0a94dfa0933784c52592095c9902f0ba` |
| `server/client-ip.js` | `5c2a8a1bc066c07a41a80d595f9bacf77b18afce80e3a694acf9e714a6af77b6` |
| `server/helper.js` | `80eb0f65fdafb06c9fff20c2c4887bb85c9ee373bc260d6cfe9cf86f558a3fea` |
| `server/index.js` | `13938d85ed37d75433724414ccea9d32055585b6e6e615b2616c9d2c8c617b54` |
| `server/pair-key-store.js` | `c51e4458416c7723cce80768bd2b9002de0dffbba553c8d4b5296067e9dfdf55` |
| `server/peer.js` | `f2906bdc7191ae2198b5b944fe9b9999f66a69880926eb167078649a83b2fd35` |
| `server/rate-limiter.js` | `8a32e013e209df2df3d60103ac837974e97d94a1366d5526b2c050ff9de59d1a` |
| `server/room-registry.js` | `f3ed39e442ead70d193ff7ff84fbb5503b652bcc7eedd29c5b2d29c2b11dc3f2` |
| `server/server.js` | `8d911d1223af1ef1962c1c03a74a530b5e61ed12c912bf4f9fbd528a3ee21d5e` |
| `server/ws-server.js` | `0bb974d74d6c8951917fef74a07da8a26bddf1abb7afc4402a4f646f0f772507` |

## 兼容性与行为变化

- 客户端字段仍不变：正常 `signal` 的 `sdp`/`ice`/`connected` 白名单、`roomType`/`roomId`/`sender` 回填，以及配对/公共房/`peers`/`peer-left` 事件形状未改。
- 新增服务端边界：单条 `room-secrets` 最多处理 1000 条；每来源未决配对码最多 50；IPv6 按 /64 共享限额；超过信号字段/整体上限的 `signal` 被丢弃。上述不改变正常小规模客户端流程，但会拒绝异常/极大输入。
- `TRUST_PROXY` 未配置时代理后来源头被忽略；`RATE_LIMIT` 只启用 HTTP 中间件。部署方必须按文档设置精确跳数；旧数字 `RATE_LIMIT` 不再设置跳数。
- 未改客户端、存储、PWA 缓存、依赖、锁、许可证、品牌或发布配置；SEC-06 的 `roomSecrets` 数组缺陷保持原状，本候选不声称修复。

## 自检与证据

| 命令或方式 | 结果 |
| --- | --- |
| `npm run test:check` | 23 通过 / 0 失败（原检查器 14 + 安全单测 9）。 |
| `npm run test:security` | 9 通过 / 0 失败：SEC-01 非法标识/原型键/跨房/101 秘密；SEC-02 单次消费/TTL/重连共享预算/伪造头/发起与未决上限/每来源上限；SEC-03 HTTP `/ip` 与 WS 一致、私网合并但限流分离、IPv6 /64；SEC-04 成员授权/白名单/超长 SDP/ICE 辅助字段/信号限额/删除轮换/回退关闭。 |
| `npm run check` | 23 JS、56 JSON、165 资源引用，退出 1；4 个既有问题（`lang/pt.json`、OG/Twitter 512 图 ×2、通知 128 图），与基线同类，无新增。 |
| `node --check` / `git diff --check` | 11 个改动 JS 全部通过；差异无空白错误（退出 0）。 |
| 真实入口冒烟 | `--localhost-only`、临时 `RTC_CONFIG`、`DEBUG_MODE=true`、`RATE_LIMIT=true`、`TRUST_PROXY=1`：`/` 200、`/config` 可读、`/ip`（XFF `198.51.100.20`）返回 `198.51.100.20`，WS 收到 `ws-config`/`display-name`，IP 房 `198.51.100.20`、`peers=0`；启动日志打印精确跳数提示。`TRUST_PROXY=11` 退出 1。 |
| 未执行 | 真实 Nginx/Cloudflare/代理链、浏览器/PWA/Android、DataChannel、Docker/Compose、公网 STUN/ICE、生产配置、提交/推送/发布。 |

## REQ/AC 与审查对应

| 需求 | 证据与状态 |
| --- | --- |
| REQ-001 / AC-001 | 严格标识校验、Map 房型隔离、成员对象身份；101 秘密用例通过。 |
| REQ-002 / AC-002 | TTL/单次消费/来源与全局固定窗口/每来源未决；残余 DoS 与发起端确认见 D-005，待负责人接受。 |
| REQ-003 / AC-003 | 统一来源解析、默认忽略伪造头、精确跳数警告、IPv6 /64 限额、HTTP `/ip`/WS 冒烟通过。 |
| REQ-004 / AC-004 | 成员授权转发/删除/轮换、SDP/ICE/辅助字段/整体长度、信令限额、业务回退关闭；P1 修复并测试。 |
| REQ-005 / AC-005 | 无依赖单测/锁定依赖集成/静态门禁无新增/候选严格排序并纳入验证依赖；审查 002 待复验。 |

## 未完成与风险

- **待负责人接受**：R-004 的全局未决/NAT 拒绝服务取舍（D-005），以及 SEC-02 发起端确认仍未实现；6 位码在 TTL 内仍存在残余猜测概率。公开上线前需明确接受或另立产品任务。
- `room-secrets` 单消息超过 1000 条仍截断；按连接的秘密总量、消息大小/连接/房间上限属 SEC-05，未处理。
- R-009：CI 仍未接入 `test:security`；保持 T-0001 的无应用依赖 CI 策略。若要求回归门禁覆盖集成测试，需另行授权安装依赖的 CI 作业。
- SEC-05–SEC-07/EXT 未处理：`maxPayload`、连接/房间上限、Origin、按连接 `room-secrets` 限额、`_send` 有效 readyState、重复 peer ID/关闭幂等、日志脱敏等仍存在。
- 仅本地 Node 24.18 回环与合成 `ws` 客户端验证；真实代理/浏览器/DataChannel/Docker/公网 ICE 未验证。旧 PWA/Android 字段级对照通过，但未运行。
- 工作区未提交，记录只对 `D:\project\WispDrop` 的 `dev-custom` 可访问；其他 worktree/分支不会自动收到。`node_modules` 为本轮本地验证安装，未纳入候选。