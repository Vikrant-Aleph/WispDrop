# T-0008 PLAN-002｜beta 多 STUN 与 ICE 诊断

2026-12-07（Asia/Shanghai）｜主开发 Agent｜`PENDING_APPROVAL`，绑定 [SPEC-002](SPEC-002.md)，仅供确认。与 [PLAN-001](PLAN-001.md) 并列补充，不替代生产范围或原 REQ-001～003。本轮只读取仓库、登记提案，不激活需求，不实施或发布。

## 基础与实现边界

- 本地 beta.1 分支、跟踪引用和标签均指向 `fc372f31516577409e4ea69e4aa1b875034c5976`；当前唯一 worktree 在 `master` `9540077ad15db0ec79df5ba733545ca68f78edf1`，已有未提交工作，不能直接用作 beta 基线或覆盖。获准实施后，在独立 worktree 从准确 beta.1 提交建立 beta.2 候选，只带必要需求/计划记录。远端镜像可拉取性未联网核验。
- [服务端](../../../server/index.js#L40-L56) 已从 `RTC_CONFIG` 读取完整 RTC 配置，[WS](../../../server/ws-server.js#L64-L85) 下发配置，[页面](../../../public/scripts/network.js#L1027-L1035) 原样交给 `RTCPeerConnection`。优先仅新增 beta 镜像内配置，复用三个通路，不实现应用层选取、轮换、主动 ICE 重启或中继。连接每次创建时使用完整端点列表；无法用 WebRTC API 强制/保证各 Binding 包在同一时刻发送，也不能保证各浏览器对所有不可达或不可解析端点都发出报文。验收区分「全部一次性配置」和「观察到的浏览器外连」。
- 提议 beta.2 首批只内置 [SPEC-002 列出的前三个](SPEC-002.md#5-全量并发语义关键约束)：miwifi、bilibili、Cloudflare，不加入可选 Google。第三方可看到客户端源地址/端口，列表与可用性须确认；不将提案列出的网络探测当作本轮证据。正常连接何时销毁/重建沿用已有实现。

## 实施、验收与回滚（获准后）

| 工作项 | 拟实施与自检 |
| --- | --- |
| W-005 / AC-004、005、007、010 | 仅在独立 beta.2 候选新增 `rtc_config.beta.json` 与镜像内 `RTC_CONFIG` 默认路径；使用该镜像的既有启动路径，版本号及锁元数据对齐。未显式覆盖时下发完整 STUN-only 列表且 `wsFallback=false`；保留现有文件环境覆盖机制，不改正式镜像、不新增默认服务端口。文档说明第三方无 SLA、配置覆盖、`RTC_CONFIG=false` 恢复上游单 STUN，以及换回 beta.1 标签的回滚，不迁移数据。核查若部署显式覆盖 `RTC_CONFIG`、`WS_FALLBACK` 或 `SIGNALING_SERVER`，不能只靠切镜像标签推断有效配置。 |
| W-006 / AC-005、006、008 | 新增独立静态诊断入口（支持实例相对路径）；由用户点击开始，打开同源 `/server` 现有 WS，限时读取 `ws-config` 后主动结束连接，不携带现有配对 ID，不发送任何加房或配对消息。只使用可信部署配置中无凭据的 STUN URL；不提供任意 URL 输入，不在探针里访问 TURN。每个端点独立建临时 `RTCPeerConnection` 进行本地候选采集，最多只用本地 data channel 触发 gathering，不发 SDP 给服务端、不打开对端数据通道。完成、失败、诊断超时、用户取消/页面离开均关闭资源；诊断超时只用于释放探针，不影响正常应用的候选或重试。界面与可复制摘要仅保留端点与 `host/srflx/relay` 计数、状态，不保留候选原文、地址、原始错误或身份。`srflx=0` 只表示未观察到，不直接判定端点被封锁；有 `srflx` 也不证明穿透成功。 |
| W-007 / AC-004～009 | 自动化只用替身/本地夹具，确认多 URL 原样下发、正常连接重建仍用全量列表、不存在轮换、探针逐项计数及正常/异常关闭、拒绝非 STUN 或带凭据配置、无地址泄漏；若运行浏览器实测，本地测试配置替换公网列表。运行 `npm run check`、`npm run test:check`、`npm run test:security` 及适用回环检查。仅增独立页与镜像配置时不改已有 SW 世代；如批准对主应用日志同步脱敏，需追加主应用回归并按规则从 `.15` 递增缓存世代。实质实施后写 `IMPLEMENTATION-002` 并独立送审。 |
| W-008 / AC-007 | 问题：现有 [静态门禁](../../../.github/workflows/engineering-checks.yml#L3-L7) 与 [安全门禁](../../../.github/workflows/security-integration.yml#L5-L9) 不会因推送 beta 分支自动运行；[标签 Release](../../../.github/workflows/zip-release.yml#L55-L59) 未显式标预发布，[GHCR 工作流](../../../.github/workflows/github-image.yml#L14-L17) 则在标签推送后自动发布镜像。提议仅在 beta 候选中补 beta 分支的相关门禁触发，并确保 beta 标签生成的 Release 明确为 pre-release、GHCR 只发布预期 beta 标签。完成候选自检及审查后另获准确提交、推送与发布授权，再触发这些具有远程副作用的操作。由用户在两张实际 Wi-Fi 网分别跑探针、回传脱敏计数与卡片/传输结果，不能用 CI 替代实网验收。 |

## 生效前待确认

1. 是否接受仅在 beta.2 使用 miwifi、bilibili、Cloudflare 三家（不加 Google），并把「并发」验收定义为完整列表一次性交给浏览器、不做轮换，实际请求调度与结果单独观察。
2. 隐私验收的边界：[既有主应用的 WS 收发日志](../../../public/scripts/network.js#L153-L163)会打印信令消息对象，其中可含 SDP/ICE 和地址。如果 AC-008 要覆盖这些既有日志，需要批准在 beta.2 同步修改主应用并处理缓存；如果只覆盖新增探针、beta 测试和收集的证据，本轮可不改主应用。两者都不记录探针完整公网 IP，不把现有日志当验收材料。
3. 是否同意 beta.2 候选内的 CI/预发布标记调整。实施确认和发布授权分开：未确认前不创建 beta.2 候选、推标签、发镜像或部署，不移动 `master`。
