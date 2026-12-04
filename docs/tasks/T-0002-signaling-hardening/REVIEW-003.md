# REVIEW-003｜T-0002 C03 复审

任务：T-0002｜轮次：003（C03 聚焦复审）｜日期：2026-12-04 Asia/Shanghai｜审查者：`security-review`，独立只读审查 Agent，未参与实施或修复。关联 [SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)、[IMPLEMENTATION-003](IMPLEMENTATION-003.md)、[FIXES](FIXES.md)；前卷 [REVIEW-001](REVIEW-001.md)、[REVIEW-002](REVIEW-002.md)。基准 `372814cf19d13dcc77300b23f4ff9f638458bb42`；当前候选 `C03`，工作区 `D:\project\WispDrop` / `dev-custom`，未提交。

**结论：`PASS`（仅限本任务已批准的 SEC-01–SEC-04 候选范围）。** C03 相对 C02 只改动了五个候选文件及其哈希；R-013 的 IPv4-mapped 文本归一化经独立单测、直接探针和真实入口 `/ip`/WS IP 房复验通过；R-014 的 `/ip` 与 /64 限额键差异已在文档和 DECISIONS D-006 中说明。R-001–R-011 的 C02 结论不受影响。R-012 仍未修复，作为 SEC-06/容量开放项保留；R-004 的 D-005 负责人接受、R-009 的 CI 授权、R-003 的 >1000 秘密截断以及 SEC-05–07/EXT、真实代理/浏览器/DataChannel/Docker/公网 ICE 仍未完成。未发现 R-015 起的新代码缺陷或新可利用回归；C03 达到本任务已批准的 SEC-01–04 范围，但**不等于正式验收、合并、发布或部署**。

## 1. 候选身份与差异

