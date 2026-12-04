# IMPLEMENTATION-001｜信令层 SEC-01–SEC-04 加固

任务：T-0002｜主开发 Agent｜2026-12-04 Asia/Shanghai｜有效 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜基准 `372814cf19d13dcc77300b23f4ff9f638458bb42`。未提交、未合并、未发布。

本候选只覆盖审计 SEC-01–SEC-04 的服务端缓解；SEC-02 的配对发起端确认、SEC-04 的设备能力/路由职责分离及 SEC-05–SEC-07 不在本轮。候选不修改客户端、存储格式或消息字段语义。

## 实际变更

- [SEC-01] 新增 [RoomRegistry](../../../server/room-registry.js)：`Map<roomType, Map<roomId, Map<peerId, peer>>>`，房型隔离，成员按对象身份判定。新增 [helper.js](../../../server/helper.js) 的严格标识校验：公共房号 `^[a-z]{5}$`、秘密房号 `randomizer` 字母表/64–256 位、配对码 6 位数字字符串、房型白名单。`ws-server` 在所有入口先校验再进入房间/秘密/配对状态，避免 `__proto__`、`constructor` 等继承键和房型键空间串扰；消息解析后增加对象/`type` 形状检查。
- [SEC-02] 新增 [PairKeyStore](../../../server/pair-key-store.js) 与 [AttemptLimiter](../../../server/rate-limiter.js)。配对码 TTL 5 分钟、成功先删除再通知、过期惰性清理并退出创建者的待配对秘密房；来源加入 10 次/10 秒、全局加入 1000 次/10 秒、来源发起 5 次/10 秒、全局未决上限 1000。重复重连共享来源预算；不按具体码封锁。保留前导零字符串，`pair-device-cancel`/重新发起/断开都会清理旧待配对房。
- [SEC-03] 新增 [client-ip.js](../../../server/client-ip.js)：只在配置 `TRUST_PROXY=1..10` 时读取 `X-Forwarded-For`，取从右往左第 N 个合法 IP；不足/非法时回退 socket 地址，`CF-Connecting-IP` 不再参与身份。HTTP 限流键、`/ip` 与 WS `Peer` 共用该函数；`Peer.sourceIp`（映射前）用于限额，`Peer.ip`（私网/环回合并后）继续用于 IP 房。`RATE_LIMIT` 改为纯启用开关，不再兼作代理跳数。开发 Nginx 覆盖来源头，开发 Compose 设 `TRUST_PROXY=1`；[开发说明](../../development.md)、[架构](../../architecture.md)、[部署文档](../../host-your-own.md)同步。
- [SEC-04] `signal` 转发要求发送者是该房真实成员且收件人在同一房；只转发白名单的 `sdp`/`ice`/`connected` 及服务端计算的房型/房号/`sender`，SDP ≤64 KiB、ICE candidate ≤4 KiB，来源信令 1000 帧/10 秒。秘密房删除/轮换要求请求者是成员；业务回退帧仍仅在 `WS_FALLBACK=true` 时转发，且路由和 `sender` 由服务端决定。
- 支撑性修正：[Peer](../../../server/peer.js) 的 `roomSecrets` 由 `in`/`delete` 改为 `includes`/`splice`，避免重复和空洞；这不代表 SEC-06 的连接替换/幂等关闭已修复。

## 兼容性与范围

- 客户端消息类型、字段、`ws-config`/`display-name`、`peers`/`peer-joined`/`peer-left`、配对/公共房流程未改；老 PWA/Android 客户端读取的 `signal.roomType`/`roomId` 仍回填（值经服务端归一化）。
- 行为变化：配对码 5 分钟过期；同来源的配对/公共房加入与信令受共享限流；非法标识、非成员删除/轮换和畸形信令被静默丢弃（不新增客户端事件）；`TRUST_PROXY` 未配置时代理后的来源头被忽略。后者需要部署方显式配置，旧 `RATE_LIMIT=5` 不再充当代理跳数。
- 无客户端、IndexedDB/localStorage、PWA 缓存、依赖或 Node 支持范围变更；未触碰许可证、品牌和发布配置。

