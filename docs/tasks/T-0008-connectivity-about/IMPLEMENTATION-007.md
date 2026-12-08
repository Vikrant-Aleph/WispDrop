# T-0008 IMPLEMENTATION-007｜REVIEW-007 四项 P3 修复

2026-12-08（Asia/Shanghai）｜主开发 Agent｜依据 [SPEC-004](SPEC-004.md) / [PLAN-004](PLAN-004.md) / [DECISIONS](DECISIONS.md)，处理 [REVIEW-007](REVIEW-007.md) 的 R-007～R-010。

- 关系：[IMPLEMENTATION-006](IMPLEMENTATION-006.md) 绑定 29 路径候选 `3d8fa16…29fe`，是 REVIEW-007 的审查对象。本轮按 R-007 的明确要求就地更正了 006 的候选拆分、套件计数与红灯数（未改写其结论或架构描述）。由于候选随后增加了一条单元测试与一个浏览器阶段，指纹已变化，本报告成为当前候选的新绑定。
- 授权：仅本地修复、验证与送审；**未推送 `beta/v1.11.5-beta.3`、未打标签、未发镜像**。`master` `9540077` 与 `v1.11.5-beta.2` 均未移动。

## 逐项处理

| ID | 核实 | 修改 | 验证 |
| --- | --- | --- | --- |
| R-007 | 属实。`git status` 实测 27 已跟踪修改 + 2 未跟踪；完整套件 172/175；旧代码红灯为 4 项新用例（`pagehide` 用例在旧代码上也通过，属保护性回归）。TASK.md 确有两处自相矛盾。 | [IMPLEMENTATION-006](IMPLEMENTATION-006.md) 候选拆分、套件计数、红灯数改为实测值；[TASK](TASK.md) 删除「当前工作区无产品代码未提交差异」，明确为未暂存未提交，并把报告指针改为有效版本。 | 复算 `git status` 与 `node --test 'dev/checks/*.test.mjs'`，数字一致。 |
| R-008 | 属实。原浏览器断言只接受三种文本之一，初始 HTML 即 `NAT: unknown`，接线断开仍会通过。 | [connectivity-about.test.mjs](../../../dev/checks/connectivity-about.test.mjs) 新增用例：用真实事件目标构造 `FooterUI`，触发 `nat-type`（`nat4-like`/`stun-blocked`/非法值）与 `translation-loaded`，断言徽标文本与 title。 | 变异实验：删除 `Events.on('nat-type', …)` 后该用例失败、恢复后通过。 |
| R-009 | 属实。`--network-recovery` 只覆盖服务端关闭 socket 路径，未派发 `navigator.connection` 的 `change`。 | [browser-loopback.mjs](../../../dev/checks/browser-loopback.mjs) 新增阶段：在已连接页派发 `change`，断言事件到达、socket 仍 `OPEN`、无替换 socket、未发送 `disconnect`、`peer_id` 与 peer 卡片保留。 | 当前候选通过（86.7 s）；把 `network.js`/`browser-tabs-connector.js` 回退到 beta.2 后该阶段失败，证明是有效红灯。 |
| R-010 | 属实。行标签写「仅 beta.2 镜像」但锚点已是 beta.3，且 beta.3 同样内置四个 STUN。 | [README.md](../../../README.md) 与 [README.en.md](../../../README.en.md) 标签改为「beta.2 / beta.3 镜像」。 | `node --test dev/checks/readme-locales.test.mjs` 2/2。 |

未改需求口径、公共契约、STUN 列表、信令协议或存储；无新增依赖。

## 验证

Windows / Node 24.18.0 / npm 11.16.0 / Chrome 158.0.8127.108；沿用现有依赖副本；HTTP/WS/CDP 仅回环；测试 STUN 为 `.invalid` 或被夹具清空。

| 命令 | 结果 |
| --- | --- |
| `npm run check` | 退出 0：30 JS、56 JSON、172 资源引用，0 问题。 |
| `npm run test:check` | 退出 0：83/83（新增徽标用例）。 |
| `npm run test:security` | 退出 0：10/10。 |
| `node --test 'dev/checks/*.test.mjs'` | 172/175，退出 1；失败仅为未改动 CLI 三项（Windows 检出 CRLF），隔离 LF 原件 + Git Bash 复跑 3/3。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | 退出 0（86.7 s）：含新增连接变化阶段、NAT 区与页脚徽标、SW 隐私与敏感缓存断言。 |
| `node --test dev/checks/readme-locales.test.mjs` | 2/2。 |
| `git diff --check` | 退出 0。 |

## 候选

- 29 个非任务目录路径（27 已跟踪修改 + 2 未跟踪），SHA-256 `b37fb93cfe5faaaa8c8021c468356969db19a062d5d7b7dd2ad7a875e99d2a9c`。
- 任务目录内的 SPEC/PLAN/DECISIONS/证据/审查记录不计入指纹；未暂存、未提交。

## REVIEW-008 后追加（2026-12-08）

[REVIEW-008](REVIEW-008.md) 对本候选（29 路径 `b37fb93…2a9c`）作通过，仅提 R-011：IMPLEMENTATION-006 绑定旧指纹却混入本轮计数。已恢复 006 为其快照数字（82/82、171/174、75.3 s）并标注边界；本报告保留 83/83、172/175、86.7 s 与两条新增证据。该修正只改任务目录记录，产品代码与候选指纹不变。

用户 2026-12-08 指示“改好就发 beta-3”。据此：提交当前候选、推送 `beta/v1.11.5-beta.3`、打 `v1.11.5-beta.3` 标签，由既有标签工作流构建 GHCR 镜像与预发布 Release。不移动 `master` 与 beta.1/beta.2 标签，不合并上游。托管 CI/镜像的实际结果以仓库运行记录为准，本轮不代为声称通过。

## 剩余风险

- 真实两张 Wi-Fi 的 NAT4 行为、跨浏览器/移动端、AC-007 发布链仍未验证；`NAT4-like` 仍是启发式，可能假阳/假阴。
- WSS 静默重连仍可能让同房对端短暂闪断，进行中的传输可能中断（SPEC-004 §3.1）。
- 其余语言缺少新键时回退英文并产生 console 警告，功能正确但属噪音。
- 本报告不是独立复审结论；四项状态为 `FIXED_PENDING_REVIEW`，需独立复验。