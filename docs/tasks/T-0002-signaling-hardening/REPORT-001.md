# REPORT-001｜T-0002 信令层 SEC-01–SEC-04 正式验收（C04）

任务：T-0002｜2026-12-04 Asia/Shanghai｜对应 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜**正式验收通过（C04）**。适用候选：`C04`，工作区 `D:\project\WispDrop` / `dev-custom`，HEAD `372814cf19d13dcc77300b23f4ff9f638458bb42`，未提交，24 文件严格路径排序聚合 SHA-256 `b882238cb688a54c17190011a9c0807c80b3a5ddf737f3e4cbc2200371137865`。集成 / 发布：`NOT_MERGED` / `NOT_RELEASED`。

本卷依据负责人 2026-12-04 Asia/Shanghai 的验收决定、[REVIEW-003](REVIEW-003.md) 与 [REVIEW-004](REVIEW-004.md) 的独立结论、[IMPLEMENTATION-004](IMPLEMENTATION-004.md) 和实际验证汇总。**验收范围仅限本任务已批准的 SEC-01–SEC-04 服务端信令加固及获授权的独立 CI 作业**；不代表托管 CI 已通过、真实代理/浏览器/DataChannel 已验证，也不代表合并、发布或部署。历史 C01–C03、审查及各自适用状态保持可追溯。

## 负责人决定（验收依据）