## 候选 C01

工作区 `D:\project\WispDrop` / `dev-custom`，未提交。以下按路径排序的 `path + TAB + lowercaseSha256 + LF` 清单聚合 SHA-256 为 `35c250567e51a86799e744240c7894c2ee702b9c1fefb762b801c3742e6e39c7`。未包含会随审查/进度变化的 `TASK.md`、`INDEX.md`、`PROGRESS.md`、本文件及未来审查/验收记录；这些指针按路径另核。

| 路径 | SHA-256 |
| --- | --- |
| `dev/checks/security-unit.test.mjs` | `bb127ce20f6f5b44ae5330dd86836fb9282af3377921b3e7c2689aa5d3d7050d` |
| `dev/checks/security.integration.test.mjs` | `585f2de1b76287a659c6f933c6bdb248bc53dd9bca2303e7171f6708f255e6ff` |
| `dev/nginx/default.conf` | `567ed60e8e7eb5f6ce775e2dec2377b9650909d6209c722200dded725f6051e9` |
| `docker-compose-dev.yml` | `ee6d60483364805e78bee1eae5fc9ef14f4b960509d8475d0858cda833476978` |
| `docs/architecture.md` | `29de9c1b19544bfb59c39d2e6d5488f26757d7e0d521e31bee748832c856e16b` |
| `docs/development.md` | `c73547ae9f2d8d6e5de4ec77810de91a9a99b1ad224042268e5341f68225ccc0` |
| `docs/host-your-own.md` | `caf49284e741f94b52194a36e4327ea2ea1e6cc123f7c560a6f8adbd0f11aeaf` |
| `docs/tasks/T-0002-signaling-hardening/SPEC-001.md` | `e8c315bd78fc1049a07868c6c2780e5b698aaa76b9d45bf78edbc14c02f3fe66` |
| `docs/tasks/T-0002-signaling-hardening/PLAN-001.md` | `8bf1f917147dd97ecfbb1b7e699343994bab3144c91ebe4d56e5aedc203c06fb` |
| `docs/tasks/T-0002-signaling-hardening/DECISIONS.md` | `6992306542e555561e63f027236dbe2e01fe351796838fe926a2620339b3c2bd` |
| `package.json` | `2854f885fd3c64fad7b871b60686d10f0a94dfa0933784c52592095c9902f0ba` |
| `server/client-ip.js` | `4ddc473aa70bb5885b33d28620b80ccb6a4d80d84c1363558f3626ad0e9e0e72` |
| `server/helper.js` | `80eb0f65fdafb06c9fff20c2c4887bb85c9ee373bc260d6cfe9cf86f558a3fea` |
| `server/index.js` | `faad5c46900e9b7bcd5ef21d52ad54a2ded2b439593ac37786c66c61a4a3476c` |
| `server/pair-key-store.js` | `c22220aa69e8e33ca0c5de6e160e9907e294546a14fe4637839d14715df34934` |
| `server/peer.js` | `7d67c5e6515105e741118dcc48ec834b029575837ecb3b3485f9ba703d510de8` |
| `server/rate-limiter.js` | `8a32e013e209df2df3d60103ac837974e97d94a1366d5526b2c050ff9de59d1a` |
| `server/room-registry.js` | `f3ed39e442ead70d193ff7ff84fbb5503b652bcc7eedd29c5b2d29c2b11dc3f2` |
| `server/server.js` | `1fdfb70b741f233d21fbd94a886e2e9ad1f826511bd03d3607cac711077c1feb` |
| `server/ws-server.js` | `40ee12a8cd3a6614d0dbe88d8c6315a58079d509bc8b4cccbf1eef9d73c4c480` |

## 验证与证据

