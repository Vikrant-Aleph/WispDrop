# T-0008 IMPLEMENTATION-006｜NAT 启发式、失败提示与 WSS 重连

2026-12-08（Asia/Shanghai）｜主开发 Agent｜[SPEC-004](SPEC-004.md) / [PLAN-004](PLAN-004.md)。本报告覆盖 `beta/v1.11.5-beta.3` 的本地实施与自检；[IMPLEMENTATION-005](IMPLEMENTATION-005.md)、[REVIEW-006](REVIEW-006.md) 仍是 beta.2 提交 `6ff10bb` 的历史证据，不适用于本候选。当前未提交、未推送、无 beta.3 标签。

## 候选与授权

- 工作区 `D:\project\WispDrop-beta.2` / 分支 `beta/v1.11.5-beta.3`，从 `6ff10bbe9ec75f9192645f594c5f4e4c120fc1da` 起。
- 29 个非任务目录路径（27 个已跟踪修改 + 2 个未跟踪新增：`public/scripts/nat-type.js`、`dev/checks/nat-type.test.mjs`），按[既有指纹算法](IMPLEMENTATION-001.md#L35)复算 SHA-256 `3d8fa16d498c3da501607670e459eec7ccbe40ba2dbcc39522eeeda4f84d29fe`。任务目录内的 SPEC/PLAN/DECISIONS/证据/审查记录不计入指纹。
- 本报告的指纹与验证数字只对应 `3d8fa16…29fe` 快照；REVIEW-007 之后的返修（徽标单元用例、浏览器连接变化阶段、README 标签）记录在 [IMPLEMENTATION-007](IMPLEMENTATION-007.md)，不回填本报告。
- 负责人已批准 D-001～D-007（[DECISIONS](DECISIONS.md)）。**明确未授权推送分支、打标签、发镜像或部署**；`master` 与 `v1.11.5-beta.2` 未移动。

## 实际实施

| 需求 | 实施 | 关键边界 |
| --- | --- | --- |
| REQ-301 | [network.js](../../../public/scripts/network.js#L35-L100) 新增 `WS_LIVENESS_MS = 2500` 与活性计时器；`_reconnect()` 在 `CONNECTING` 直接返回，在 `OPEN` 等到服务端消息或 2.5 s 静默；静默走 [`_softReconnect()`](../../../public/scripts/network.js#L344-L380)，不发送 `disconnect`、不动 `peer_id`/多标签列表、不发布 `ws-disconnected`；`pagehide` 仍硬清理并清除计时器。[browser-tabs-connector.js](../../../public/scripts/browser-tabs-connector.js#L44-L55) 对缺失/非数组/未命中 peer 直接返回。 | 不改信令协议；服务端同 peerId 重连仍可能有 `peer-left/joined` 闪动，进行中的传输仍可能中断（SPEC-004 §3.1 已声明）。 |
| REQ-302 | 新增 [nat-type.js](../../../public/scripts/nat-type.js)：`fromStats`、`evaluate`（`nat4-like` / `stun-blocked` / `unknown`，永不 `cone-like`）、`publish`（仅在变化时发布）。[RTCPeer](../../../public/scripts/network.js#L1040-L1110) 在 gathering 完成时读取一次 `getStats()`；`failed` 时在断开前发布脱敏 `peer-connection-failed`。 | 默认 Chromium 不提供本地基，因此按不同 STUN URL + 不同映射端点计数；不做页面加载探测。 |
| REQ-305 | [NetworkStatusUI](../../../public/scripts/ui.js#L2862-L2898) 仅在可见、信令稳定、无 relay 且按 peer 首次时提示一次；按 NAT 类型选择文案。[FooterUI](../../../public/scripts/ui-main.js#L196-L232) 新增页脚徽标 setter；[index.html](../../../public/index.html#L167-L168) 新增 `#nat-type`，初始 `unknown`。 | 绝不显示 IP/端口/candidate/NAT1～4；`unknown` 不断言 NAT4。 |
| REQ-303 | [ice-probe.html](../../../public/ice-probe.html#L29-L40) 与 [ice-probe.js](../../../public/scripts/ice-probe.js#L185-L300) 新增独立「检查 NAT 行为」按钮：同一个 PC 使用全部配置 URL，最多 10 s，只显示启发式结论与脱敏摘要；完成/超时/取消/页面离开释放 PC 与计时器。 | 与逐端点诊断互不影响；不访问任意 URL。 |
| REQ-304/306 | 缓存世代 `.19` → `.20`（[service-worker.js](../../../public/service-worker.js#L3)），预缓存 `nat-type.js`；[main.js](../../../public/scripts/main.js#L13-L16) 延迟加载顺序、探针页脚本顺序同步；`package.json`/锁版本 `1.11.5-beta.3`；新增/扩展测试与双语 README、host/development/architecture 文档。 | 无数据迁移、无强制刷新；beta.3 尚未发布。 |

## 验证

Windows / Node 24.18.0 / npm 11.16.0 / Chrome 158.0.8127.108；使用现有依赖副本；HTTP/WS/CDP 仅回环，STUN 为 `.invalid` 或被夹具清空，未访问公网 STUN/TURN。

| 命令 | 结果 |
| --- | --- |
| `npm run check` | 退出 0：30 JS、56 JSON、172 资源引用，0 问题。 |
| `npm run test:check` | 退出 0：82/82。新增 NAT 纯函数 6/6、探针 8/8（含 NAT 区）、信令重连/提示 15/15。 |
| `npm run test:security` | 退出 0：10/10。 |
| `node --test 'dev/checks/*.test.mjs'` | 171/174，退出 1；失败仅为未改动的 CLI 三项（Windows 检出 CRLF）。隔离导出 HEAD 的 LF 原件并以 Git Bash 复跑：3/3、退出 0。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | 退出 0（75.3 s）：正常发现/传输、断线恢复、语言、UA 守护、OPFS/ZIP、完整性、500 MiB 续传通过；ICE 诊断四个逐端点结果、NAT 区存在且 DOM 无 IP；SW 隐私阶段通过。页脚徽标断言只接受 `NAT: unknown` / `NAT4-like` / `STUN blocked`，且 title 披露启发式。 |
| `git diff --check` | 退出 0（仅 Git 提示新文件将来可能转换行尾，无空白错误）。 |

## 复现与回归强度

- WSS：4 条新增定向用例在旧 `reconnect()`/`removePeerIdFromLocalStorage` 上失败（握手期关闭 socket、OPEN 不等待心跳、静默软重连、缺失 peerId 抛异常）；当前全通过。`pagehide` 用例在旧代码上也通过，属保护性回归而非红灯。固定假时钟与假 socket，非随机等待。
- NAT：6 条纯函数/事件用例覆盖两种 URL、不同/相同映射、单 URL、host-only、空值、发布去重与失败事件顺序；相同映射明确断言不得为 `cone-like`。
- 探针：NAT 区使用一个 PC 与全部 URL，超时释放；摘要不含地址/端口。
- 浏览器：真实 Chromium 验证徽标存在、NAT 区可运行（夹具下无 STUN → `STUN blocked`）、无地址泄漏；不能验证真实 NAT4-like，因为夹具清空 STUN。

## 失效与剩余风险

- [REVIEW-006](REVIEW-006.md) 的 34 路径结论只对 `6ff10bb` 有效；本候选必须重新独立审查（预计 `REVIEW-007`）。
- 真实两张 Wi-Fi、四个公网 STUN 可达性、NAT4/CGNAT 行为、失败提示的实际触发均未验证；默认 Chromium 下 NAT 本地基被隐藏，`NAT4-like` 只是端点计数启发式，可能假阳性/假阴性。
- 无 TURN 时仍可能无卡片；WSS 静默重连仍可能让对端闪断；服务端会话接管未实现。
- AC-007（分支/标签/托管 CI/GHCR/Release）与本轮无关且未执行；beta.3 未推送、无标签、无镜像。
- 未提交；记录与候选不会自动跨 worktree 可见。