| 决定 | 记录与范围 |
| --- | --- |
| 接受 D-005 残余 | 负责人 2026-12-04 明确接受限流共同预算的残余猜测/拒绝服务风险，不实现配对发起端确认；仅覆盖本轮 SEC-02 范围。[DECISIONS D-005](DECISIONS.md#L32-L38)。 |
| 确认 D-006 解释 | 负责人 2026-12-04 确认 AC-003 的“一致”为同一可信来源/同一解析函数；`/ip` 显示完整地址，IPv6 限额键为 /64，不要求字符串相等；未修改已批准 SPEC 文本。[DECISIONS D-006](DECISIONS.md#L40-L45)。 |
| 授权 R-009 独立 CI 作业 | 负责人 2026-12-04 授权新增独立 `security-integration` 作业，以锁定依赖安装后运行 `test:security`；现有 `offline-checks` 保持无依赖。[DECISIONS D-007](DECISIONS.md#L47-L52)。 |

## 验收结论

| 标准 | 结论与证据 |
| --- | --- |
| REQ-001 / AC-001（SEC-01） | **通过。** 公共房号、秘密、配对码与房型先校验格式；`RoomRegistry` 按房型以 `Map` 隔离，成员按对象身份；`__proto__`/`constructor` 不可成为房间，不污染原型。单测与集成覆盖非法标识、跨房型同名键、合法五字母房创建/重入，以及单消息 101 个合法秘密。 |
| REQ-002 / AC-002（SEC-02） | **通过（D-005 残余已接受）。** 配对码 5 分钟 TTL、单次消费、前导零字符串、不按码封锁；来源加入 10/10 秒、全局 1000/10 秒、来源发起 5/10 秒、每来源未决 50、全局未决 1000。重连共享预算、重复消费、TTL、伪造来源头、每来源上限均有集成证据。发起端确认未实现、猜测/DoS 未消除，已由负责人接受，不声称 SEC-02 完整关闭。 |
| REQ-003 / AC-003（SEC-03） | **通过（D-006 解释已确认）。** 默认 `TRUST_PROXY=0` 时忽略 XFF/CF；1–10 跳只取右侧第 N 个合法 IP；HTTP 限流键、`/ip`、WS Peer 共用解析；非法配置退出 1；IPv6 限额 /64，发现房完整地址；IPv4-mapped IPv6 文本归一化。文档与 D-006 明确 `/ip` 与限额键的差异。 |
| REQ-004 / AC-004（SEC-04） | **通过。** `signal` 要求发送者同房成员、收件人同房；只转发白名单字段；SDP ≤64 KiB、ICE `candidate` ≤4 KiB、`sdpMid` ≤256、`usernameFragment` ≤1024、`sdpMLineIndex` 0–65535、整条 ≤96 KiB；秘密房删除/轮换要求成员；信令限频；`WS_FALLBACK=false` 不转发业务帧。原 P1 已由 REVIEW-002/003 独立复验。 |
| REQ-005 / AC-005（记录与验证） | **通过。** 无依赖单测/锁定依赖集成/静态门禁/冒烟/候选哈希均有记录；REVIEW-001–004 独立复验，R-009 获授权并静态复验。托管 CI、真实代理/浏览器/DataChannel 等未验证项已列明，未写成通过。 |

## 验证证据

| 命令或方式 | 结果 |
| --- | --- |
| `npm run test:check` | 24 通过 / 0 失败。 |
| `npm run test:security` | 9 通过 / 0 失败；本地回环、合成 `ws` 客户端。 |
| `npm run check` | 23 JS、56 JSON、165 资源引用，退出 1；仅 4 个既有 `public/` 问题（`lang/pt.json`、OG/Twitter 512 图 ×2、通知 128 图），无新增。 |
| `npm ci --ignore-scripts --no-audit --no-fund` | 本地复跑退出 0，72 包；与新 CI 作业步骤一致。 |
| `node --check` / `git diff --check` | 11 个改动/候选 JS 通过；差异无空白错误（退出 0）。 |
| 真实入口冒烟 | `/` 200、`/config`；`/ip` 映射 IPv6 返回 `192.0.2.1`、完整 IPv6 保持完整；WS `ws-config`/`display-name`、IP 房 `192.0.2.1`；`TRUST_PROXY=11` 退出 1。 |
| 独立审查 | [REVIEW-003](REVIEW-003.md)：C03 安全范围 `PASS`，R-001–R-011 复核，R-013/R-014 `VERIFIED`。 [REVIEW-004](REVIEW-004.md)：C04 CI/授权/候选范围 `PASS`；R-009 静态配置/授权范围 `VERIFIED`。 |
| 候选身份 | 24/24 逐文件 SHA-256 与 IMPLEMENTATION-004 表一致；严格路径聚合 `b882238c…` 命中。 |
| 未执行 | 托管 GitHub Actions、YAML schema/actionlint、真实 Nginx/Cloudflare、浏览器/PWA/Android、DataChannel、Docker/Compose、公网 STUN/ICE、生产配置、提交/推送/合并/发布。 |

## 剩余限制与开放项

- **D-005 残余仍在**：6 位码在线猜测、来源/全局预算与全局未决上限可造成拒绝服务；同 NAT 用户共享预算。负责人已接受，但不等于消除。发起端确认仍是后续产品/协议任务。
- **托管 CI 未验证**：新工作流只做静态结构/安全核对；`offline-checks` 仍受 4 个既有 `public/` 资源问题影响而退出 1。托管运行、YAML schema/actionlint、registry/runner 可达性和实际耗时未验证；若托管失败，R-009 应重开。
- **R-012（SEC-06）开放**：重复 `room-secrets` 可使 `peer.roomSecrets` 增长；基线同样存在，本任务未修。
- **R-003 残余**：单消息超过 1000 个秘密仍截断。
- **SEC-05–SEC-07/EXT 未处理**：全局 `maxPayload`、连接/房间限制、按连接 `room-secrets` 频率、`_send` readyState、重复 peer ID/关闭幂等、日志脱敏、STUN/TURN/外部依赖等。
- **真实环境未验证**：真实代理/Cloudflare、浏览器/PWA/Android、DataChannel 文件/文本、Docker/Compose、公网 ICE 均未运行；本轮冒烟只代表 Node 24 回环。
- **部署契约变化**：代理后必须设置精确 `TRUST_PROXY`；`RATE_LIMIT` 数字不再设置跳数；`/ip` 与 IPv6 限额键字符串不同；未配置代理头时来源会聚合。合并/发布前需更新部署配置并做真实代理验证。

## 集成、发布与回滚

- 集成：`NOT_MERGED`；发布：`NOT_RELEASED`。本验收不授权提交、推送、合并、打标签、发布或部署。
- 回滚：按路径撤回本轮服务端/文档/测试/CI 差异；无客户端、存储格式或数据迁移，因此不需要清理用户本地配对数据。部署回滚时需同时恢复旧的 `TRUST_PROXY`/`RATE_LIMIT` 语义，避免来源聚合或限额误配。既有配对数据和服务端进程内房间在重启后按原行为重建。
- 跨分支/worktree：记录与未提交候选只对 `D:\project\WispDrop` 的 `dev-custom` 可访问；其他工作区/分支不会自动收到。`node_modules` 为本地验证安装，未纳入候选。

## 记录

- [TASK.md](TASK.md)｜[SPEC-001.md](SPEC-001.md)｜[PLAN-001.md](PLAN-001.md)｜[DECISIONS.md](DECISIONS.md)
- [IMPLEMENTATION-004.md](IMPLEMENTATION-004.md)｜[REVIEW-003.md](REVIEW-003.md)｜[REVIEW-004.md](REVIEW-004.md)
- [FIXES.md](FIXES.md)｜[PROGRESS.md](PROGRESS.md)｜[任务索引](../INDEX.md)

**验收结论：C04 在已批准的 SEC-01–SEC-04 范围内通过正式验收。D-005 残余已由负责人接受，D-006 解释已确认，R-009 的独立 CI 作业已获授权并完成静态复验。托管 CI、真实环境、R-012/SEC-05–07/EXT 等仍未完成；本结论不等于发布、部署或托管 CI 通过。**