| 命令或方式 | 结果 |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | 本地安装 72 包，退出 0；未改锁文件。用于集成测试，不是产品运行验证。 |
| `npm run test:check` | 21 通过 / 0 失败；含原有 14 个检查器测试和新增 7 个无依赖安全单测（来源解析、标识校验、限流、短码 TTL/单次消费、房型隔离/原型键）。 |
| `npm run test:security` | 7 通过 / 0 失败：SEC-01 非法房号/原型键/跨房隔离；SEC-02 单次消费/自加入拒绝/TTL/重连共享预算/伪造来源头/发起与并发生效；SEC-03 HTTP `/ip` 与 WS Upgrade 一致来源、私网合并但限流分离；SEC-04 非法成员转发/白名单/超长 SDP/信令限额/删除与轮换授权/业务回退关闭。 |
| `npm run check` | 23 JS、56 JSON、165 资源引用，退出 1，4 个既有问题（`lang/pt.json` 未预缓存、OG/Twitter 512 图、通知 128 图）；与基线同类，无新增。 |
| 真实入口冒烟 | `node server/index.js --localhost-only` + 临时 `RTC_CONFIG`、`TRUST_PROXY=1`、端口 32123：`/` 200 且含 HTML、`/config` 可读、WS 收到 `ws-config`/`display-name`、IP 房 `198.51.100.20`、`peers=0`。`TRUST_PROXY=11` 退出 1 并输出配置错误。 |
| `node --check` / `git diff --check` | 改动 JS 全部通过；工作区差异无空白错误（退出 0）。 |
| 未执行 | 真实 Nginx/代理链路、浏览器/PWA/Android 客户端、DataChannel 文件传输、Docker 构建/Compose、公网 STUN/ICE、生产配置、提交/推送/发布。 |

## REQ/AC 对应

| 需求 | 证据与状态 |
| --- | --- |
| REQ-001 / AC-001 | 严格格式校验、`Map` 房型隔离、成员对象身份；SEC-01 集成与单测通过。 |
| REQ-002 / AC-002 | 共享来源/全局限额、TTL、单次消费、前导零字符串、不按码封锁；SEC-02 集成与单测通过。 |
| REQ-003 / AC-003 | 统一来源解析、默认忽略伪造头、`/ip`/HTTP/WS 一致、开发代理配置、非法配置退出；SEC-03 单测/集成/冒烟通过。 |
| REQ-004 / AC-004 | 成员授权转发/删除/轮换、白名单与长度、信令限额、业务回退默认关闭；SEC-04 集成通过。 |
| REQ-005 / AC-005 | 无依赖自测、锁定依赖集成、静态门禁无新增、记录命令和结果；本文件与 PROGRESS。 |

## 未完成与风险

- 独立审查和正式验收未完成；本候选不表示已验收、可合并或可发布。
- SEC-02 的“发起端确认”需要新增客户端事件/UI 与老客户端兼容评估，未实现；6 位码在 TTL 内被猜中仍可能建立配对，当前只靠限额/TTL 降低概率。
- SEC-04 的设备标识/能力与路由职责分离、秘密生命周期协议重设计未做。
- SEC-05–SEC-07、EXT 未处理：无全局 `maxPayload`/连接/房间上限，`room-secrets` 消息次数未按连接限额，畸形消息告警可能被刷；`_send` 仍使用无效的 `this._wss.readyState` 检查；重复 peer ID/关闭幂等未改。
- `TRUST_PROXY` 未配置而实例位于代理后时，IP 房与限额按代理地址聚合；这是有意的安全默认，部署方必须按文档配置唯一可信跳。旧 `RATE_LIMIT` 数值不再设置跳数。
- 只在 Node 24.18 本地回环、合成 `ws` 客户端上验证；真实 Nginx/代理头、浏览器/PWA/Android、DataChannel、Docker 和公网 ICE 未验证。
- 工作区未提交，记录只对 `D:\project\WispDrop` 的 `dev-custom` 可访问；其他 worktree/分支不会自动收到。`node_modules` 为本轮验证安装，未纳入候选。