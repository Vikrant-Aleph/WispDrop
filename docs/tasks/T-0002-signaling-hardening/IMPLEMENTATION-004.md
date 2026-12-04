# IMPLEMENTATION-004｜C04 独立 CI 作业与负责人决策

任务：T-0002｜主开发 Agent｜2026-12-04 Asia/Shanghai｜有效 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜基准 `372814cf19d13dcc77300b23f4ff9f638458bb42`。未提交、未合并、未发布。本版承接 [IMPLEMENTATION-003](IMPLEMENTATION-003.md)（C03，[REVIEW-003](REVIEW-003.md) `PASS`），只落实负责人 2026-12-04 的三项决定：接受 D-005、确认 D-006、授权 R-009 独立 CI 作业；作为当前候选 `C04`。

## 负责人决策

- **D-005 接受**：负责人明确接受限流共同预算的残余猜测/拒绝服务风险，且不实现配对发起端确认；仅覆盖本轮 SEC-02 范围。记录已更新到 [DECISIONS D-005](DECISIONS.md#L32-L38)。
- **D-006 确认**：负责人确认 AC-003 的“一致”为同一可信来源与同一解析函数；`/ip` 显示完整地址，IPv6 限额键为 /64，不要求字符串相等。记录已更新到 [DECISIONS D-006](DECISIONS.md#L40-L44)。
- **R-009 授权**：负责人授权新增独立的 `security-integration` CI 作业；安装锁定依赖后运行 `test:security`。记录为 [DECISIONS D-007](DECISIONS.md#L46-L52)。

## 实际变更

- 新增 [.github/workflows/security-integration.yml](../../../.github/workflows/security-integration.yml)：
  - 与现有 `engineering-checks.yml` 分离，单独在 `dev-custom` / `master` 的 PR/Push 上运行。
  - `actions/checkout` 与 `actions/setup-node` 继续使用与 T-0001 相同的固定 SHA；`persist-credentials: false`；Node `24.18.0`；`timeout-minutes: 10`；`permissions: contents: read`。
  - 步骤：`npm ci --ignore-scripts --no-audit --no-fund` → `npm run test:security`；无 secrets、无发布凭据、无产物上传。
- [docs/development.md](../../development.md#L13-L18) 更新 `test:security`/CI 描述：新增独立作业、安装依赖理由、托管 CI 未执行、`offline-checks` 仍受 4 个既有 `public/` 问题影响。
- [DECISIONS.md](DECISIONS.md) 更新 D-005/D-006 的负责人接受/确认，并新增 D-007 记录 CI 授权与约束。
- **未改**服务端安全代码、客户端、存储、依赖、锁、许可证、品牌或发布配置；C03 的 SEC-01–04 修复与 REVIEW-003 结论继续适用。

## 候选 C04

工作区 `D:\project\WispDrop` / `dev-custom`，未提交。24 文件按路径严格排序（UTF-16 码点）的 `path + TAB + lowercaseSha256 + LF` 清单聚合 SHA-256 为 `b882238cb688a54c17190011a9c0807c80b3a5ddf737f3e4cbc2200371137865`。`TASK.md`、`INDEX.md`、`PROGRESS.md`、`FIXES.md`、本文件及审查/验收记录按记录另核，不纳入聚合。

| 路径 | SHA-256 |
| --- | --- |
| `.github/workflows/engineering-checks.yml` | `1bd9b41cf3755a23eb28d2044db15e9118a19071d914e219b8238b67e8215d81` |
| `.github/workflows/security-integration.yml` | `30c540c1592c8f11b0b530e10bc956389b44ef5dcacd7931e8307b07619a9721` |
| `dev/checks/check-project.mjs` | `b66efb0e3e1f2f2328923334a6e4baa304b5d56cc87badd77db7e3a8607214c2` |
| `dev/checks/check-project.test.mjs` | `6f29d81af2522e164038664c5e729a787ae356da0a6c0212ae6275d98cb1db71` |
| `dev/checks/security-unit.test.mjs` | `823e68fd980582def902af81315a530b45aa991cf84394df27c1f3c956a3bdf4` |
| `dev/checks/security.integration.test.mjs` | `cd7453270fbd6cdfe6d0e43ce1d1030c0591194327dfc17cd3405828b2587540` |
| `dev/nginx/default.conf` | `567ed60e8e7eb5f6ce775e2dec2377b9650909d6209c722200dded725f6051e9` |
| `docker-compose-dev.yml` | `ee6d60483364805e78bee1eae5fc9ef14f4b960509d8475d0858cda833476978` |
| `docs/architecture.md` | `054598ab69ec89b330bffd81365a78f9cc657e4b0f7e0f77f2f4445dba5a4828` |
| `docs/development.md` | `1f153c4419153fa2bc48c5ab2e2ae527acc2ae6fa4e688bbb54b0ede5550388b` |
| `docs/host-your-own.md` | `c32513d0b1ba456c42f37cd67c06337d30f10f38a956480c6848be366135bb6c` |
| `docs/tasks/T-0002-signaling-hardening/DECISIONS.md` | `73ea736bddb7112b3c972e3ad4ea2588db1bc6bef69e54fed25ae2d251eeeb05` |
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

## 自检与证据

| 命令或方式 | 结果 |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | 本地复跑退出 0，72 包；与 CI 作业安装步骤一致。 |
| `npm run test:security` | 9 通过 / 0 失败；与 CI 作业测试步骤一致。 |
| `npm run test:check` | 24 通过 / 0 失败。 |
| `npm run check` | 23 JS、56 JSON、165 资源引用，退出 1；4 个既有 `public/` 问题，无新增。 |
| `node --check` / `git diff --check` | 11 个改动/候选 JS 通过；差异无空白错误（退出 0）。 |
| YAML 核对 | 新工作流与现有 [engineering-checks.yml](../../../.github/workflows/engineering-checks.yml) 同构人工核对；本机无 YAML 解析器/actionlint，未做 schema 解析。托管 CI 未执行。 |
| 未执行 | 托管 GitHub Actions、真实 Ubuntu 环境、真实 Nginx/Cloudflare、浏览器/PWA/Android、DataChannel、Docker/Compose、公网 STUN/ICE、生产配置、提交/推送/发布。 |

## 兼容性与影响

- 新工作流只影响 CI：新增一个独立检查，不改变运行时、客户端、协议、依赖声明或现有 `offline-checks`。
- CI 安装使用锁定依赖和 `--ignore-scripts`，不执行依赖生命周期脚本；无 secrets、无写权限、无产物上传。
- `offline-checks` 仍会因 4 个既有 `public/` 资源问题失败；新增 `security-integration` 作业不会自动修复该既有红项，也不把整体 CI 变成必然绿灯。

## 未完成与风险

- C04 尚未独立复审；计划由未参与实施的审查者做聚焦 `REVIEW-004`（CI/文档/候选差异），随后生成正式验收 `REPORT-001`。
- 托管 CI 未运行；新工作流的 YAML schema、runner 网络/registry 可达性和实际执行时间未验证。
- `offline-checks` 的 4 个既有公开资源问题仍开放（ENG-04），整体 CI 可能仍为红；本任务未获授权修这些公开资源。
- R-012（SEC-06 数组增长）、R-003（>1000 秘密截断）、SEC-05–SEC-07/EXT 及真实环境验证仍未完成；D-005 接受不覆盖这些范围。
- 工作区未提交，记录只对 `D:\project\WispDrop` 的 `dev-custom` 可访问；`node_modules` 为本地验证安装，未纳入候选。