- `git status --short --branch --untracked-files=all`：仅 `dev-custom`，无暂存差异；9 个已跟踪修改路径未变，C03 相关记录/候选仍为未跟踪文件。`public/`、`package-lock.json`、`LICENSE`、`.npmrc`、`Dockerfile` 和常规 Compose 无差异；依赖未改。
- 按 [IMPLEMENTATION-003 的候选表](IMPLEMENTATION-003.md#L16-L40) 重新计算 23 个逐文件 SHA-256：**23/23 与表一致**；严格路径排序（这些路径全为 ASCII，与 UTF-16 码点序一致）拼接 `path + TAB + lowercaseSha256 + LF` 的 UTF-8 清单聚合为 **`6c086e48322f434e2a7edefbfac28f5deea20a4e8848e380900d2cbac941e584`**，与记录一致。
- 以 C02 的 [IMPLEMENTATION-002 表](IMPLEMENTATION-002.md#L20-L46) 逐项对照：**只有五个文件哈希变化**，其余 18 个不变，无新增/移除路径。变化为 `dev/checks/security-unit.test.mjs`、`server/client-ip.js`、`docs/development.md`、`docs/host-your-own.md`、`docs/tasks/T-0002-signaling-hardening/DECISIONS.md`；`SPEC-001.md` 保持 `e8c315bd…` 原哈希，`PLAN-001.md`、`package.json`、`server/peer.js`、`server/ws-server.js`、`server/server.js`、`server/index.js`、`server/helper.js`、`server/pair-key-store.js`、`server/rate-limiter.js`、`server/room-registry.js`、`dev/checks/security.integration.test.mjs`、`dev/nginx/default.conf`、`docker-compose-dev.yml`、`docs/architecture.md`、`.github/workflows/engineering-checks.yml`、两个 `check-project` 文件哈希不变。差异范围与任务消息一致。
- T-0001 验证依赖的三个哈希仍与 T-0001 IMPLEMENTATION-004 一致；`TASK.md`、`INDEX.md`、`PROGRESS.md`、`FIXES.md`、`IMPLEMENTATION-003.md` 及审查记录按记录不纳入聚合，指针另核。
- 本审查只读取、复跑命令和创建本文件；未修改源码、客户端、依赖、锁、许可证或既有记录，未安装依赖，未提交、推送、切换分支、stash、reset 或 clean。

## 2. 独立运行与证据

环境：Windows NT `10.0.26300.0`，PowerShell `5.1.26100.9818`，Node `v24.18.0`，npm `11.16.0`，Git `2.51.1.windows.1`。依赖为工作区既有安装，`npm ls --depth=0` 与锁一致；本审查未重新安装。

| 命令 / 方法 | 独立结果 |
| --- | --- |
| `npm run test:check` | **24 通过 / 0 失败**：14 个既有检查器测试 + 10 个安全单测（新增 IPv4-mapped 归一化用例）。 |
| `npm run test:security` | **9 通过 / 0 失败**；SEC-01–04 集成覆盖与 C02 相同，未因 client-ip 改动回归。 |
| `npm run check` | 退出 1；**23 JS、56 JSON、165 资源引用，4 个问题**：`lang/pt.json` 未预缓存；OG/Twitter 512 图缺失（各一条）；通知 128 图缺失。四项均在未改动的 `public/` 文件，与既有 ENG-04 一致。 |
| `node --check` / `git diff --check` | 改动 JS（`server/client-ip.js`、`dev/checks/security-unit.test.mjs`）及候选 11 个 JS 全部退出 0；`git diff --check` 退出 0，仅 Git 的 LF→CRLF 提示。 |
| 真实入口冒烟（本审查） | `127.0.0.1:32123`、`--localhost-only`、`RATE_LIMIT=true`、`DEBUG_MODE=true`、`TRUST_PROXY=1`、`WS_FALLBACK=false`、`RTC_CONFIG=false`、`SIGNALING_SERVER=false`：`/` 200 且含 HTML，`/config` 200，`/ip` 对 `::ffff:c000:201`、`::ffff:192.0.2.1`、`0:0:0:0:0:ffff:c000:201` 均返回 `192.0.2.1`；`::ffff:2001:db8:1:2`、`fe80::1%eth0` 保持完整；WS 对 `::ffff:c000:201` 的 IP 房为 `192.0.2.1`、`peers=0`，与 `::ffff:192.0.2.1` 客户端共享同一房（`peers=1`）；非映射 IPv6 的 IP 房保持完整。进程已终止，端口无监听。使用默认 Google STUN，不代表 EXT-01/ICE。 |
| 非法 `TRUST_PROXY` | `TRUST_PROXY=11` 退出 1 并输出 `TRUST_PROXY must be an integer between 0 and 10`。 |
| 直接探针（Node，无文件写入） | `getClientIp`：`::ffff:c000:201`/`::ffff:192.0.2.1`/`0:0:0:0:0:ffff:c000:201` → `192.0.2.1`；`::ffff:7f00:1` → `127.0.0.1`；`::ffff:ffff:ffff` → `255.255.255.255`；`::ffff:2001:db8:1:2`、`2001:db8::1`、`fe80::1%eth0` 保持原文本；XFF 路径对映射地址同样得到 `192.0.2.1`。`getRateLimitKey`：映射地址（点分/十六进制/展开）→ `192.0.2.1`，非映射 IPv6 → `…::/64`。 |
| 未独立复跑 | `npm ci` 的 72 包精确计数、`npm view ws`、真实 Nginx/Cloudflare、浏览器/PWA/Android、DataChannel、Docker/Compose、公网 STUN/ICE、生产配置；CI 未执行；HTTP 429 的实际 /64 键未通过响应观测。 |

## 3. R-013 / R-014 / R-012 与关联项

### R-013（IPv4-mapped 归一化）：`VERIFIED`

- [client-ip.js](../../../server/client-ip.js#L3-L24) 只在 `expandIpv6` 展开后前五组全为 `0000`、第六组为 `ffff` 时，把最后 32 位转点分 IPv4；[client-ip.js](../../../server/client-ip.js#L30-L56) 的展开器同时处理点分、十六进制、压缩/展开形式。`::ffff:c000:201`、`::ffff:192.0.2.1`、`0:0:0:0:0:ffff:c000:201` 均得到 `192.0.2.1`；`::ffff:2001:db8:1:2` 属非 IPv4-mapped 前缀，保持完整；普通 IPv6、带 zone 文本不被剥离。
- 新增单测覆盖点分、十六进制、展开映射、`::ffff:7f00:1`、非映射 `::ffff:2001:db8:1:2`、zone 文本和 rate key；`test:check` 24/0。本审查自己的直接探针与真实入口 `/ip`/WS IP 房复验一致：映射形式共享 `192.0.2.1` 房，非映射 IPv6 保持完整。
- 结论：**`VERIFIED`**。没有发现新的归一化回归；mapped 地址按 IPv4 处理，其限额键是完整 IPv4（不再是 /64），这与“映射为 IPv4”语义一致，正常点分 Node/代理路径行为不变。

### R-014（`/ip` 与限额键表述）：`VERIFIED`（解释性决策）

- [development.md](../../development.md#L24) 明确 `/ip` 返回完整解析地址、IPv6 限额键另行归一化到 /64、两者是同一来源的不同用途且不要求字符串相等；[host-your-own.md](../../host-your-own.md#L349-L352) 同步；[DECISIONS D-006](DECISIONS.md#L39-L43) 将 AC-003 的“结果一致”解释为同一可信来源和同一解析函数，不改动已批准 SPEC 文本。`SPEC-001.md` 哈希保持原值，确认未被改写。
- 本审查真实入口确认 `/ip` 对 `2001:db8:1:2::1` 返回完整地址，`getRateLimitKey` 返回 `2001:0db8:0001:0002::/64`；HTTP `keyGenerator`/WS 限额使用 /64，发现房与 `/ip` 使用完整地址。文档和 D-006 与代码一致。
- 结论：**`VERIFIED`（文档/决策）**。保留治理说明：D-006 是项目决策记录，不是对已批准 SPEC 的修订；正式验收/负责人确认时应明确认可该解释。若负责人坚持 AC-003 的字符串字面一致，需另开需求/实现变更并重新验收。
- 未验证：HTTP 429 的实际 /64 键未通过响应观测；仅代码路径和 WS 集成覆盖。

### R-012（SEC-06 数组增长）：仍开放

- [peer.js](../../../server/peer.js#L179-L189) 哈希与 C02 的 `f2906bdc…` 完全相同，C03 未改；`FIXES` 仍标 `OPEN（SEC-06，范围外）`，[IMPLEMENTATION-003](IMPLEMENTATION-003.md#L9) 明确不修。
- C02 的独立探针（重复同一 `room-secrets` 五次，`peer.roomSecrets` 从 1 增至 5）仍适用；本轮没有代码变化，故不重复计为新回归，但该 P2 残余仍存在，需 SEC-06/容量任务处理。R-008 的范围回退仍成立，不把 C03 当作 SEC-06 已修复。

### R-004 / R-009：未变

- R-004：每来源未决 50、全局/NAT DoS 与发起端确认仍由 [DECISIONS D-005](DECISIONS.md#L32-L37)、[FIXES R-004](FIXES.md#L10)、[IMPLEMENTATION-003](IMPLEMENTATION-003.md#L62) 记录，负责人接受仍开放；本轮未改变。
- R-009：CI 未接入 `test:security`；[FIXES R-009](FIXES.md#L15) 仍 `DEFERRED`，如要求 CI 覆盖需 **负责人授权** 改变 CI 依赖策略；不是本候选阻断项。`engineering-checks.yml` 哈希与 C02 相同。

## 4. SEC-01–SEC-04 与兼容性

- **SEC-01：** 严格标识、`Map` 房型隔离、对象身份成员判定、`__proto__`/`constructor` 拒绝和 101 秘密用例未变；C03 的 `normalizeAddress` 不影响房间/秘密校验。未发现跨房串扰。
- **SEC-02：** TTL、单次消费、来源/全局固定窗口、每来源未决 50、全局未决 1000 未变；映射 IPv6 归一化为 IPv4 后按完整 IPv4 地址参与限额，非映射 IPv6 仍按 /64；未改变配对流。D-005 的 DoS/发起端确认残余仍开放。
- **SEC-03：** 默认忽略 XFF/CF、右侧第 N 跳、非法 `TRUST_PROXY` 退出、HTTP/WS 共用来源解析、IPv6 /64 限额、发现房完整地址均未回归。R-013 修复后，映射 IPv6 的来源与 `/ip`/IP 房一致；R-014 的 `/ip` 与限额键差异已明确。开发 Nginx/Compose 契约未变。
- **SEC-04：** 信令成员校验、白名单/长度/频率、秘密房删除/轮换授权和默认回退关闭未改；C02 的 96 KiB/辅助字段上限与正常 SDP/ICE/`connected` 通过保持不变。C03 未触碰信令逻辑。
- **兼容性：** 当前客户端字段形状未变；`::ffff:` 映射客户端现在与对应 IPv4 共用 IP 房和限额（更一致）；普通 IPv4、非映射 IPv6、zone 文本保持；当前客户端正常 SDP/ICE 值不受上限影响。旧 PWA/Android、真实浏览器/DataChannel 未运行，仍不记为兼容通过。

## 5. 新发现（R-015 起）

**未发现 R-015 起的新代码缺陷、跨房/伪造 sender/默认回退回归或新的可利用攻击面。** 仅保留以下非缺陷说明，不另编号为问题：

- mapped IPv6 归一为 IPv4 后，其限额键是完整 IPv4 而非 /64；这是 R-013 语义的直接结果，与“IPv4-mapped = IPv4”一致。若文档希望强调这一点，可在后续补充“映射地址按 IPv4 处理”，不影响当前结论。
- D-006 是解释性决策而非 SPEC 修订；正式验收应确认该解释，不把本轮 PASS 当作 AC-003 字符串字面一致的批准。
- R-012（SEC-06 数组增长）、R-003（>1000 秘密截断）、R-004（D-005 接受）、R-009（CI 授权）仍开放；SEC-05–07/EXT 和真实环境未验证。

## 6. 未验证与范围外风险

- **R-004 接受：** D-005 的全局/NAT DoS 与 SEC-02 发起端确认仍未获负责人接受；正式验收前需明确接受或另立产品任务。
- **R-009 CI：** 仍只跑无依赖检查；`test:security` 只在本地；改 CI 依赖策略需负责人授权。
- **R-012 / R-003 / R-005 残余：** SEC-06 数组增长；单消息 >1000 秘密截断；/64 不能阻止拥有更大 IPv6 分配者在多个 /64 间轮换；这些属后续容量/协议任务。
- **测试覆盖：** 未动态强制前导零码实际生成；HTTP 429 的 /64 键未通过响应观测；`npm ci` 72 包计数、`npm view ws` 未复跑；CI 未运行。
- **真实环境：** 真实 Nginx/Cloudflare、浏览器 Chromium/Firefox/Safari/iOS、旧 PWA/Android、DataChannel、Docker/Compose、公网 STUN/ICE、生产配置均未验证；本审查的 `/`、`/config`、`/ip`、WS 只代表 Node 24 回环和合成客户端。默认 Google STUN 是 EXT-01 基线。
- **记录指针：** `TASK`/`INDEX` 仍以 `REVIEW-003` 待生成描述；本文件生成后由主开发更新 `TASK`/`INDEX`/`FIXES`，不修改历史卷。

## 7. 结论与下一步

- **结论：`PASS`（已批准的 SEC-01–SEC-04 候选范围）。** C03 的五个变化文件、23 文件哈希与聚合均精确；R-013 `VERIFIED`，R-014 `VERIFIED`（解释性文档/决策）；C02 的 R-001–R-011 结论不受影响；没有 P0/P1 剩余。R-012 仍为 SEC-06 开放项，R-004 D-005 接受、R-009 CI 授权、R-003 >1000 截断和 SEC-05–07/EXT、真实环境仍未完成；**不等于正式验收、合并、发布或部署**。
- **下一步：** 主开发按本卷更新 `FIXES` R-013/R-014 为 `VERIFIED`，保留 R-012 `OPEN`，并在正式验收前由负责人处理 D-005、R-009（如要求 CI 覆盖则先授权）、R-012/SEC-06 与真实环境验证；D-006 的解释性决策应在验收记录中确认。修复/接受后再做独立验收，不覆盖本卷。