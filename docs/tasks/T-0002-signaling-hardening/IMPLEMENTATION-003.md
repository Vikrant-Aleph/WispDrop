# IMPLEMENTATION-003｜C03 审查边缘修复

任务：T-0002｜主开发 Agent｜2026-12-04 Asia/Shanghai｜有效 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜基准 `372814cf19d13dcc77300b23f4ff9f638458bb42`。未提交、未合并、未发布。本版承接 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)（C02，[REVIEW-002](REVIEW-002.md) `PASS`），只修复复审新发现的 R-013/R-014，作为当前候选 `C03`；C01/C02 及原审查保留为历史。

## 修复内容

- **R-013（P2，IPv4-mapped 文本归一化）**：[client-ip.js](../../../server/client-ip.js#L3-L27) 不再无条件剥掉任意 `::ffff:` 前缀。仅当 IPv6 展开后的前五个 16 位组为 0、第六组为 `ffff` 时，把最后 32 位转换为点分 IPv4：`::ffff:c000:201`、`::ffff:192.0.2.1`、`0:0:0:0:0:ffff:c000:201` 均得到 `192.0.2.1`；`::ffff:2001:db8:1:2` 等非 IPv4-mapped 文本保持完整 IPv6，不再被截成非法地址；带 zone 的 IPv6 保持原文本。发现房、限额键和 `/ip` 共用该归一化。
- **R-014（P2，`/ip` 与限额键表述）**：[开发说明](../../development.md#L24) 和 [部署文档](../../host-your-own.md#L331-L355) 明确 `/ip` 显示完整解析地址，IPv6 限额键另行归一化为 /64，不要求字符串相同；[DECISIONS](DECISIONS.md#L39-L44) 新增 D-006，把 AC-003 的“一致”解释为同一来源与同一解析函数，不修改已批准 SPEC 文本。
- **R-012（P2，SEC-06 残余）**：不修改 `peer.js` 的 `roomSecrets` 数组行为；重复 `room-secrets` 可增长该数组属于 SEC-06/容量范围，在 [FIXES](FIXES.md) 与风险中保留为开放项，不声称修复。
- R-001–R-011 的 C02 修复与 [REVIEW-002](REVIEW-002.md) 结论沿用；本版未改信令白名单、房间、配对、来源/权限逻辑或客户端协议。

## 候选 C03

工作区 `D:\project\WispDrop` / `dev-custom`，未提交。23 文件按路径严格排序（UTF-16 码点）的 `path + TAB + lowercaseSha256 + LF` 清单聚合 SHA-256 为 `6c086e48322f434e2a7edefbfac28f5deea20a4e8848e380900d2cbac941e584`。`TASK.md`、`INDEX.md`、`PROGRESS.md`、`FIXES.md`、本文件及审查/验收记录按记录另核，不纳入聚合。

| 路径 | SHA-256 |
| --- | --- |
| `.github/workflows/engineering-checks.yml` | `1bd9b41cf3755a23eb28d2044db15e9118a19071d914e219b8238b67e8215d81` |
| `dev/checks/check-project.mjs` | `b66efb0e3e1f2f2328923334a6e4baa304b5d56cc87badd77db7e3a8607214c2` |
| `dev/checks/check-project.test.mjs` | `6f29d81af2522e164038664c5e729a787ae356da0a6c0212ae6275d98cb1db71` |
| `dev/checks/security-unit.test.mjs` | `823e68fd980582def902af81315a530b45aa991cf84394df27c1f3c956a3bdf4` |
| `dev/checks/security.integration.test.mjs` | `cd7453270fbd6cdfe6d0e43ce1d1030c0591194327dfc17cd3405828b2587540` |
| `dev/nginx/default.conf` | `567ed60e8e7eb5f6ce775e2dec2377b9650909d6209c722200dded725f6051e9` |
| `docker-compose-dev.yml` | `ee6d60483364805e78bee1eae5fc9ef14f4b960509d8475d0858cda833476978` |
| `docs/architecture.md` | `054598ab69ec89b330bffd81365a78f9cc657e4b0f7e0f77f2f4445dba5a4828` |
| `docs/development.md` | `b4ada4422ad2052d0fd335263d00087c704196326566f8aa884327e79d262710` |
| `docs/host-your-own.md` | `c32513d0b1ba456c42f37cd67c06337d30f10f38a956480c6848be366135bb6c` |
| `docs/tasks/T-0002-signaling-hardening/DECISIONS.md` | `684165baa231d535cbf6cbb26dd74a4ed52c315d6947d22b649d7de23d15b40d` |
| `docs/tasks/T-0002-signaling-hardening/PLAN-001.md` | `8bf1f917147dd97ecfbb1b7e699343994bab3144c91ebe4d56e5aedc203c06fb` |
| `docs/tasks/T-0002-signaling-hardening/SPEC-001.md` | `e8c315bd78fc1049a07868c6c2780e5b698aaa76b9d45bf78edbc14c02f3fe66` |
| `package.json` | `2854f885fd3c64fad7b871b60686d10f0a94dfa0933784c52592095c9902f0ba` |
| `server/client-ip.js` | `3a7889dfcd7896789796bc34763c0797b7b04246920c7eec5c909365d8ef00e6` |
| `server/helper.js` | `80eb0f65fdafb06c9fff20c2c4887bb85c9ee373bc260d6cfe9cf86f558a3fea` |
| `server/index.js` | `13938d85ed37d75433724414ccea9d32055585b6e6e615b2616c9d2c8c617b54` |
| `server/pair-key-store.js` | `c51e4458416c7723cce80768bd2b9002de0dffbba553c8d4b5296067e9dfdf55` |
| `server/peer.js` | `f2906bdc7191ae2198b5b944fe9b9999f66a69880926eb167078649a83b2fd35` |
| `server/rate-limiter.js` | `8a32e013e209df2df3d60103ac837974e97d94a1366d5526b2c050ff9de59d1a` |
| `server/room-registry.js` | `f3ed39e442ead70d193ff7ff84fbb5503b652bcc7eedd29c5b2d29c2b11dc3f2` |
| `server/server.js` | `8d911d1223af1ef1962c1c03a74a530b5e61ed12c912bf4f9fbd528a3ee21d5e` |
| `server/ws-server.js` | `0bb974d74d6c8951917fef74a07da8a26bddf1abb7afc4402a4f646f0f772507` |

## 兼容性与影响

- 普通点分 IPv4-mapped 来源（Node 常见 `::ffff:192.0.2.1`）行为不变；十六进制/展开映射现在归一为同一 IPv4，减少来源与限额键分裂。非映射 IPv6、带 zone 文本保持完整。未改 IP 房、/64 限额或客户端字段。
- `/ip` 仍返回完整地址；IPv6 限额键为 /64。文档已明确差异。
- 未改客户端、存储、依赖、锁、许可证、品牌、发布配置；SEC-06 保持原状。

## 自检与证据

| 命令或方式 | 结果 |
| --- | --- |
| `npm run test:check` | 24 通过 / 0 失败（检查器 14 + 安全单测 10，新增 IPv4-mapped 归一化用例）。 |
| `npm run test:security` | 9 通过 / 0 失败；SEC-01–04 集成覆盖与 C02 相同。 |
| `npm run check` | 23 JS、56 JSON、165 资源引用，退出 1；仍为 4 个既有 `public/` 问题，无新增。 |
| `node --check` / `git diff --check` | 11/11 通过；差异无空白错误（退出 0）。 |
| 真实入口冒烟 | `--localhost-only`、临时 `RTC_CONFIG`、`DEBUG_MODE=true`、`RATE_LIMIT=true`、`TRUST_PROXY=1`：`/` 200、`/config`、`/ip` 对 `::ffff:c000:201` 返回 `192.0.2.1`、对 `2001:db8:1:2::1` 返回完整 IPv6；WS 收到 `ws-config`/`display-name`，IP 房 `192.0.2.1`、`peers=0`；`TRUST_PROXY=11` 退出 1。 |
| 未执行 | 真实 Nginx/Cloudflare、浏览器/PWA/Android、DataChannel、Docker/Compose、公网 STUN/ICE、生产配置、提交/推送/发布。 |

## 未完成与风险

- C03 的独立复审结果见 [REVIEW-003](REVIEW-003.md)（`PASS`，仅限 SEC-01–04 范围）；本报告的实施与自检证据不变，该结论不等于正式验收/合并/发布。
- **待负责人接受**：D-005 的全局未决/NAT DoS 取舍、SEC-02 发起端确认；公开上线前需明确接受或另立产品任务。
- **开放 P2**：R-009 CI 未接入 `test:security`（需授权改 CI 依赖策略）；R-012 SEC-06 的 `roomSecrets` 数组增长（基线同样存在）；R-003 单消息 >1000 秘密截断。
- SEC-05–SEC-07/EXT 未处理；`maxPayload`、连接/房间/按连接秘密上限、`_send` readyState、重复 peer ID/关闭幂等、日志脱敏等仍存在。
- 仅 Node 24.18 本地回环与合成 `ws` 客户端；真实代理/浏览器/DataChannel/Docker/公网 ICE 未验证。旧 PWA/Android 仅字段级对照。
- 工作区未提交，记录只对 `D:\project\WispDrop` 的 `dev-custom` 可访问；`node_modules` 为本地验证安装，未纳入候选。