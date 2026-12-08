# T-0008 IMPLEMENTATION-002｜beta.2 多 STUN 与 ICE 诊断

2026-12-07（Asia/Shanghai）｜主开发 Agent｜[SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)。本报告覆盖新增 beta.2 候选；[IMPLEMENTATION-001](IMPLEMENTATION-001.md)、[FIXES](FIXES.md) 和 [REVIEW-002](REVIEW-002.md) 仍是基础修复及 R-001 对应历史候选的证据，不当作 beta.2 审查结论。当前仅本地自检完成，未验收或发布。

## 候选与授权

- 独立工作区 `D:\project\WispDrop-beta.2`，分支 `beta/v1.11.5-beta.2`，基准为 beta.1 标签解析的提交 `fc372f31516577409e4ea69e4aa1b875034c5976`。在该基准上有 23 个非任务目录差异（17 个已跟踪修改、6 个未跟踪），按 [IMPLEMENTATION-001 的算法](IMPLEMENTATION-001.md#L35) 排除本任务目录后复算 SHA-256 `11185706281a6f39ede0dec61413a72f17741c58ddd278b3289bf127e4a764eb`。未暂存或提交；新文件、依赖副本和任务记录不会自动跨 worktree 可见。
- 原 `D:\project\WispDrop` / `master` 仍为 `9540077ad15db0ec79df5ba733545ca68f78edf1`，其 19 路径未提交代码候选指纹仍为 `fe90d3ded6a56937db6de0a30823d745b74437e4b4308bbefe033b6744377761`。只批准了 beta.2 候选、本地实施与验证，未批准这轮提交、推送、打标签、发镜像或部署。

## 实际实施与验收状态

| 条目 | 实施、验证与边界 |
| --- | --- |
| AC-004、005：四个 STUN 完整下发 | [beta 配置](../../../rtc_config.beta.json)列出 miwifi、bilibili、Cloudflare、Google 四个无凭据 URL；[镜像](../../../Dockerfile#L19-L26)设置 `RTC_CONFIG` 与 `WS_FALLBACK=false`，Node 的常规默认值、信令协议、配对/IP 房和数据通道机制不变。合成 WS 在实际 Node 入口读到完整列表；浏览器 VM 在首次和现有 PeerConnection 重建时都接收四项，正常协商未引入 STUN 轮换计时器。测试不代表线路发包时序、端点可达或客户端网络切换覆盖。 |
| AC-006：静态诊断 | [页面](../../../public/ice-probe.html)在点击后才通过部署路径下的同源 WS 读取配置；仅用已有 `disconnect` 消息关闭信令，不入房或发送候选。每个有效 URL 对应一个临时本地 PeerConnection，分别汇总 `host/srflx/relay`、完成/超时等状态，提供可复制摘要。验证异常、取消、重跑和页面离开清理。测试在本机 Chrome 实际打开页面，仍需用户在两张 Wi-Fi 手机实测。 |
| AC-007：beta 交付 | [版本](../../../package.json#L1-L12)和[锁文件](../../../package-lock.json#L1-L11)同步，无依赖变化。beta 分支触发[工程门禁](../../../.github/workflows/engineering-checks.yml#L3-L7)与[安全集成](../../../.github/workflows/security-integration.yml#L5-L9)；预期[GHCR](../../../.github/workflows/github-image.yml#L59-L70)仅发 beta.2 标签不覆盖 `latest`，[Release](../../../.github/workflows/zip-release.yml#L55-L60)标预发布。以上为工作流配置静态核对，未运行托管 CI、未构建容器、未创建标签或远程产物；本机没有 Docker CLI，无法验证镜像可拉取。 |
| AC-008：日志与探针隐私 | [诊断逻辑](../../../public/scripts/ice-probe.js#L18-L54)从同源配置只接收无凭据、主机名形式的 STUN URL，拒绝 TURN、IP 字面量及非法项；不接受用户输入 URL，不读取/显示候选原文，也不上传摘要。按已批准方案附带修复主应用的[信令/ICE 日志](../../../public/scripts/network.js#L150-L236)与[配对查询日志](../../../public/scripts/persistent-storage.js#L174-L227)：不打印原始报文、配置、地址或密钥，不改正常传输所需字段。独立启用的既有服务端 `DEBUG_MODE`、反代日志和浏览器原生网络面板不在脱敏输出范围，beta 默认不启用该调试模式，禁止把这些原始日志作为用户证据。 |
| AC-009、010：回归及回滚 | 由于应用日志有实际修改，缓存世代按计划由 `.15` → `.16`（[Service Worker](../../../public/service-worker.js#L3)）；旧缓存激活断言同步，无强制刷新或数据迁移。[部署说明](../../host-your-own.md#wispdrop-beta2-built-in-stun-list-and-ice-diagnostics)仅面向 beta.2，列出隐私边界、诊断方式、回到 beta.1 的镜像标签方式及 `RTC_CONFIG=false` 的上游默认。外部 `SIGNALING_SERVER` 与 beta 内置配置不可混用；部署已有环境覆盖时须核对有效配置。 |

## 本地自检

Windows，Node 24.18.0 / npm 11.16.0 / Chrome 158.0.8127.108；锁定依赖内容与原工作区相同，复制现有已安装依赖到隔离目录，无安装脚本或 registry 访问。真实 HTTP、WS、CDP 均为回环；产品 STUN 地址仅通过合成客户端读取，浏览器夹具不向公网 STUN 发包。

| 命令 / 证据 | 结果 |
| --- | --- |
| `npm run check` | 退出 0：29 JS、56 JSON、170 资源引用，0 问题。新增诊断 HTML 的本地引用另由定向测试核查。 |
| `npm run test:check` / `npm run test:security` | 分别退出 0，46/46 及 10/10。包含 [ICE 配置及日志回归](../../../dev/checks/ice-beta.test.mjs) 3/3、[诊断定向](../../../dev/checks/ice-probe.test.mjs) 6/6。用隔离目录将日志用例跑在 beta.1 `network.js` 上按预期退出 1（打印出合成地址），beta.2 同一用例通过。 |
| `node --test 'dev/checks/*.test.mjs'` | 工作树 135/138，退出 1；含真实 Node 入口对覆盖配置、beta.2 四地址下发、`RTC_CONFIG=false` 和心跳的 3 项通过。失败仅为既有 Windows 检出 CRLF 导致的 CLI 三项；在隔离目录从 HEAD 导出未改的 LF 原件并用 Git Bash 复测，CLI 3/3 通过。未修改 CLI 或放宽断言。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe` | 退出 0，84.9 s。回归断线发现、重连提示、语言、微信/QQ UA、文本/文件、OPFS/ZIP、完整性和 500 MiB 续传。诊断使用真实同源 WS 及独立 ICE 实例，显示四项、只发送 `disconnect`、全部连接关闭；使用 `.invalid` 作为显示输入，传入浏览器前测试夹具清空 ICE servers，未测公网。 |
| `git diff --check`、候选与主工作区指纹核对 | 退出 0；主分支和未提交候选保持原值。独立 beta 分支无暂存、提交或推送。 |

后续先交独立审查核对 beta 配置、探针隐私/生命周期及防发布到 `latest`；收到单独发布授权后才能执行 beta 分支门禁再打标签。实际中国大陆无代理发现、四端点可达性、不同 Wi-Fi 两端的 `srflx` 和 DataChannel 结果均待实测，不能以本次回环通过宣称 STUN 根因或跨网已修复。
